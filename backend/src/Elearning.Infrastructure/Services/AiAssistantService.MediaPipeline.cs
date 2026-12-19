using System.Diagnostics;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

public partial class AiAssistantService
{
    private const int AudioChunkDurationSeconds = 900; // 15-minute chunks for long lectures

    public static bool IsRealVideoSourceType(string? sourceType)
        => string.Equals(sourceType, "GeminiVideoFile", StringComparison.OrdinalIgnoreCase)
           || string.Equals(sourceType, "GeminiAudioChunks", StringComparison.OrdinalIgnoreCase);

    private static string? ExtractBunnyVideoGuid(string rawVideoUrl)
    {
        var trimmed = rawVideoUrl.Trim();
        if (Guid.TryParse(trimmed, out _))
            return trimmed;

        if (Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) &&
            string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase) &&
            string.Equals(uri.Host, "iframe.mediadelivery.net", StringComparison.OrdinalIgnoreCase) &&
            uri.AbsolutePath.StartsWith("/embed/", StringComparison.OrdinalIgnoreCase))
        {
            var last = uri.AbsolutePath.TrimEnd('/').Split('/').LastOrDefault();
            if (!string.IsNullOrWhiteSpace(last) && Guid.TryParse(last, out _))
                return last;
        }

        return null;
    }

    /// <summary>
    /// Extract mono 32kbps MP3 audio in 15-minute chunks via ffmpeg and transcribe
    /// each chunk with Gemini (~9x fewer tokens than video and supports 1-3+ hour lectures).
    /// </summary>
    private async Task<(string Transcript, int PromptTokens, int CompletionTokens)?> TryExtractAndTranscribeAudioChunksAsync(
        string apiKey,
        string model,
        string rawVideoUrl,
        string displayTag)
    {
        var mediaInput = ResolveMediaInputForFfmpeg(rawVideoUrl);
        if (string.IsNullOrWhiteSpace(mediaInput))
            return null;

        var tempDir = Path.Combine(Path.GetTempPath(), $"unarai_audio_{Guid.NewGuid():N}");
        try
        {
            Directory.CreateDirectory(tempDir);
            var chunkPattern = Path.Combine(tempDir, "chunk_%03d.mp3");

            string[] args =
            [
                "-hide_banner",
                "-loglevel", "error",
                "-y",
                "-i", mediaInput,
                "-vn",
                "-ac", "1",
                "-ar", "16000",
                "-b:a", "32k",
                "-f", "segment",
                "-segment_time", AudioChunkDurationSeconds.ToString(System.Globalization.CultureInfo.InvariantCulture),
                "-reset_timestamps", "1",
                chunkPattern
            ];

            var exitCode = await RunFfmpegProcessAsync(args, timeoutMs: 600_000);
            if (exitCode != 0)
            {
                _logger.LogDebug("ffmpeg audio extraction exited with code {ExitCode} for {Tag}", exitCode, displayTag);
                return null;
            }

            var chunkFiles = Directory.GetFiles(tempDir, "chunk_*.mp3")
                .OrderBy(f => f, StringComparer.OrdinalIgnoreCase)
                .ToList();

            if (chunkFiles.Count == 0)
                return null;

            var combinedTranscript = new StringBuilder();
            int totalPromptTokens = 0;
            int totalCompletionTokens = 0;

            for (int i = 0; i < chunkFiles.Count; i++)
            {
                var chunkFile = chunkFiles[i];
                var chunkInfo = new FileInfo(chunkFile);
                if (!chunkInfo.Exists || chunkInfo.Length < 256)
                    continue;

                var offsetSeconds = i * AudioChunkDurationSeconds;
                var offsetMin = offsetSeconds / 60;
                var endMin = (offsetSeconds + AudioChunkDurationSeconds) / 60;

                var uploaded = await UploadMediaFileToGeminiAsync(apiKey, chunkFile, "audio/mpeg", $"{displayTag}_c{i:D2}");
                if (!uploaded.HasValue)
                    continue;

                var chunkPrompt = chunkFiles.Count > 1
                    ? $"მოუსმინე ლექციის ამ აუდიო-მონაკვეთს (ნაწილი {i + 1}/{chunkFiles.Count}, ვიდეოს დროის დიაპაზონი {offsetMin:D2}:00 – {endMin:D2}:00). " +
                      "ამოიღე სრული, ზუსტი ტრანსკრიპტი დროის ნიშნულებით ([MM:SS] ფორმატში ამ აუდიო-ნაწყვეტის შიგნით, 00:00-დან დაწყებული). " +
                      "ჩაწერე ყველა ნათქვამი აზრი, ტექნიკური ტერმინი, კოდისა და ნაბიჯების ახსნა. არაფერი მოიგონო!"
                    : "მოუსმინე ამ ლექციის აუდიოს თავიდან ბოლომდე. " +
                      "ამოიღე სრული, ზუსტი ტრანსკრიპტი დროის ნიშნულებით ([MM:SS] ფორმატში). " +
                      "ჩაწერე ყველა ნათქვამი აზრი, ტექნიკური ტერმინი და ნაბიჯი. არაფერი მოიგონო!";

                var contents = new List<object>
                {
                    new
                    {
                        role = "user",
                        parts = new object[]
                        {
                            new { fileData = new { mimeType = "audio/mpeg", fileUri = uploaded.Value.FileUri } },
                            new { text = chunkPrompt }
                        }
                    }
                };

                var systemPrompt =
                    "შენ ხარ პროფესიონალი საგანმანათლებლო აუდიო-ტრანსკრიბერი. " +
                    "დააბრუნე ზუსტი, სუფთა ტრანსკრიპტი [MM:SS] დროის ნიშნულებით მხოლოდ იმის მიხედვით, რაც აუდიოში ისმის.";

                var (rawChunkText, pt, ct) = await CallGeminiAsync(
                    apiKey,
                    model,
                    systemPrompt,
                    contents,
                    maxOutputTokens: 4096);

                totalPromptTokens += pt;
                totalCompletionTokens += ct;

                var normalizedChunk = offsetSeconds > 0
                    ? ShiftTranscriptTimestamps(rawChunkText.Trim(), offsetSeconds)
                    : rawChunkText.Trim();

                if (!string.IsNullOrWhiteSpace(normalizedChunk))
                {
                    if (combinedTranscript.Length > 0) combinedTranscript.AppendLine();
                    combinedTranscript.AppendLine(normalizedChunk);
                }
            }

            var finalTranscript = combinedTranscript.ToString().Trim();
            if (string.IsNullOrWhiteSpace(finalTranscript))
                return null;

            return (finalTranscript, totalPromptTokens, totalCompletionTokens);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Audio-only chunked transcription failed for {Tag}; falling back.", displayTag);
            return null;
        }
        finally
        {
            try
            {
                if (Directory.Exists(tempDir))
                    Directory.Delete(tempDir, recursive: true);
            }
            catch { }
        }
    }

    private static bool IsSafeFfmpegMediaInput(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return false;
        var s = value.Trim();
        return !s.StartsWith('-') &&
               !s.Contains('"') &&
               !s.Contains('\'') &&
               !s.Any(char.IsControl);
    }

    private string? ResolveMediaInputForFfmpeg(string rawVideoUrl)
    {
        var trimmed = rawVideoUrl.Trim();
        var localPath = ResolveLocalVideoPath(trimmed);
        if (!string.IsNullOrWhiteSpace(localPath) && IsSafeFfmpegMediaInput(localPath))
            return localPath;

        var downloadable = ResolveDownloadableVideoUrl(trimmed);
        if (!string.IsNullOrWhiteSpace(downloadable) && IsSafeFfmpegMediaInput(downloadable))
            return downloadable;

        // Also support Bunny HLS playlist URL directly if DirectPlayUrl wasn't available
        var guid = ExtractBunnyVideoGuid(trimmed);
        if (!string.IsNullOrWhiteSpace(guid) && _bunnyStreamService != null)
        {
            var playback = _bunnyStreamService.GenerateSignedPlayback(guid, 3600);
            if (!string.IsNullOrWhiteSpace(playback.HlsUrl) &&
                Uri.TryCreate(playback.HlsUrl, UriKind.Absolute, out var hlsUri) &&
                IsAllowedRemoteMediaUri(hlsUri, _bunnyStreamService.GetConfig().CdnHostname, _configuration["Ai:AllowedMediaHosts"]) &&
                IsSafeFfmpegMediaInput(playback.HlsUrl))
                return playback.HlsUrl;
        }

        return null;
    }

    private async Task<int> RunFfmpegProcessAsync(IReadOnlyList<string> arguments, int timeoutMs)
    {
        try
        {
            var startInfo = new ProcessStartInfo
            {
                FileName = "ffmpeg",
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            foreach (var arg in arguments)
            {
                startInfo.ArgumentList.Add(arg);
            }

            using var process = new Process { StartInfo = startInfo };

            if (!process.Start())
                return -1;

            using var cts = new CancellationTokenSource(timeoutMs);
            try
            {
                // Drain stdout and stderr concurrently to prevent pipe-buffer deadlocks on verbose ffmpeg output
                var stdoutTask = process.StandardOutput.ReadToEndAsync(cts.Token);
                var stderrTask = process.StandardError.ReadToEndAsync(cts.Token);
                await Task.WhenAll(stdoutTask, stderrTask, process.WaitForExitAsync(cts.Token));
                return process.ExitCode;
            }
            catch (OperationCanceledException)
            {
                try { process.Kill(entireProcessTree: true); } catch { }
                return -1;
            }
        }
        catch
        {
            // ffmpeg binary not installed in this environment
            return -1;
        }
    }

    private async Task<(string FileUri, string MimeType)?> UploadMediaFileToGeminiAsync(
        string apiKey,
        string localFilePath,
        string mimeType,
        string displayTag)
    {
        var fileInfo = new FileInfo(localFilePath);
        if (!fileInfo.Exists || fileInfo.Length <= 0 || fileInfo.Length > MaxVideoBytesForAnalysis)
            return null;

        using var startReq = new HttpRequestMessage(HttpMethod.Post, "https://generativelanguage.googleapis.com/upload/v1beta/files");
        startReq.Headers.Add("x-goog-api-key", apiKey);
        startReq.Headers.Add("X-Goog-Upload-Protocol", "resumable");
        startReq.Headers.Add("X-Goog-Upload-Command", "start");
        startReq.Headers.Add("X-Goog-Upload-Header-Content-Length", fileInfo.Length.ToString());
        startReq.Headers.Add("X-Goog-Upload-Header-Content-Type", mimeType);
        startReq.Content = JsonContent.Create(new { file = new { display_name = $"lesson_{displayTag}" } });

        using var startResp = await _httpClient.SendAsync(startReq);
        if (!startResp.IsSuccessStatusCode) return null;

        if (!startResp.Headers.TryGetValues("X-Goog-Upload-URL", out var uploadUrls))
            return null;
        var uploadUrl = uploadUrls.FirstOrDefault();
        if (string.IsNullOrWhiteSpace(uploadUrl)) return null;

        await using var fileStream = new FileStream(localFilePath, FileMode.Open, FileAccess.Read, FileShare.Read);
        using var uploadReq = new HttpRequestMessage(HttpMethod.Post, uploadUrl);
        uploadReq.Headers.Add("X-Goog-Upload-Offset", "0");
        uploadReq.Headers.Add("X-Goog-Upload-Command", "upload, finalize");
        uploadReq.Content = new StreamContent(fileStream);
        uploadReq.Content.Headers.ContentLength = fileInfo.Length;
        uploadReq.Content.Headers.ContentType = new MediaTypeHeaderValue(mimeType);

        using var uploadResp = await _httpClient.SendAsync(uploadReq);
        if (!uploadResp.IsSuccessStatusCode) return null;

        var uploadBody = await uploadResp.Content.ReadAsStringAsync();
        using var uploadDoc = JsonDocument.Parse(uploadBody);
        if (!uploadDoc.RootElement.TryGetProperty("file", out var fileObj)) return null;
        var fileUri = fileObj.TryGetProperty("uri", out var uriEl) ? uriEl.GetString() : null;
        var fileName = fileObj.TryGetProperty("name", out var nameEl) ? nameEl.GetString() : null;
        var state = fileObj.TryGetProperty("state", out var stateEl) ? stateEl.GetString() : null;

        if (string.IsNullOrWhiteSpace(fileUri) || string.IsNullOrWhiteSpace(fileName)) return null;

        for (int attempt = 0; attempt < 20 && !string.Equals(state, "ACTIVE", StringComparison.OrdinalIgnoreCase); attempt++)
        {
            if (string.Equals(state, "FAILED", StringComparison.OrdinalIgnoreCase)) return null;
            await Task.Delay(2500);
            using var pollReq = new HttpRequestMessage(HttpMethod.Get, $"https://generativelanguage.googleapis.com/v1beta/{fileName}");
            pollReq.Headers.Add("x-goog-api-key", apiKey);
            using var pollResp = await _httpClient.SendAsync(pollReq);
            if (!pollResp.IsSuccessStatusCode) break;
            var pollBody = await pollResp.Content.ReadAsStringAsync();
            using var pollDoc = JsonDocument.Parse(pollBody);
            state = pollDoc.RootElement.TryGetProperty("state", out var st) ? st.GetString() : state;
        }

        if (!string.Equals(state, "ACTIVE", StringComparison.OrdinalIgnoreCase)) return null;
        return (fileUri, mimeType);
    }
}

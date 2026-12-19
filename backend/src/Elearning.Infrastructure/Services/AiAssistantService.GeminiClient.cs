using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

public partial class AiAssistantService
{
    private async Task<(string FileUri, string MimeType)?> TryUploadLessonVideoToGeminiAsync(string apiKey, string rawVideoUrl, string displayTag)
    {
        string? tempFilePath = null;
        try
        {
            rawVideoUrl = rawVideoUrl?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(rawVideoUrl)) return null;

            string? localFilePath = ResolveLocalVideoPath(rawVideoUrl);
            string mimeType = "video/mp4";

            if (localFilePath == null)
            {
                string? remoteMp4Url = ResolveDownloadableVideoUrl(rawVideoUrl);
                if (string.IsNullOrWhiteSpace(remoteMp4Url)) return null;
                if (!Uri.TryCreate(remoteMp4Url, UriKind.Absolute, out var remoteUri) || !await IsPublicRoutableHostAsync(remoteUri.Host))
                    return null;

                using var headResp = await _httpClient.SendAsync(new HttpRequestMessage(HttpMethod.Head, remoteUri));
                if (!headResp.IsSuccessStatusCode) return null;
                if (headResp.RequestMessage?.RequestUri is Uri headFinalUri &&
                    (!IsAllowedRemoteMediaUri(headFinalUri, _bunnyStreamService?.GetConfig().CdnHostname, _configuration["Ai:AllowedMediaHosts"]) ||
                     !await IsPublicRoutableHostAsync(headFinalUri.Host)))
                    return null;

                if (headResp.Content.Headers.ContentLength is long len && (len <= 0 || len > MaxVideoBytesForAnalysis))
                    return null;

                tempFilePath = Path.Combine(Path.GetTempPath(), $"gemini_vid_{Guid.NewGuid():N}.mp4");
                using var dlResp = await _httpClient.GetAsync(remoteUri, HttpCompletionOption.ResponseHeadersRead);
                if (!dlResp.IsSuccessStatusCode) return null;
                if (dlResp.RequestMessage?.RequestUri is Uri dlFinalUri &&
                    (!IsAllowedRemoteMediaUri(dlFinalUri, _bunnyStreamService?.GetConfig().CdnHostname, _configuration["Ai:AllowedMediaHosts"]) ||
                     !await IsPublicRoutableHostAsync(dlFinalUri.Host)))
                    return null;

                mimeType = dlResp.Content.Headers.ContentType?.MediaType ?? "video/mp4";
                if (!mimeType.StartsWith("video/", StringComparison.OrdinalIgnoreCase))
                    mimeType = "video/mp4";

                await using (var remoteStream = await dlResp.Content.ReadAsStreamAsync())
                await using (var fs = new FileStream(tempFilePath, FileMode.Create, FileAccess.Write, FileShare.None))
                {
                    var buffer = new byte[81920];
                    long total = 0;
                    int read;
                    while ((read = await remoteStream.ReadAsync(buffer)) > 0)
                    {
                        total += read;
                        if (total > MaxVideoBytesForAnalysis) return null;
                        await fs.WriteAsync(buffer.AsMemory(0, read));
                    }
                }
                localFilePath = tempFilePath;
            }

            var fileInfo = new FileInfo(localFilePath);
            if (!fileInfo.Exists || fileInfo.Length <= 0 || fileInfo.Length > MaxVideoBytesForAnalysis)
                return null;

            // 1. Start Gemini resumable upload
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

            // 2. Upload file bytes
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

            // 3. Poll until Gemini finishes processing video (ACTIVE)
            for (int attempt = 0; attempt < 18 && !string.Equals(state, "ACTIVE", StringComparison.OrdinalIgnoreCase); attempt++)
            {
                if (string.Equals(state, "FAILED", StringComparison.OrdinalIgnoreCase)) return null;
                await Task.Delay(3000);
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
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Multimodal video upload fallback triggered for tag {DisplayTag}", displayTag);
            return null;
        }
        finally
        {
            if (!string.IsNullOrWhiteSpace(tempFilePath) && File.Exists(tempFilePath))
            {
                try { File.Delete(tempFilePath); } catch { }
            }
        }
    }

    private static readonly HashSet<string> AllowedLocalMediaExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".mp4", ".webm", ".mov", ".m4v", ".mkv", ".mp3", ".wav", ".m4a", ".aac", ".ogg"
    };

    private static readonly HashSet<string> AllowedRemoteMediaExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".mp4", ".webm", ".mov", ".m4v", ".m3u8"
    };

    public static string? ResolveLocalVideoPath(string rawVideoUrl, string? baseDirectory = null)
    {
        if (string.IsNullOrWhiteSpace(rawVideoUrl)) return null;
        var trimmed = rawVideoUrl.Trim();
        if (trimmed.Contains('"') || trimmed.Contains('\'') || trimmed.Contains('\\') || trimmed.Contains(':') ||
            trimmed.Any(char.IsControl) || trimmed.Any(char.IsWhiteSpace) ||
            trimmed.StartsWith("http://", StringComparison.OrdinalIgnoreCase) ||
            trimmed.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        var withoutQuery = trimmed.Split(['?', '#'], 2)[0].TrimStart('/');
        if (string.IsNullOrWhiteSpace(withoutQuery) || withoutQuery.Contains("..", StringComparison.Ordinal))
            return null;

        var ext = Path.GetExtension(withoutQuery);
        if (string.IsNullOrWhiteSpace(ext) || !AllowedLocalMediaExtensions.Contains(ext))
            return null;

        var rootBase = Path.GetFullPath(baseDirectory ?? Directory.GetCurrentDirectory());

        // 1. Legacy public uploads under wwwroot/uploads/...
        if (withoutQuery.StartsWith("uploads/", StringComparison.OrdinalIgnoreCase) ||
            withoutQuery.StartsWith("wwwroot/uploads/", StringComparison.OrdinalIgnoreCase))
        {
            var relFromWwwroot = withoutQuery.StartsWith("wwwroot/", StringComparison.OrdinalIgnoreCase)
                ? withoutQuery["wwwroot/".Length..]
                : withoutQuery;
            var uploadsRoot = Path.GetFullPath(Path.Combine(rootBase, "wwwroot", "uploads"));
            var uploadsPrefix = uploadsRoot.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) + Path.DirectorySeparatorChar;
            var candidate = Path.GetFullPath(Path.Combine(rootBase, "wwwroot", relFromWwwroot.Replace('/', Path.DirectorySeparatorChar)));
            if (candidate.StartsWith(uploadsPrefix, StringComparison.OrdinalIgnoreCase) && File.Exists(candidate))
                return candidate;
            return null;
        }

        // 2. Protected media files strictly inside protected_uploads root (single segment filename only; never transcripts/ or nested dirs)
        string? protectedFileName = null;
        if (withoutQuery.StartsWith("api/media/secure/", StringComparison.OrdinalIgnoreCase))
            protectedFileName = withoutQuery["api/media/secure/".Length..];
        else if (withoutQuery.StartsWith("protected_uploads/", StringComparison.OrdinalIgnoreCase))
            protectedFileName = withoutQuery["protected_uploads/".Length..];
        else if (!withoutQuery.Contains('/'))
            protectedFileName = withoutQuery;

        if (string.IsNullOrWhiteSpace(protectedFileName) ||
            protectedFileName.Contains('/') ||
            protectedFileName.Contains('\\') ||
            !string.Equals(Path.GetFileName(protectedFileName), protectedFileName, StringComparison.Ordinal))
        {
            return null;
        }

        var protectedRoot = Path.GetFullPath(Path.Combine(rootBase, "protected_uploads"));
        var protectedPrefix = protectedRoot.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) + Path.DirectorySeparatorChar;
        var protectedCandidate = Path.GetFullPath(Path.Combine(protectedRoot, protectedFileName));
        if (protectedCandidate.StartsWith(protectedPrefix, StringComparison.OrdinalIgnoreCase) && File.Exists(protectedCandidate))
            return protectedCandidate;

        return null;
    }

    public static bool IsAllowedRemoteMediaUri(Uri? uri, string? configuredBunnyCdnHost = null, string? extraAllowedHostsCsv = null)
    {
        if (uri == null || !uri.IsAbsoluteUri) return false;
        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase)) return false;
        if (!string.IsNullOrEmpty(uri.UserInfo)) return false;

        var raw = uri.OriginalString;
        if (raw.Contains('"') || raw.Contains('\'') || raw.Any(char.IsControl) || raw.Any(char.IsWhiteSpace))
            return false;

        var host = (uri.Host ?? string.Empty).Trim().TrimEnd('.').ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(host)) return false;

        // Block IP literals, localhost, single-label Docker service names, and internal suffixes
        if (IPAddress.TryParse(host, out _)) return false;
        if (host == "localhost" ||
            host.EndsWith(".localhost", StringComparison.Ordinal) ||
            host.EndsWith(".local", StringComparison.Ordinal) ||
            host.EndsWith(".internal", StringComparison.Ordinal) ||
            !host.Contains('.'))
        {
            return false;
        }

        var normalizedConfiguredHost = (configuredBunnyCdnHost ?? string.Empty)
            .Replace("https://", "", StringComparison.OrdinalIgnoreCase)
            .Replace("http://", "", StringComparison.OrdinalIgnoreCase)
            .Split('/')[0]
            .Trim()
            .TrimEnd('.')
            .ToLowerInvariant();

        bool hostAllowed =
            host.EndsWith(".b-cdn.net", StringComparison.Ordinal) ||
            host.EndsWith(".mediadelivery.net", StringComparison.Ordinal) ||
            host.EndsWith(".bunnycdn.com", StringComparison.Ordinal) ||
            (!string.IsNullOrWhiteSpace(normalizedConfiguredHost) && host == normalizedConfiguredHost);

        if (!hostAllowed && !string.IsNullOrWhiteSpace(extraAllowedHostsCsv))
        {
            var extraHosts = extraAllowedHostsCsv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            hostAllowed = extraHosts.Any(allowed =>
            {
                var h = allowed.Trim().TrimEnd('.').ToLowerInvariant();
                if (string.IsNullOrWhiteSpace(h)) return false;
                return h.StartsWith("*.", StringComparison.Ordinal)
                    ? host.EndsWith(h[1..], StringComparison.Ordinal)
                    : host == h;
            });
        }

        if (!hostAllowed) return false;

        var ext = Path.GetExtension(uri.AbsolutePath);
        return !string.IsNullOrWhiteSpace(ext) && AllowedRemoteMediaExtensions.Contains(ext);
    }

    public static bool IsPrivateOrReservedIp(IPAddress address)
    {
        var ip = address.IsIPv4MappedToIPv6 ? address.MapToIPv4() : address;
        if (IPAddress.IsLoopback(ip) || IPAddress.Any.Equals(ip) || IPAddress.IPv6Any.Equals(ip) || IPAddress.IPv6None.Equals(ip))
            return true;

        if (ip.AddressFamily == AddressFamily.InterNetwork)
        {
            var bytes = ip.GetAddressBytes();
            return bytes[0] == 0 ||
                   bytes[0] == 10 ||
                   bytes[0] == 127 ||
                   (bytes[0] == 169 && bytes[1] == 254) ||
                   (bytes[0] == 172 && bytes[1] >= 16 && bytes[1] <= 31) ||
                   (bytes[0] == 192 && bytes[1] == 168) ||
                   (bytes[0] == 100 && bytes[1] >= 64 && bytes[1] <= 127);
        }

        if (ip.AddressFamily == AddressFamily.InterNetworkV6)
        {
            var bytes = ip.GetAddressBytes();
            var isUniqueLocal = (bytes[0] & 0xFE) == 0xFC; // fc00::/7
            return ip.IsIPv6LinkLocal || ip.IsIPv6SiteLocal || ip.IsIPv6Multicast || isUniqueLocal;
        }

        return true;
    }

    private static async Task<bool> IsPublicRoutableHostAsync(string host)
    {
        try
        {
            var addresses = await Dns.GetHostAddressesAsync(host);
            return addresses.Length > 0 && addresses.All(addr => !IsPrivateOrReservedIp(addr));
        }
        catch
        {
            return false;
        }
    }

    private string? ResolveDownloadableVideoUrl(string rawVideoUrl)
    {
        if (string.IsNullOrWhiteSpace(rawVideoUrl)) return null;
        var trimmed = rawVideoUrl.Trim();
        if (trimmed.Contains('"') || trimmed.Contains('\'') || trimmed.Any(char.IsControl) || trimmed.Any(char.IsWhiteSpace))
            return null;

        if (Uri.TryCreate(trimmed, UriKind.Absolute, out var uri))
        {
            if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase) ||
                !string.IsNullOrEmpty(uri.UserInfo))
                return null;

            if (string.Equals(uri.Host, "iframe.mediadelivery.net", StringComparison.OrdinalIgnoreCase) &&
                uri.AbsolutePath.StartsWith("/embed/", StringComparison.OrdinalIgnoreCase) &&
                _bunnyStreamService != null)
            {
                var lastSegment = uri.AbsolutePath.TrimEnd('/').Split('/').LastOrDefault();
                if (Guid.TryParse(lastSegment, out var embedGuid))
                {
                    var signed = _bunnyStreamService.GenerateSignedPlayback(embedGuid.ToString(), 3600).DirectPlayUrl;
                    if (Uri.TryCreate(signed, UriKind.Absolute, out var signedUri) &&
                        IsAllowedRemoteMediaUri(signedUri, _bunnyStreamService.GetConfig().CdnHostname, _configuration["Ai:AllowedMediaHosts"]))
                        return signed;
                }
                return null;
            }

            if (IsAllowedRemoteMediaUri(uri, _bunnyStreamService?.GetConfig().CdnHostname, _configuration["Ai:AllowedMediaHosts"]))
                return uri.AbsoluteUri;

            return null;
        }

        if (Guid.TryParse(trimmed, out _) && _bunnyStreamService != null)
        {
            var cfg = _bunnyStreamService.GetConfig();
            if (!string.IsNullOrWhiteSpace(cfg.LibraryId) && !string.IsNullOrWhiteSpace(cfg.ApiKey))
            {
                var signed = _bunnyStreamService.GenerateSignedPlayback(trimmed, 3600).DirectPlayUrl;
                if (Uri.TryCreate(signed, UriKind.Absolute, out var signedUri) &&
                    IsAllowedRemoteMediaUri(signedUri, cfg.CdnHostname, _configuration["Ai:AllowedMediaHosts"]))
                    return signed;
            }
        }

        return null;
    }

    private async Task<(string Reply, int PromptTokens, int CompletionTokens)> CallGeminiAsync(
        string apiKey,
        string model,
        string systemText,
        List<object> contents,
        string? responseMimeType = null,
        int maxOutputTokens = 1400)
    {
        var url = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:generateContent";
        using var request = new HttpRequestMessage(HttpMethod.Post, url);
        request.Headers.Add("x-goog-api-key", apiKey);

        object generationConfig = string.IsNullOrWhiteSpace(responseMimeType)
            ? new { temperature = 0.4, maxOutputTokens }
            : new { temperature = 0.3, maxOutputTokens, responseMimeType };

        var payload = new
        {
            systemInstruction = new { parts = new[] { new { text = systemText } } },
            contents,
            generationConfig
        };

        request.Content = JsonContent.Create(payload, options: JsonOptions);

        using var response = await _httpClient.SendAsync(request);
        var body = await response.Content.ReadAsStringAsync();

        if (!response.IsSuccessStatusCode)
        {
            _logger.LogWarning("Gemini API error ({Status}): {Body}", (int)response.StatusCode, body);
            throw new InvalidOperationException($"Gemini API შეცდომა ({(int)response.StatusCode}). გადაამოწმეთ API გასაღები ან მოდელის სახელი.");
        }

        using var doc = JsonDocument.Parse(body);
        var root = doc.RootElement;

        string replyText = string.Empty;
        if (root.TryGetProperty("candidates", out var candidates) && candidates.GetArrayLength() > 0)
        {
            var first = candidates[0];
            if (first.TryGetProperty("content", out var content) &&
                content.TryGetProperty("parts", out var parts) &&
                parts.GetArrayLength() > 0 &&
                parts[0].TryGetProperty("text", out var textEl))
            {
                replyText = textEl.GetString() ?? string.Empty;
            }
        }

        if (string.IsNullOrWhiteSpace(replyText))
            throw new InvalidOperationException("AI-მ ცარიელი პასუხი დააბრუნა.");

        int promptTokens = 0;
        int completionTokens = 0;
        if (root.TryGetProperty("usageMetadata", out var usage))
        {
            if (usage.TryGetProperty("promptTokenCount", out var pt)) promptTokens = pt.GetInt32();
            if (usage.TryGetProperty("candidatesTokenCount", out var ct)) completionTokens = ct.GetInt32();
        }

        return (replyText.Trim(), promptTokens, completionTokens);
    }

    private static T? ParseJsonPayload<T>(string rawText) where T : class
    {
        if (string.IsNullOrWhiteSpace(rawText)) return null;
        var clean = rawText.Trim();
        if (clean.StartsWith("```", StringComparison.Ordinal))
        {
            var firstNewline = clean.IndexOf('\n');
            if (firstNewline >= 0) clean = clean[(firstNewline + 1)..];
            if (clean.EndsWith("```", StringComparison.Ordinal)) clean = clean[..^3];
            clean = clean.Trim();
        }

        try
        {
            return JsonSerializer.Deserialize<T>(clean, JsonOptions);
        }
        catch
        {
            return null;
        }
    }

    private static List<VideoKeyTimestampDto> NormalizeTimestamps(List<VideoKeyTimestampDto>? items, int durationMinutes)
    {
        var maxSec = Math.Max(60, (durationMinutes > 0 ? durationMinutes : 10) * 60);
        if (items == null) return new List<VideoKeyTimestampDto>();

        return items
            .Where(t => !string.IsNullOrWhiteSpace(t.Title))
            .Select(t =>
            {
                var secs = Math.Clamp(t.Seconds, 0, maxSec);
                var ts = !string.IsNullOrWhiteSpace(t.Timestamp) ? t.Timestamp.Trim() : $"{secs / 60:D2}:{secs % 60:D2}";
                return new VideoKeyTimestampDto
                {
                    Timestamp = ts,
                    Seconds = secs,
                    Title = t.Title.Trim(),
                    Note = (t.Note ?? string.Empty).Trim()
                };
            })
            .OrderBy(t => t.Seconds)
            .ToList();
    }

    private static LessonAiAnalysisDto MapAnalysisDto(LessonAiAnalysis entity)
    {
        List<VideoKeyTimestampDto> timestamps = new();
        try
        {
            if (!string.IsNullOrWhiteSpace(entity.KeyTimestampsJson))
                timestamps = JsonSerializer.Deserialize<List<VideoKeyTimestampDto>>(entity.KeyTimestampsJson, JsonOptions) ?? new();
        }
        catch { }

        return new LessonAiAnalysisDto
        {
            LessonId = entity.LessonId,
            Summary = entity.Summary,
            TopicsAndKeyPoints = entity.TopicsAndKeyPoints,
            TranscriptText = entity.TranscriptText,
            TranscriptFileName = !string.IsNullOrWhiteSpace(entity.TranscriptFilePath) ? Path.GetFileName(entity.TranscriptFilePath) : null,
            PracticeConcept = entity.PracticeConcept,
            KeyTimestamps = timestamps,
            CheatSheet = ParseCheatSheetJson(entity.LessonId, entity.CheatSheetJson, isCached: true),
            SourceType = entity.SourceType,
            AnalyzedAt = entity.AnalyzedAt
        };
    }

    private static LessonCheatSheetDto? ParseCheatSheetJson(Guid lessonId, string? json, bool isCached)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            var payload = JsonSerializer.Deserialize<CheatSheetJsonPayload>(json, JsonOptions);
            if (payload == null) return null;
            return new LessonCheatSheetDto
            {
                LessonId = lessonId,
                Title = payload.Title ?? string.Empty,
                KeyItems = payload.KeyItems ?? new(),
                QuickRules = payload.QuickRules ?? new(),
                IsCached = isCached
            };
        }
        catch
        {
            return null;
        }
    }

    private sealed class CheatSheetJsonPayload
    {
        public string? Title { get; set; }
        public List<CheatSheetItemDto>? KeyItems { get; set; }
        public List<string>? QuickRules { get; set; }
    }

    private static async Task<string> SaveTranscriptFileAsync(
        Guid lessonId,
        string transcriptText,
        List<VideoKeyTimestampDto> timestamps,
        string? summary)
    {
        var dir = Path.Combine(Directory.GetCurrentDirectory(), "protected_uploads", "transcripts");
        if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);

        var fileName = $"transcript_{lessonId:N}.txt";
        var fullPath = Path.Combine(dir, fileName);

        var sb = new StringBuilder();
        sb.AppendLine($"=== LESSON VIDEO TRANSCRIPT ({lessonId}) ===");
        sb.AppendLine($"GeneratedAtUtc: {DateTime.UtcNow:O}");
        sb.AppendLine();
        sb.AppendLine("[TRANSCRIPT]");
        sb.AppendLine(transcriptText);
        if (!string.IsNullOrWhiteSpace(summary))
        {
            sb.AppendLine();
            sb.AppendLine("[SUMMARY]");
            sb.AppendLine(summary);
        }
        if (timestamps.Count > 0)
        {
            sb.AppendLine();
            sb.AppendLine("[TIMESTAMPS]");
            foreach (var ts in timestamps)
            {
                sb.AppendLine($"[{ts.Timestamp}] {ts.Title}: {ts.Note}");
            }
        }

        await File.WriteAllTextAsync(fullPath, sb.ToString(), Encoding.UTF8);
        return Path.Combine("protected_uploads", "transcripts", fileName);
    }

    private static async Task<string> ReadTranscriptFromFileOrDbAsync(LessonAiAnalysis? analysis, int? maxChars = 8000)
    {
        if (analysis == null) return string.Empty;

        if (!string.IsNullOrWhiteSpace(analysis.TranscriptFilePath))
        {
            var fullPath = Path.IsPathRooted(analysis.TranscriptFilePath)
                ? analysis.TranscriptFilePath
                : Path.Combine(Directory.GetCurrentDirectory(), analysis.TranscriptFilePath);

            if (File.Exists(fullPath))
            {
                try
                {
                    var fileText = await File.ReadAllTextAsync(fullPath, Encoding.UTF8);
                    if (!string.IsNullOrWhiteSpace(fileText))
                        return maxChars.HasValue && fileText.Length > maxChars.Value
                            ? fileText[..maxChars.Value]
                            : fileText;
                }
                catch { }
            }
        }

        var dbText = analysis.TranscriptText ?? string.Empty;
        return maxChars.HasValue && dbText.Length > maxChars.Value
            ? dbText[..maxChars.Value]
            : dbText;
    }

    private static StudentLessonTaskDto MapTaskDto(StudentLessonTask entity) => new()
    {
        LessonId = entity.LessonId,
        ProjectTitleSnapshot = entity.ProjectTitleSnapshot,
        TaskTitle = entity.TaskTitle,
        TaskInstructions = entity.TaskInstructions,
        StudentSubmission = entity.StudentSubmission,
        AiFeedback = entity.AiFeedback,
        ScoreOutOf10 = entity.ScoreOutOf10,
        AiImprovementSuggestions = entity.AiImprovementSuggestions,
        IsCompleted = entity.IsCompleted,
        IsLocked = entity.IsCompleted
            || !string.IsNullOrWhiteSpace(entity.StudentSubmission)
            || !string.IsNullOrWhiteSpace(entity.AiFeedback),
        CompletedAt = entity.CompletedAt
    };

    private async Task LogUsageAsync(Guid userId, Guid? courseId, Guid? lessonId, string actionType, string model, int promptTokens, int completionTokens)
    {
        _context.AiUsageLogs.Add(new AiUsageLog
        {
            UserId = userId,
            CourseId = courseId,
            LessonId = lessonId,
            ActionType = actionType,
            Model = model,
            PromptTokens = promptTokens,
            CompletionTokens = completionTokens,
            CreatedAt = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();
    }

    private async Task<AiStoredConfig> LoadInternalConfigAsync()
    {
        var fallbackModel = _configuration["Gemini:Model"] ?? "gemini-3.5-flash-lite";
        var defaults = new AiStoredConfig
        {
            IsEnabled = true,
            Model = string.IsNullOrWhiteSpace(fallbackModel) ? "gemini-3.5-flash-lite" : fallbackModel,
            DailyLimitPerUser = 30,
            RequireAiSubscription = true,
            SystemPrompt = DefaultSystemPrompt
        };

        var setting = await _context.SiteSettings.AsNoTracking().FirstOrDefaultAsync(s => s.Key == AiSettingsKey);
        if (setting == null || string.IsNullOrWhiteSpace(setting.Value))
            return defaults;

        try
        {
            var parsed = JsonSerializer.Deserialize<AiStoredConfig>(setting.Value, JsonOptions);
            if (parsed == null) return defaults;
            if (string.IsNullOrWhiteSpace(parsed.Model)) parsed.Model = defaults.Model;
            if (parsed.DailyLimitPerUser <= 0) parsed.DailyLimitPerUser = defaults.DailyLimitPerUser;
            if (string.IsNullOrWhiteSpace(parsed.SystemPrompt)) parsed.SystemPrompt = DefaultSystemPrompt;
            return parsed;
        }
        catch
        {
            return defaults;
        }
    }

    private string ResolveApiKey(AiStoredConfig config) =>
        !string.IsNullOrWhiteSpace(config.ApiKey)
            ? config.ApiKey.Trim()
            : (_configuration["Gemini:ApiKey"] ?? string.Empty).Trim();

    private static string MaskKey(string key)
    {
        if (string.IsNullOrWhiteSpace(key)) return string.Empty;
        if (key.Length <= 8) return "••••••••";
        return $"{key[..4]}••••••••{key[^4..]}";
    }

    private sealed class AiStoredConfig
    {
        public bool IsEnabled { get; set; } = true;
        public string Model { get; set; } = "gemini-3.5-flash-lite";
        public int DailyLimitPerUser { get; set; } = 30;
        public bool RequireAiSubscription { get; set; } = true;
        public string SystemPrompt { get; set; } = DefaultSystemPrompt;
        public string? ApiKey { get; set; }
    }

    private sealed class VideoAnalysisJsonPayload
    {
        public string? SuggestedTitle { get; set; }
        public string? SuggestedDescription { get; set; }
        public string? Transcript { get; set; }
        public string? Summary { get; set; }
        public string? TopicsAndKeyPoints { get; set; }
        public string? PracticeConcept { get; set; }
        public List<VideoKeyTimestampDto>? KeyTimestamps { get; set; }
    }

    private sealed class GeneratedTaskJsonPayload
    {
        public string? TaskTitle { get; set; }
        public string? TaskInstructions { get; set; }
    }

    private sealed class TaskReviewJsonPayload
    {
        public bool Passed { get; set; }
        public int? Score { get; set; }
        public string? Feedback { get; set; }
        public string? ImprovementSuggestions { get; set; }
    }

    private sealed class GeneratedQuizJsonPayload
    {
        public string? Title { get; set; }
        public List<GeneratedQuizQuestionDto>? Questions { get; set; }
    }
}

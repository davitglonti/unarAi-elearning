using System.Diagnostics;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

public partial class AiAssistantService
{
    /// <summary>
    /// Captures a single JPEG frame at the exact video timestamp (~258 Gemini tokens)
    /// so AI timestamp explanations can also see code/slides/diagrams on screen.
    /// </summary>
    private async Task<string?> TryCaptureVideoFrameBase64Async(string? rawVideoUrl, int seconds)
    {
        if (string.IsNullOrWhiteSpace(rawVideoUrl))
            return null;

        var mediaInput = ResolveMediaInputForFfmpeg(rawVideoUrl);
        if (string.IsNullOrWhiteSpace(mediaInput))
            return null;

        var safeSeconds = Math.Max(0, seconds);
        var tempFramePath = Path.Combine(Path.GetTempPath(), $"unarai_frame_{Guid.NewGuid():N}.jpg");
        try
        {
            string[] args =
            [
                "-hide_banner",
                "-loglevel", "error",
                "-y",
                "-ss", safeSeconds.ToString(System.Globalization.CultureInfo.InvariantCulture),
                "-i", mediaInput,
                "-frames:v", "1",
                "-vf", "scale='min(960,iw)':-2",
                "-q:v", "4",
                tempFramePath
            ];

            var exitCode = await RunFfmpegProcessAsync(args, timeoutMs: 25_000);
            if (exitCode != 0 || !File.Exists(tempFramePath))
                return null;

            var bytes = await File.ReadAllBytesAsync(tempFramePath);
            if (bytes.Length == 0 || bytes.Length > 1_500_000)
                return null;

            return Convert.ToBase64String(bytes);
        }
        catch (Exception ex)
        {
            _logger.LogDebug(ex, "Single-frame capture skipped at {Seconds}s", safeSeconds);
            return null;
        }
        finally
        {
            try
            {
                if (File.Exists(tempFramePath))
                    File.Delete(tempFramePath);
            }
            catch { }
        }
    }

    private static readonly Regex ShowInfoPtsTimeRegex = new(
        @"pts_time:(?<sec>\d+(?:\.\d+)?)",
        RegexOptions.Compiled);

    /// <summary>
    /// Chooses an optimal keyframe budget based on video duration:
    /// <= 5 min: 8 frames, 5-35 min: 12 frames, 35+ min (1-2h): 16 frames.
    /// </summary>
    public static int CalculateAdaptiveFrameBudget(int durationSeconds)
    {
        if (durationSeconds <= 300) return 8;
        if (durationSeconds <= 2100) return 12;
        return 16;
    }

    /// <summary>
    /// Combines detected scene-change timestamps with evenly spaced interval fallback
    /// so both screen-heavy coding/slide lectures and static talking-head lectures get full coverage.
    /// </summary>
    public static List<int> SelectSmartKeyframeTimestamps(
        IReadOnlyList<int> sceneSeconds,
        int durationSeconds,
        int targetCount)
    {
        var safeDuration = Math.Max(10, durationSeconds);
        var safeTarget = Math.Clamp(targetCount, 2, 20);
        var minGap = Math.Max(6, safeDuration / (safeTarget * 2));

        // 1. Clean and deduplicate scene-change timestamps
        var dedupedScenes = new List<int>();
        foreach (var sec in sceneSeconds.Where(s => s >= 0 && s < safeDuration).OrderBy(s => s))
        {
            if (dedupedScenes.Count == 0 || sec - dedupedScenes[^1] >= minGap)
            {
                dedupedScenes.Add(sec);
            }
        }

        // 2. If enough scene changes were detected, pick an evenly distributed subset across the full arc
        if (dedupedScenes.Count >= safeTarget)
        {
            var picked = new List<int>(safeTarget);
            for (int i = 0; i < safeTarget; i++)
            {
                var idx = (int)Math.Round(i * (dedupedScenes.Count - 1) / (double)(safeTarget - 1));
                var val = dedupedScenes[Math.Clamp(idx, 0, dedupedScenes.Count - 1)];
                if (!picked.Contains(val)) picked.Add(val);
            }
            return picked.OrderBy(s => s).ToList();
        }

        // 3. Hybrid fill: keep all detected scene changes and fill remaining slots evenly across the video
        var combined = new List<int>(dedupedScenes);
        var step = (double)safeDuration / (safeTarget + 1);
        for (int i = 1; i <= safeTarget && combined.Count < safeTarget; i++)
        {
            var candidate = Math.Clamp((int)Math.Round(step * i), 1, Math.Max(1, safeDuration - 1));
            if (combined.All(existing => Math.Abs(existing - candidate) >= Math.Max(4, minGap / 2)))
            {
                combined.Add(candidate);
            }
        }

        return combined.OrderBy(s => s).Take(safeTarget).ToList();
    }

    /// <summary>
    /// Extracts 6-16 adaptive visual keyframes (scene-change detection + interval fallback)
    /// as compact 960px JPEGs (~258 Gemini tokens each) so initial lecture analysis sees
    /// on-screen code, slides, UI, and diagrams without uploading the entire video.
    /// </summary>
    private async Task<List<(int Seconds, string Timestamp, string Base64Jpeg)>> TryExtractAdaptiveKeyframesAsync(
        string? rawVideoUrl,
        int fallbackDurationMinutes)
    {
        var results = new List<(int Seconds, string Timestamp, string Base64Jpeg)>();
        if (string.IsNullOrWhiteSpace(rawVideoUrl))
            return results;

        var mediaInput = ResolveMediaInputForFfmpeg(rawVideoUrl);
        if (string.IsNullOrWhiteSpace(mediaInput))
            return results;

        try
        {
            var durationSeconds = await ProbeVideoDurationSecondsAsync(mediaInput, fallbackDurationMinutes);
            if (durationSeconds <= 0)
                return results;

            var targetCount = CalculateAdaptiveFrameBudget(durationSeconds);
            var detectedScenes = await DetectSceneChangeSecondsAsync(mediaInput, durationSeconds);
            var selectedSeconds = SelectSmartKeyframeTimestamps(detectedScenes, durationSeconds, targetCount);

            if (selectedSeconds.Count == 0)
                return results;

            using var concurrency = new SemaphoreSlim(3, 3);
            var tasks = selectedSeconds.Select(async sec =>
            {
                await concurrency.WaitAsync();
                try
                {
                    var b64 = await TryCaptureVideoFrameBase64Async(rawVideoUrl, sec);
                    if (string.IsNullOrWhiteSpace(b64)) return null;
                    var ts = $"{sec / 60:D2}:{sec % 60:D2}";
                    return ((int Seconds, string Timestamp, string Base64Jpeg)?)(sec, ts, b64);
                }
                finally
                {
                    concurrency.Release();
                }
            });

            var captured = await Task.WhenAll(tasks);
            foreach (var item in captured.Where(x => x.HasValue).Select(x => x!.Value).OrderBy(x => x.Seconds))
            {
                results.Add(item);
            }

            _logger.LogInformation(
                "Extracted {Count} adaptive visual keyframes (detected {SceneCount} scene changes, duration {Duration}s)",
                results.Count,
                detectedScenes.Count,
                durationSeconds);
        }
        catch (Exception ex)
        {
            _logger.LogDebug(ex, "Adaptive keyframe extraction skipped");
        }

        return results;
    }

    private async Task<int> ProbeVideoDurationSecondsAsync(string mediaInput, int fallbackDurationMinutes)
    {
        try
        {
            var startInfo = new ProcessStartInfo
            {
                FileName = "ffprobe",
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            startInfo.ArgumentList.Add("-v");
            startInfo.ArgumentList.Add("error");
            startInfo.ArgumentList.Add("-show_entries");
            startInfo.ArgumentList.Add("format=duration");
            startInfo.ArgumentList.Add("-of");
            startInfo.ArgumentList.Add("default=noprint_wrappers=1:nokey=1");
            startInfo.ArgumentList.Add(mediaInput);

            using var process = new Process { StartInfo = startInfo };

            if (process.Start())
            {
                using var cts = new CancellationTokenSource(15_000);
                var stdoutTask = process.StandardOutput.ReadToEndAsync(cts.Token);
                var stderrTask = process.StandardError.ReadToEndAsync(cts.Token);
                await Task.WhenAll(stdoutTask, stderrTask, process.WaitForExitAsync(cts.Token));
                var stdout = stdoutTask.Result;
                if (process.ExitCode == 0 &&
                    double.TryParse(stdout.Trim(), System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var parsed) &&
                    parsed > 1)
                {
                    return (int)Math.Round(parsed);
                }
            }
        }
        catch { }

        return Math.Max(60, (fallbackDurationMinutes > 0 ? fallbackDurationMinutes : 10) * 60);
    }

    private async Task<List<int>> DetectSceneChangeSecondsAsync(string mediaInput, int durationSeconds)
    {
        var scenes = new List<int>();
        try
        {
            // Scan at low FPS (1 frame every 1-5s depending on video length) for fast, low-CPU scene-change detection
            var scanFps = durationSeconds > 3600 ? "1/5" : (durationSeconds > 1800 ? "1/3" : (durationSeconds > 600 ? "1/2" : "1"));
            var startInfo = new ProcessStartInfo
            {
                FileName = "ffmpeg",
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            startInfo.ArgumentList.Add("-hide_banner");
            startInfo.ArgumentList.Add("-loglevel");
            startInfo.ArgumentList.Add("info");
            startInfo.ArgumentList.Add("-i");
            startInfo.ArgumentList.Add(mediaInput);
            startInfo.ArgumentList.Add("-vf");
            startInfo.ArgumentList.Add($"fps={scanFps},select='gt(scene,0.28)',showinfo");
            startInfo.ArgumentList.Add("-an");
            startInfo.ArgumentList.Add("-f");
            startInfo.ArgumentList.Add("null");
            startInfo.ArgumentList.Add("-");

            using var process = new Process { StartInfo = startInfo };

            if (!process.Start())
                return scenes;

            using var cts = new CancellationTokenSource(180_000);
            try
            {
                var stdoutTask = process.StandardOutput.ReadToEndAsync(cts.Token);
                var stderrTask = process.StandardError.ReadToEndAsync(cts.Token);
                await Task.WhenAll(stdoutTask, stderrTask, process.WaitForExitAsync(cts.Token));
                var stderr = stderrTask.Result;

                foreach (Match match in ShowInfoPtsTimeRegex.Matches(stderr))
                {
                    if (double.TryParse(match.Groups["sec"].Value, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var secVal))
                    {
                        var secInt = (int)Math.Round(secVal);
                        if (secInt >= 0 && secInt < durationSeconds)
                            scenes.Add(secInt);
                    }
                }
            }
            catch (OperationCanceledException)
            {
                try { process.Kill(entireProcessTree: true); } catch { }
            }
        }
        catch { }

        return scenes;
    }
}

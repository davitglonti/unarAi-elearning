using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Elearning.Application.DTOs;
using Elearning.Domain.Entities;

namespace Elearning.Infrastructure.Services;

public partial class AiAssistantService
{
    private const int TimestampLookbackSeconds = 90; // Previous 90s of lecture transcript
    private const int TimestampLookaheadSeconds = 15; // Small +15s buffer so we don't spoil future steps
    private const int TimestampCacheBucketSeconds = 30; // 30s cache bucket per moment
    private const int TimestampLockStripeCount = 128;
    private static readonly SemaphoreSlim[] TimestampCacheLockStripes = Enumerable
        .Range(0, TimestampLockStripeCount)
        .Select(_ => new SemaphoreSlim(1, 1))
        .ToArray();

    private static SemaphoreSlim GetTimestampCacheLock(Guid lessonId) =>
        TimestampCacheLockStripes[(lessonId.GetHashCode() & int.MaxValue) % TimestampLockStripeCount];
    private static readonly Regex TimestampLineRegex = new(
        @"\[(?<h>\d{1,2}:)?(?<m>\d{1,2}):(?<s>\d{2})\]",
        RegexOptions.Compiled);

    public static bool LooksLikeRealTranscript(string? text)
    {
        if (string.IsNullOrWhiteSpace(text))
            return false;

        var trimmed = text.Trim();
        return TimestampLineRegex.IsMatch(trimmed) || trimmed.Length >= 400;
    }

    public static string ShiftTranscriptTimestamps(string transcript, int offsetSeconds)
    {
        if (string.IsNullOrWhiteSpace(transcript) || offsetSeconds <= 0)
            return transcript;

        return TimestampLineRegex.Replace(transcript, match =>
        {
            var secs = ParseTimestampMatchToSeconds(match);
            var shifted = secs + offsetSeconds;
            return $"[{shifted / 60:D2}:{shifted % 60:D2}]";
        });
    }

    /// <summary>
    /// Extracts the transcript window [targetSeconds - lookbackSeconds, targetSeconds + lookaheadSeconds]
    /// (default: previous 90s + 15s around the current moment) so AI has full prior context without spoiling later steps.
    /// </summary>
    public static string ExtractTranscriptWindow(
        string fullTranscript,
        int targetSeconds,
        int lookbackSeconds = TimestampLookbackSeconds,
        int durationMinutes = 0,
        int lookaheadSeconds = TimestampLookaheadSeconds)
    {
        if (string.IsNullOrWhiteSpace(fullTranscript))
            return string.Empty;

        var minSec = Math.Max(0, targetSeconds - lookbackSeconds);
        var maxSec = targetSeconds + lookaheadSeconds;

        var lines = fullTranscript.Replace("\r\n", "\n").Split('\n');
        var windowLines = new List<string>();
        bool foundAnyTimestamp = false;
        int? lastSeenSec = null;

        foreach (var raw in lines)
        {
            var line = raw.Trim();
            if (string.IsNullOrWhiteSpace(line)) continue;
            if (line.StartsWith("===") || line.StartsWith("GeneratedAtUtc:") || line == "[TRANSCRIPT]")
                continue;
            if (line == "[SUMMARY]" || line == "[TIMESTAMPS]")
                break;

            var m = TimestampLineRegex.Match(line);
            if (m.Success)
            {
                foundAnyTimestamp = true;
                lastSeenSec = ParseTimestampMatchToSeconds(m);
            }

            if (lastSeenSec.HasValue && lastSeenSec.Value >= minSec && lastSeenSec.Value <= maxSec)
            {
                windowLines.Add(line);
            }
        }

        if (windowLines.Count > 0)
        {
            var joined = string.Join('\n', windowLines);
            return joined.Length > 4500 ? joined[..4500] : joined;
        }

        if (foundAnyTimestamp)
        {
            // Nearest timestamped lines if student clicked in a silent gap
            var nearest = lines
                .Select(l => (Line: l.Trim(), Match: TimestampLineRegex.Match(l)))
                .Where(x => x.Match.Success)
                .OrderBy(x => Math.Abs(ParseTimestampMatchToSeconds(x.Match) - targetSeconds))
                .Take(8)
                .Select(x => x.Line)
                .ToList();

            if (nearest.Count > 0)
                return string.Join('\n', nearest);
        }

        // Proportional slice fallback when transcript has no timestamps
        var totalSeconds = Math.Max(60, durationMinutes * 60);
        var ratio = Math.Clamp((double)targetSeconds / totalSeconds, 0.0, 1.0);
        var centerIdx = (int)(fullTranscript.Length * ratio);
        var startIdx = Math.Max(0, centerIdx - 1200);
        var len = Math.Min(2400, fullTranscript.Length - startIdx);
        return fullTranscript.Substring(startIdx, len).Trim();
    }

    private static int ParseTimestampMatchToSeconds(Match match)
    {
        int hours = 0;
        if (match.Groups["h"].Success)
        {
            var hStr = match.Groups["h"].Value.TrimEnd(':');
            int.TryParse(hStr, out hours);
        }
        int.TryParse(match.Groups["m"].Value, out var mins);
        int.TryParse(match.Groups["s"].Value, out var secs);
        return hours * 3600 + mins * 60 + secs;
    }

    private static string CondenseTranscriptForAnalysisPrompt(string transcript, int maxChars = 28000)
    {
        if (string.IsNullOrWhiteSpace(transcript) || transcript.Length <= maxChars)
            return transcript;

        // Sample start, middle, and end evenly so 1-2 hour lectures keep full-arc coverage
        var segmentLen = maxChars / 3;
        var midStart = Math.Max(segmentLen, (transcript.Length - segmentLen) / 2);
        var endStart = Math.Max(midStart + segmentLen, transcript.Length - segmentLen);

        return
            transcript[..segmentLen] +
            "\n\n[... შუა ნაწილი ...]\n\n" +
            transcript.Substring(midStart, Math.Min(segmentLen, transcript.Length - midStart)) +
            "\n\n[... დასკვნითი ნაწილი ...]\n\n" +
            transcript[endStart..];
    }

    private static async Task<string> ReadFullTranscriptForWindowAsync(LessonAiAnalysis? analysis)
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
                    var text = await File.ReadAllTextAsync(fullPath, Encoding.UTF8);
                    if (!string.IsNullOrWhiteSpace(text))
                        return text;
                }
                catch { }
            }
        }

        return analysis.TranscriptText ?? string.Empty;
    }

    private static string GetTimestampCacheFilePath(Guid lessonId)
    {
        var dir = Path.Combine(Directory.GetCurrentDirectory(), "protected_uploads", "transcripts");
        if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
        return Path.Combine(dir, $"ts_cache_{lessonId:N}.json");
    }

    private static string ComputeShortVideoKey(string? videoUrl)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes((videoUrl ?? string.Empty).Trim()));
        return Convert.ToHexString(bytes)[..12];
    }

    private static async Task<string?> TryReadCachedTimestampNoteAsync(Guid lessonId, string? videoUrl, int seconds)
    {
        var path = GetTimestampCacheFilePath(lessonId);
        if (!File.Exists(path)) return null;

        var bucket = Math.Max(0, seconds) / TimestampCacheBucketSeconds;
        var cacheKey = $"v2:{ComputeShortVideoKey(videoUrl)}:{bucket}";

        var sem = GetTimestampCacheLock(lessonId);
        await sem.WaitAsync();
        try
        {
            var json = await File.ReadAllTextAsync(path, Encoding.UTF8);
            var map = JsonSerializer.Deserialize<Dictionary<string, string>>(json);
            if (map != null && map.TryGetValue(cacheKey, out var cached) && !string.IsNullOrWhiteSpace(cached))
                return cached;
        }
        catch { }
        finally
        {
            sem.Release();
        }
        return null;
    }

    private static async Task SaveCachedTimestampNoteAsync(Guid lessonId, string? videoUrl, int seconds, string reply)
    {
        if (string.IsNullOrWhiteSpace(reply)) return;
        var path = GetTimestampCacheFilePath(lessonId);
        var bucket = Math.Max(0, seconds) / TimestampCacheBucketSeconds;
        var cacheKey = $"v2:{ComputeShortVideoKey(videoUrl)}:{bucket}";

        var sem = GetTimestampCacheLock(lessonId);
        await sem.WaitAsync();
        try
        {
            Dictionary<string, string> map = new();
            if (File.Exists(path))
            {
                try
                {
                    var existing = await File.ReadAllTextAsync(path, Encoding.UTF8);
                    map = JsonSerializer.Deserialize<Dictionary<string, string>>(existing) ?? new();
                }
                catch { }
            }

            map[cacheKey] = reply.Trim();
            var updated = JsonSerializer.Serialize(map);
            await File.WriteAllTextAsync(path, updated, Encoding.UTF8);
        }
        catch { }
        finally
        {
            sem.Release();
        }
    }

    private static void InvalidateTimestampNoteCache(Guid lessonId)
    {
        try
        {
            var path = GetTimestampCacheFilePath(lessonId);
            if (File.Exists(path)) File.Delete(path);
        }
        catch { }

        try
        {
            var matPath = GetStudyMaterialsCacheFilePath(lessonId);
            if (File.Exists(matPath)) File.Delete(matPath);
        }
        catch { }
    }

    private sealed class CachedStudyMaterialsEnvelope
    {
        public string VideoKey { get; set; } = string.Empty;
        public LessonStudyMaterialsDto Data { get; set; } = new();
    }

    private const string StudyMaterialsCachePrefix = "v4:";

    private static string GetStudyMaterialsCacheFilePath(Guid lessonId)
    {
        var dir = Path.Combine(Directory.GetCurrentDirectory(), "protected_uploads", "transcripts");
        if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
        return Path.Combine(dir, $"materials_{lessonId:N}.json");
    }

    private static LessonStudyMaterialsDto? TryDeserializeStudyMaterialsEnvelope(Guid lessonId, string? videoUrl, string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;

        var expectedKey = $"{StudyMaterialsCachePrefix}{ComputeShortVideoKey(videoUrl)}";
        try
        {
            var env = JsonSerializer.Deserialize<CachedStudyMaterialsEnvelope>(json, JsonOptions);
            if (env?.Data != null && string.Equals(env.VideoKey, expectedKey, StringComparison.Ordinal))
            {
                env.Data.LessonId = lessonId;
                env.Data.IsCached = true;
                return env.Data;
            }
        }
        catch { }
        return null;
    }

    private static string SerializeStudyMaterialsEnvelope(string? videoUrl, LessonStudyMaterialsDto data)
    {
        var env = new CachedStudyMaterialsEnvelope
        {
            VideoKey = $"{StudyMaterialsCachePrefix}{ComputeShortVideoKey(videoUrl)}",
            Data = data
        };
        return JsonSerializer.Serialize(env, JsonOptions);
    }

    private static async Task<LessonStudyMaterialsDto?> TryReadCachedStudyMaterialsAsync(Guid lessonId, string? videoUrl, string? dbJson = null)
    {
        var fromDb = TryDeserializeStudyMaterialsEnvelope(lessonId, videoUrl, dbJson);
        if (fromDb != null) return fromDb;

        var path = GetStudyMaterialsCacheFilePath(lessonId);
        if (!File.Exists(path)) return null;

        try
        {
            var json = await File.ReadAllTextAsync(path, Encoding.UTF8);
            return TryDeserializeStudyMaterialsEnvelope(lessonId, videoUrl, json);
        }
        catch { }
        return null;
    }

    private static async Task SaveCachedStudyMaterialsAsync(Guid lessonId, string? videoUrl, LessonStudyMaterialsDto data)
    {
        try
        {
            var path = GetStudyMaterialsCacheFilePath(lessonId);
            var json = SerializeStudyMaterialsEnvelope(videoUrl, data);
            await File.WriteAllTextAsync(path, json, Encoding.UTF8);
        }
        catch { }
    }
}

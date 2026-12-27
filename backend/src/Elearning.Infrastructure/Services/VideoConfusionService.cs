using System.Text.Json;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public class VideoConfusionService : IVideoConfusionService
{
    public const int MinimumUniqueUsersForStudents = 5;
    private const int MaxSeenUsersPerBucket = 250;
    private const int MaxContributionPerBatch = 2;

    private readonly ElearningDbContext _context;

    public VideoConfusionService(ElearningDbContext context)
    {
        _context = context;
    }

    private static int NormalizeBucket(int seconds)
    {
        if (seconds < 0) return 0;
        return (seconds / 10) * 10;
    }

    private static int RawScore(int rewinds, int pauses, int aiAsks)
        => (rewinds * 2) + pauses + (aiAsks * 4);

    public async Task RecordBatchAsync(Guid userId, Guid lessonId, VideoConfusionBatchRequest request)
    {
        if (userId == Guid.Empty || lessonId == Guid.Empty || request?.Events == null || request.Events.Count == 0)
            return;

        var lessonExists = await _context.Lessons.AsNoTracking().AnyAsync(l => l.Id == lessonId);
        if (!lessonExists) return;

        // Aggregate per normalized 10-second bucket & clamp per-batch contribution against spam
        var grouped = request.Events
            .Where(e => e.RewindCount > 0 || e.PauseCount > 0 || e.AiAskCount > 0)
            .GroupBy(e => NormalizeBucket(e.BucketStartSec))
            .Take(60)
            .Select(g => new
            {
                BucketStartSec = g.Key,
                Rewinds = Math.Min(MaxContributionPerBatch, g.Sum(x => Math.Max(0, x.RewindCount))),
                Pauses = Math.Min(MaxContributionPerBatch, g.Sum(x => Math.Max(0, x.PauseCount))),
                AiAsks = Math.Min(MaxContributionPerBatch, g.Sum(x => Math.Max(0, x.AiAskCount))),
            })
            .ToList();

        if (grouped.Count == 0) return;

        var bucketKeys = grouped.Select(g => g.BucketStartSec).ToList();
        var existingRows = await _context.LessonConfusionBuckets
            .Where(b => b.LessonId == lessonId && bucketKeys.Contains(b.BucketStartSec))
            .ToListAsync();

        var existingBySec = existingRows.ToDictionary(b => b.BucketStartSec);
        var userKey = userId.ToString("N");

        foreach (var item in grouped)
        {
            if (!existingBySec.TryGetValue(item.BucketStartSec, out var row))
            {
                row = new LessonConfusionBucket
                {
                    LessonId = lessonId,
                    BucketStartSec = item.BucketStartSec,
                    RewindCount = 0,
                    PauseCount = 0,
                    AiAskCount = 0,
                    UniqueUsersCount = 0,
                    SeenUserIdsJson = "[]",
                };
                _context.LessonConfusionBuckets.Add(row);
                existingBySec[item.BucketStartSec] = row;
            }

            row.RewindCount += item.Rewinds;
            row.PauseCount += item.Pauses;
            row.AiAskCount += item.AiAsks;

            var seen = ParseSeenUsers(row.SeenUserIdsJson);
            if (!seen.Contains(userKey))
            {
                row.UniqueUsersCount += 1;
                if (seen.Count < MaxSeenUsersPerBucket)
                {
                    seen.Add(userKey);
                    row.SeenUserIdsJson = JsonSerializer.Serialize(seen);
                }
            }
        }

        await _context.SaveChangesAsync();
    }

    public async Task<LessonConfusionHeatmapDto> GetLessonHeatmapAsync(Guid lessonId, bool includeRawForInstructor = false)
    {
        var rows = await _context.LessonConfusionBuckets
            .AsNoTracking()
            .Where(b => b.LessonId == lessonId)
            .OrderBy(b => b.BucketStartSec)
            .ToListAsync();

        if (rows.Count == 0)
        {
            return new LessonConfusionHeatmapDto(
                LessonId: lessonId,
                IsReady: false,
                MinimumUsersThreshold: MinimumUniqueUsersForStudents,
                MaxUniqueUsers: 0,
                Buckets: new List<ConfusionBucketDto>(),
                TopHotspots: new List<ConfusionBucketDto>());
        }

        var maxUsers = rows.Max(r => r.UniqueUsersCount);
        var isReady = includeRawForInstructor || maxUsers >= MinimumUniqueUsersForStudents;
        var maxRaw = Math.Max(1, rows.Max(r => RawScore(r.RewindCount, r.PauseCount, r.AiAskCount)));

        var normalized = rows.Select(r =>
        {
            var raw = RawScore(r.RewindCount, r.PauseCount, r.AiAskCount);
            var score = (int)Math.Clamp(Math.Round((raw * 100.0) / maxRaw), 0, 100);
            return new ConfusionBucketDto(
                BucketStartSec: r.BucketStartSec,
                NormalizedScore: score,
                RewindCount: r.RewindCount,
                PauseCount: r.PauseCount,
                AiAskCount: r.AiAskCount,
                UniqueUsersCount: r.UniqueUsersCount);
        }).ToList();

        var topHotspots = normalized
            .OrderByDescending(b => b.NormalizedScore)
            .ThenByDescending(b => b.AiAskCount)
            .Take(3)
            .ToList();

        return new LessonConfusionHeatmapDto(
            LessonId: lessonId,
            IsReady: isReady,
            MinimumUsersThreshold: MinimumUniqueUsersForStudents,
            MaxUniqueUsers: maxUsers,
            Buckets: isReady ? normalized : new List<ConfusionBucketDto>(),
            TopHotspots: isReady ? topHotspots : new List<ConfusionBucketDto>());
    }

    public async Task<List<CourseHotspotDto>> GetCourseHotspotsAsync(Guid courseId)
    {
        var lessonMap = await _context.Lessons
            .AsNoTracking()
            .Where(l => l.Section != null && l.Section.CourseId == courseId)
            .Select(l => new { l.Id, l.Title })
            .ToDictionaryAsync(l => l.Id, l => l.Title);

        if (lessonMap.Count == 0) return new List<CourseHotspotDto>();

        var lessonIds = lessonMap.Keys.ToList();
        var rows = await _context.LessonConfusionBuckets
            .AsNoTracking()
            .Where(b => lessonIds.Contains(b.LessonId))
            .ToListAsync();

        if (rows.Count == 0) return new List<CourseHotspotDto>();

        var maxRaw = Math.Max(1, rows.Max(r => RawScore(r.RewindCount, r.PauseCount, r.AiAskCount)));

        return rows
            .Select(r => new
            {
                Row = r,
                Raw = RawScore(r.RewindCount, r.PauseCount, r.AiAskCount),
            })
            .OrderByDescending(x => x.Raw)
            .Take(8)
            .Select(x => new CourseHotspotDto(
                LessonId: x.Row.LessonId,
                LessonTitle: lessonMap.TryGetValue(x.Row.LessonId, out var t) ? t : "ლექცია",
                BucketStartSec: x.Row.BucketStartSec,
                NormalizedScore: (int)Math.Clamp(Math.Round((x.Raw * 100.0) / maxRaw), 0, 100),
                RewindCount: x.Row.RewindCount,
                PauseCount: x.Row.PauseCount,
                AiAskCount: x.Row.AiAskCount,
                UniqueUsersCount: x.Row.UniqueUsersCount))
            .ToList();
    }

    private static HashSet<string> ParseSeenUsers(string json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new HashSet<string>(StringComparer.Ordinal);
        try
        {
            var list = JsonSerializer.Deserialize<List<string>>(json);
            return list != null ? new HashSet<string>(list, StringComparer.Ordinal) : new HashSet<string>(StringComparer.Ordinal);
        }
        catch
        {
            return new HashSet<string>(StringComparer.Ordinal);
        }
    }
}

using System.Globalization;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Implements watch-time heartbeat processing, anti-cheat validation,
/// student learning telemetry, and instructor subscription revenue pool distributions.
/// </summary>
public partial class WatchTimeService : IWatchTimeService
{
    private const int MaxDailyWatchSeconds = 16 * 3600; // 16 hours/day hard cap per user
    private const int DefaultLessonDailyCapSeconds = 4 * 3600; // 4 hours/day cap when lesson DurationMinutes == 0
    private const int MinLessonDailyCapSeconds = 10 * 60; // At least 10 min/day for very short lessons
    private const double MinHeartbeatIntervalSeconds = 2.0; // Reject sub-2s rapid/parallel bursts
    private const double MaxPlaybackSpeedMultiplier = 2.1; // Supports up to 2x playback speed + slight jitter

    private sealed class UserHeartbeatGate
    {
        public SemaphoreSlim Lock { get; } = new(1, 1);
        public DateTime? LastHeartbeatUtc { get; set; }
    }

    private readonly ElearningDbContext _context;
    private readonly ISettingsService? _settingsService;
    private readonly ICourseAccessService _courseAccessService;
    private readonly IMemoryCache? _cache;
    private readonly Func<DateTime> _utcNow;

    public WatchTimeService(
        ElearningDbContext context,
        ISettingsService? settingsService = null,
        ICourseAccessService? courseAccessService = null,
        IMemoryCache? cache = null,
        Func<DateTime>? utcNow = null)
    {
        _context = context;
        _settingsService = settingsService;
        _courseAccessService = courseAccessService ?? new CourseAccessService(_context);
        _cache = cache;
        _utcNow = utcNow ?? (() => DateTime.UtcNow);
    }

    /// <summary>
    /// Processes video playback heartbeat telemetry for an authenticated, authorized user.
    /// Anti-cheat: enforces 0 &lt; watchedSeconds &lt;= 30, validates playback position and lesson-to-course ownership,
    /// verifies course availability and legitimate access, and never auto-creates enrollments.
    /// Updates or inserts WatchTimeRecord, updates LessonProgress, and increments existing enrollment watch time.
    /// </summary>
    public async Task<RecordWatchTimeResponseDto> RecordWatchTimeAsync(
        Guid userId,
        Guid courseId,
        Guid lessonId,
        int watchedSeconds,
        int? currentPositionSeconds = null,
        bool isBackgroundAudio = false)
    {
        // 1. Anti-cheat numeric bounds and required identifier validation
        ValidateRecordWatchTimeInput(userId, courseId, lessonId, watchedSeconds, currentPositionSeconds, isBackgroundAudio);

        // 2. Verify authenticated user exists
        var user = await _context.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId);

        if (user == null)
        {
            throw new UnauthorizedAccessException("Authenticated user not found.");
        }

        // 3. Load and validate course, lesson, and strict lesson-to-course relationship
        var course = await _context.Courses
            .Include(c => c.Instructor)
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == courseId);

        if (course == null)
        {
            throw new KeyNotFoundException("Course not found.");
        }

        var lesson = await _context.Lessons
            .Include(l => l.Section)
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.Id == lessonId);

        if (lesson == null || lesson.Section == null)
        {
            throw new KeyNotFoundException("Lesson not found.");
        }

        if (lesson.Section.CourseId != courseId)
        {
            throw new ArgumentException("The specified lesson does not belong to the specified course.");
        }

        if (lesson.DurationMinutes > 0
            && currentPositionSeconds.HasValue
            && (long)currentPositionSeconds.Value > ((long)lesson.DurationMinutes * 60L) + 60L)
        {
            throw new ArgumentOutOfRangeException(nameof(currentPositionSeconds), "Playback position exceeds the lesson duration.");
        }

        // 4. Verify course visibility and legitimate access (preserving free previews safely without auto-enrollment)
        var isInstructorOrAdmin = IsInstructorOrAdmin(user, course);
        var isCoursePublished = IsCoursePublished(course);

        if (!isCoursePublished && !isInstructorOrAdmin)
        {
            throw new UnauthorizedAccessException("This course is not currently available.");
        }

        var hasCourseAccess = await _courseAccessService.HasCourseAccessAsync(userId, courseId);
        var hasAccess = isInstructorOrAdmin || hasCourseAccess;
        if (!hasAccess && !lesson.IsFreePreview)
        {
            throw new UnauthorizedAccessException("You do not have access to this course.");
        }

        var instructorId = course.InstructorId;
        int? maxLessonPositionSeconds = lesson.DurationMinutes > 0
            ? lesson.DurationMinutes * 60
            : null;

        // Serialize per-user heartbeats via cache-backed gate to defeat parallel burst farming
        UserHeartbeatGate? userGate = null;
        if (_cache != null)
        {
            userGate = _cache.GetOrCreate($"watchtime:gate:{userId:N}", entry =>
            {
                entry.SlidingExpiration = TimeSpan.FromMinutes(30);
                return new UserHeartbeatGate();
            });
            await userGate!.Lock.WaitAsync();
        }

        try
        {
        // 5. Server-side wall-clock heartbeat pacing + per-lesson & daily duration caps
        var now = _utcNow();
        var creditedSeconds = watchedSeconds;

        var maxPerRequest = isBackgroundAudio ? MaxBackgroundAudioFlushSeconds : MaxVideoHeartbeatSeconds;
        if (userGate != null)
        {
            if (userGate.LastHeartbeatUtc.HasValue)
            {
                var elapsedSec = (now - userGate.LastHeartbeatUtc.Value).TotalSeconds;
                if (elapsedSec < MinHeartbeatIntervalSeconds)
                {
                    creditedSeconds = 0;
                }
                else
                {
                    var maxByWallClock = Math.Min(maxPerRequest, (int)Math.Floor(elapsedSec * MaxPlaybackSpeedMultiplier) + 2);
                    creditedSeconds = Math.Min(creditedSeconds, Math.Max(0, maxByWallClock));
                }
            }
            else if (isBackgroundAudio)
            {
                // Still bounded by MaxBackgroundAudioFlushSeconds (1800s), daily cap, per-lesson cap, and lesson duration
                creditedSeconds = Math.Min(creditedSeconds, MaxBackgroundAudioFlushSeconds);
            }
        }

        var today = now.Date;
        var tomorrow = today.AddDays(1);
        var offsetMinutes = NormalizeTimezoneOffset(user.TimezoneOffsetMinutes);
        var localDateKey = now.AddMinutes(offsetMinutes).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

        if (hasAccess && creditedSeconds > 0)
        {
            // Daily platform cap per user (16h/day)
            var existingDailySeconds = await _context.UserDailyWatchTimes
                .AsNoTracking()
                .Where(d => d.UserId == userId && d.DateKey == localDateKey)
                .Select(d => d.WatchedSeconds)
                .FirstOrDefaultAsync();
            var remainingDaily = Math.Max(0, MaxDailyWatchSeconds - existingDailySeconds);
            creditedSeconds = Math.Min(creditedSeconds, remainingDaily);

            // Per-lesson daily duration cap (2x lesson duration, min 10m; or 4h when DurationMinutes == 0)
            if (!isInstructorOrAdmin && hasCourseAccess && creditedSeconds > 0)
            {
                var lessonDailyCap = lesson.DurationMinutes > 0
                    ? Math.Max(MinLessonDailyCapSeconds, lesson.DurationMinutes * 60 * 2)
                    : DefaultLessonDailyCapSeconds;

                var existingLessonTodaySeconds = await _context.WatchTimeRecords
                    .AsNoTracking()
                    .Where(w => w.UserId == userId && w.CourseId == courseId && w.LessonId == lessonId && w.CreatedAt >= today && w.CreatedAt < tomorrow)
                    .Select(w => w.WatchedSeconds)
                    .FirstOrDefaultAsync();
                var remainingLessonCap = Math.Max(0, lessonDailyCap - existingLessonTodaySeconds);
                creditedSeconds = Math.Min(creditedSeconds, remainingLessonCap);
            }
        }

        var lastWatchedPositionSeconds = await UpsertLessonProgressPositionAsync(
            userId,
            lessonId,
            creditedSeconds,
            currentPositionSeconds,
            maxLessonPositionSeconds,
            trackPersonalSeconds: isInstructorOrAdmin,
            now);

        if (hasAccess && creditedSeconds > 0)
        {
            await UpsertUserDailyWatchTimeAsync(userId, localDateKey, creditedSeconds, now);
        }

        if (userGate != null && creditedSeconds > 0)
        {
            userGate.LastHeartbeatUtc = now;
        }

        if (isInstructorOrAdmin || !hasCourseAccess)
        {
            await _context.SaveChangesAsync();

            return new RecordWatchTimeResponseDto
            {
                Success = true,
                RecordedSeconds = 0,
                TotalWatchedSeconds = 0,
                LastWatchedPositionSeconds = lastWatchedPositionSeconds,
                Message = isInstructorOrAdmin
                    ? "Playback position updated (watch time excluded for course author and administrator accounts)."
                    : "Preview playback position updated (watch time is only counted for enrolled or subscribed learners)."
            };
        }

        if (creditedSeconds <= 0)
        {
            await _context.SaveChangesAsync();
            var currentTotal = await _context.WatchTimeRecords
                .AsNoTracking()
                .Where(w => w.UserId == userId && w.CourseId == courseId && w.LessonId == lessonId && w.CreatedAt >= today && w.CreatedAt < tomorrow)
                .Select(w => w.WatchedSeconds)
                .FirstOrDefaultAsync();

            return new RecordWatchTimeResponseDto
            {
                Success = true,
                RecordedSeconds = 0,
                TotalWatchedSeconds = currentTotal,
                LastWatchedPositionSeconds = lastWatchedPositionSeconds,
                Message = "Playback position updated (watch-time pacing or duration cap reached)."
            };
        }

        // 6. Update or insert WatchTimeRecord and increment existing Enrollment for student viewers
        int totalWatchedSeconds;
        var audioIncrement = isBackgroundAudio ? creditedSeconds : 0;

        if (_context.Database.IsRelational())
        {
            var recordQuery = _context.WatchTimeRecords
                .Where(w => w.UserId == userId && w.CourseId == courseId && w.LessonId == lessonId && w.CreatedAt >= today && w.CreatedAt < tomorrow);

            var updatedRecordRows = instructorId != Guid.Empty
                ? await recordQuery.ExecuteUpdateAsync(s => s
                    .SetProperty(w => w.WatchedSeconds, w => w.WatchedSeconds + creditedSeconds)
                    .SetProperty(w => w.BackgroundAudioSeconds, w => w.BackgroundAudioSeconds + audioIncrement)
                    .SetProperty(w => w.UpdatedAt, (DateTime?)now)
                    .SetProperty(w => w.InstructorId, w => w.InstructorId == Guid.Empty ? instructorId : w.InstructorId))
                : await recordQuery.ExecuteUpdateAsync(s => s
                    .SetProperty(w => w.WatchedSeconds, w => w.WatchedSeconds + creditedSeconds)
                    .SetProperty(w => w.BackgroundAudioSeconds, w => w.BackgroundAudioSeconds + audioIncrement)
                    .SetProperty(w => w.UpdatedAt, (DateTime?)now));

            if (updatedRecordRows == 0)
            {
                var record = new WatchTimeRecord
                {
                    UserId = userId,
                    CourseId = courseId,
                    LessonId = lessonId,
                    InstructorId = instructorId,
                    WatchedSeconds = creditedSeconds,
                    BackgroundAudioSeconds = audioIncrement,
                    CreatedAt = now
                };
                _context.WatchTimeRecords.Add(record);
                totalWatchedSeconds = creditedSeconds;
            }
            else
            {
                totalWatchedSeconds = await recordQuery
                    .AsNoTracking()
                    .Select(w => w.WatchedSeconds)
                    .FirstOrDefaultAsync();
            }

            // Increment watch time on an existing enrollment only; never auto-create enrollments.
            await _context.Enrollments
                .Where(e => e.UserId == userId && e.CourseId == courseId)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(e => e.TotalWatchedSeconds, e => e.TotalWatchedSeconds + creditedSeconds)
                    .SetProperty(e => e.UpdatedAt, (DateTime?)now));
        }
        else
        {
            // InMemory fallback for non-relational unit tests
            var record = await _context.WatchTimeRecords
                .FirstOrDefaultAsync(w => w.UserId == userId && w.CourseId == courseId && w.LessonId == lessonId && w.CreatedAt >= today && w.CreatedAt < tomorrow);

            if (record != null)
            {
                record.WatchedSeconds += creditedSeconds;
                record.BackgroundAudioSeconds += audioIncrement;
                record.UpdatedAt = now;
                if (record.InstructorId == Guid.Empty && instructorId != Guid.Empty)
                {
                    record.InstructorId = instructorId;
                }
            }
            else
            {
                record = new WatchTimeRecord
                {
                    UserId = userId,
                    CourseId = courseId,
                    LessonId = lessonId,
                    InstructorId = instructorId,
                    WatchedSeconds = creditedSeconds,
                    BackgroundAudioSeconds = audioIncrement,
                    CreatedAt = now
                };
                _context.WatchTimeRecords.Add(record);
            }

            // Increment watch time on an existing enrollment only; never auto-create enrollments.
            var enrollment = await _context.Enrollments
                .FirstOrDefaultAsync(e => e.UserId == userId && e.CourseId == courseId);

            if (enrollment != null)
            {
                enrollment.TotalWatchedSeconds += creditedSeconds;
                enrollment.UpdatedAt = now;
            }

            totalWatchedSeconds = record.WatchedSeconds;
        }

        await _context.SaveChangesAsync();

        return new RecordWatchTimeResponseDto
        {
            Success = true,
            RecordedSeconds = creditedSeconds,
            TotalWatchedSeconds = totalWatchedSeconds,
            LastWatchedPositionSeconds = lastWatchedPositionSeconds,
            Message = "Watch time recorded successfully."
        };
        }
        finally
        {
            userGate?.Lock.Release();
        }
    }

    private async Task<int> UpsertLessonProgressPositionAsync(
        Guid userId,
        Guid lessonId,
        int watchedSeconds,
        int? currentPositionSeconds,
        int? maxLessonPositionSeconds,
        bool trackPersonalSeconds,
        DateTime now)
    {
        var hasExplicitPosition = currentPositionSeconds.HasValue && currentPositionSeconds.Value >= 0;
        var explicitPosition = hasExplicitPosition ? currentPositionSeconds!.Value : 0;
        var personalDelta = trackPersonalSeconds ? watchedSeconds : 0;
        var maxPos = maxLessonPositionSeconds;

        if (_context.Database.IsRelational())
        {
            var progressQuery = _context.LessonProgresses
                .Where(lp => lp.UserId == userId && lp.LessonId == lessonId);

            int updatedProgressRows;
            if (hasExplicitPosition)
            {
                updatedProgressRows = await progressQuery.ExecuteUpdateAsync(s => s
                    .SetProperty(lp => lp.LastWatchedPositionSeconds, explicitPosition)
                    .SetProperty(lp => lp.PersonalWatchedSeconds, lp => lp.PersonalWatchedSeconds + personalDelta)
                    .SetProperty(lp => lp.UpdatedAt, (DateTime?)now));
            }
            else if (maxPos.HasValue)
            {
                var cap = maxPos.Value;
                updatedProgressRows = await progressQuery.ExecuteUpdateAsync(s => s
                    .SetProperty(
                        lp => lp.LastWatchedPositionSeconds,
                        lp => lp.LastWatchedPositionSeconds + watchedSeconds > cap
                            ? cap
                            : lp.LastWatchedPositionSeconds + watchedSeconds)
                    .SetProperty(lp => lp.PersonalWatchedSeconds, lp => lp.PersonalWatchedSeconds + personalDelta)
                    .SetProperty(lp => lp.UpdatedAt, (DateTime?)now));
            }
            else
            {
                updatedProgressRows = await progressQuery.ExecuteUpdateAsync(s => s
                    .SetProperty(lp => lp.LastWatchedPositionSeconds, lp => lp.LastWatchedPositionSeconds + watchedSeconds)
                    .SetProperty(lp => lp.PersonalWatchedSeconds, lp => lp.PersonalWatchedSeconds + personalDelta)
                    .SetProperty(lp => lp.UpdatedAt, (DateTime?)now));
            }

            if (updatedProgressRows == 0)
            {
                var initialPos = hasExplicitPosition
                    ? explicitPosition
                    : (maxPos.HasValue ? Math.Min(watchedSeconds, maxPos.Value) : watchedSeconds);
                var progress = new LessonProgress
                {
                    UserId = userId,
                    LessonId = lessonId,
                    LastWatchedPositionSeconds = initialPos,
                    PersonalWatchedSeconds = personalDelta,
                    IsCompleted = false
                };
                _context.LessonProgresses.Add(progress);
                return initialPos;
            }

            return await progressQuery
                .AsNoTracking()
                .Select(lp => lp.LastWatchedPositionSeconds)
                .FirstOrDefaultAsync();
        }

        var existingProgress = await _context.LessonProgresses
            .FirstOrDefaultAsync(lp => lp.UserId == userId && lp.LessonId == lessonId);

        if (existingProgress != null)
        {
            if (hasExplicitPosition)
            {
                existingProgress.LastWatchedPositionSeconds = explicitPosition;
            }
            else
            {
                var nextPos = existingProgress.LastWatchedPositionSeconds + watchedSeconds;
                existingProgress.LastWatchedPositionSeconds = maxPos.HasValue
                    ? Math.Min(nextPos, maxPos.Value)
                    : nextPos;
            }
            existingProgress.PersonalWatchedSeconds += personalDelta;
            existingProgress.UpdatedAt = now;
            return existingProgress.LastWatchedPositionSeconds;
        }

        var createdPos = hasExplicitPosition
            ? explicitPosition
            : (maxPos.HasValue ? Math.Min(watchedSeconds, maxPos.Value) : watchedSeconds);
        _context.LessonProgresses.Add(new LessonProgress
        {
            UserId = userId,
            LessonId = lessonId,
            LastWatchedPositionSeconds = createdPos,
            PersonalWatchedSeconds = personalDelta,
            IsCompleted = false
        });
        return createdPos;
    }

    private async Task UpsertUserDailyWatchTimeAsync(
        Guid userId,
        string dateKey,
        int watchedSeconds,
        DateTime now)
    {
        if (_context.Database.IsRelational())
        {
            var dailyQuery = _context.UserDailyWatchTimes
                .Where(d => d.UserId == userId && d.DateKey == dateKey);

            var updatedRows = await dailyQuery.ExecuteUpdateAsync(s => s
                .SetProperty(d => d.WatchedSeconds, d => d.WatchedSeconds + watchedSeconds)
                .SetProperty(d => d.UpdatedAt, (DateTime?)now));

            if (updatedRows == 0)
            {
                _context.UserDailyWatchTimes.Add(new UserDailyWatchTime
                {
                    UserId = userId,
                    DateKey = dateKey,
                    WatchedSeconds = watchedSeconds,
                    CreatedAt = now
                });
            }
            return;
        }

        var existingDaily = await _context.UserDailyWatchTimes
            .FirstOrDefaultAsync(d => d.UserId == userId && d.DateKey == dateKey);

        if (existingDaily != null)
        {
            existingDaily.WatchedSeconds += watchedSeconds;
            existingDaily.UpdatedAt = now;
        }
        else
        {
            _context.UserDailyWatchTimes.Add(new UserDailyWatchTime
            {
                UserId = userId,
                DateKey = dateKey,
                WatchedSeconds = watchedSeconds,
                CreatedAt = now
            });
        }
    }
}

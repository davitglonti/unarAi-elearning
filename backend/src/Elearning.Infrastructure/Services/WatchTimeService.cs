using System.Globalization;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Implements watch-time heartbeat processing, anti-cheat validation,
/// student learning telemetry, and instructor subscription revenue pool distributions.
/// </summary>
public partial class WatchTimeService : IWatchTimeService
{
    private readonly ElearningDbContext _context;
    private readonly ISettingsService? _settingsService;
    private readonly ICourseAccessService _courseAccessService;

    public WatchTimeService(
        ElearningDbContext context,
        ISettingsService? settingsService = null,
        ICourseAccessService? courseAccessService = null)
    {
        _context = context;
        _settingsService = settingsService;
        _courseAccessService = courseAccessService ?? new CourseAccessService(_context);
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
        int? currentPositionSeconds = null)
    {
        // 1. Anti-cheat numeric bounds and required identifier validation
        ValidateRecordWatchTimeInput(userId, courseId, lessonId, watchedSeconds, currentPositionSeconds);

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

        // 5. Update LessonProgress position for all authorized viewers;
        //    record per-day watch activity for weekly goals for every authorized course viewer (including Admin/Instructor),
        //    while excluding Admin, course Author, and non-enrolled/unsubscribed Free Preview viewers from WatchTimeRecords & payout pools.
        var now = DateTime.UtcNow;
        var lastWatchedPositionSeconds = await UpsertLessonProgressPositionAsync(
            userId,
            lessonId,
            watchedSeconds,
            currentPositionSeconds,
            trackPersonalSeconds: isInstructorOrAdmin,
            now);

        if (hasAccess)
        {
            var offsetMinutes = NormalizeTimezoneOffset(user.TimezoneOffsetMinutes);
            var localDateKey = now.AddMinutes(offsetMinutes).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            await UpsertUserDailyWatchTimeAsync(userId, localDateKey, watchedSeconds, now);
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

        // 6. Update or insert WatchTimeRecord and increment existing Enrollment for student viewers
        var today = now.Date;
        var tomorrow = today.AddDays(1);
        int totalWatchedSeconds;

        if (_context.Database.IsRelational())
        {
            var recordQuery = _context.WatchTimeRecords
                .Where(w => w.UserId == userId && w.CourseId == courseId && w.LessonId == lessonId && w.CreatedAt >= today && w.CreatedAt < tomorrow);

            var updatedRecordRows = instructorId != Guid.Empty
                ? await recordQuery.ExecuteUpdateAsync(s => s
                    .SetProperty(w => w.WatchedSeconds, w => w.WatchedSeconds + watchedSeconds)
                    .SetProperty(w => w.UpdatedAt, (DateTime?)now)
                    .SetProperty(w => w.InstructorId, w => w.InstructorId == Guid.Empty ? instructorId : w.InstructorId))
                : await recordQuery.ExecuteUpdateAsync(s => s
                    .SetProperty(w => w.WatchedSeconds, w => w.WatchedSeconds + watchedSeconds)
                    .SetProperty(w => w.UpdatedAt, (DateTime?)now));

            if (updatedRecordRows == 0)
            {
                var record = new WatchTimeRecord
                {
                    UserId = userId,
                    CourseId = courseId,
                    LessonId = lessonId,
                    InstructorId = instructorId,
                    WatchedSeconds = watchedSeconds,
                    CreatedAt = now
                };
                _context.WatchTimeRecords.Add(record);
                totalWatchedSeconds = watchedSeconds;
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
                    .SetProperty(e => e.TotalWatchedSeconds, e => e.TotalWatchedSeconds + watchedSeconds)
                    .SetProperty(e => e.UpdatedAt, (DateTime?)now));
        }
        else
        {
            // InMemory fallback for non-relational unit tests
            var record = await _context.WatchTimeRecords
                .FirstOrDefaultAsync(w => w.UserId == userId && w.CourseId == courseId && w.LessonId == lessonId && w.CreatedAt >= today && w.CreatedAt < tomorrow);

            if (record != null)
            {
                record.WatchedSeconds += watchedSeconds;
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
                    WatchedSeconds = watchedSeconds,
                    CreatedAt = now
                };
                _context.WatchTimeRecords.Add(record);
            }

            // Increment watch time on an existing enrollment only; never auto-create enrollments.
            var enrollment = await _context.Enrollments
                .FirstOrDefaultAsync(e => e.UserId == userId && e.CourseId == courseId);

            if (enrollment != null)
            {
                enrollment.TotalWatchedSeconds += watchedSeconds;
                enrollment.UpdatedAt = now;
            }

            totalWatchedSeconds = record.WatchedSeconds;
        }

        await _context.SaveChangesAsync();

        return new RecordWatchTimeResponseDto
        {
            Success = true,
            RecordedSeconds = watchedSeconds,
            TotalWatchedSeconds = totalWatchedSeconds,
            LastWatchedPositionSeconds = lastWatchedPositionSeconds,
            Message = "Watch time recorded successfully."
        };
    }

    private async Task<int> UpsertLessonProgressPositionAsync(
        Guid userId,
        Guid lessonId,
        int watchedSeconds,
        int? currentPositionSeconds,
        bool trackPersonalSeconds,
        DateTime now)
    {
        var hasExplicitPosition = currentPositionSeconds.HasValue && currentPositionSeconds.Value >= 0;
        var explicitPosition = hasExplicitPosition ? currentPositionSeconds!.Value : 0;
        var personalDelta = trackPersonalSeconds ? watchedSeconds : 0;

        if (_context.Database.IsRelational())
        {
            var progressQuery = _context.LessonProgresses
                .Where(lp => lp.UserId == userId && lp.LessonId == lessonId);

            var updatedProgressRows = hasExplicitPosition
                ? await progressQuery.ExecuteUpdateAsync(s => s
                    .SetProperty(lp => lp.LastWatchedPositionSeconds, explicitPosition)
                    .SetProperty(lp => lp.PersonalWatchedSeconds, lp => lp.PersonalWatchedSeconds + personalDelta)
                    .SetProperty(lp => lp.UpdatedAt, (DateTime?)now))
                : await progressQuery.ExecuteUpdateAsync(s => s
                    .SetProperty(lp => lp.LastWatchedPositionSeconds, lp => lp.LastWatchedPositionSeconds + watchedSeconds)
                    .SetProperty(lp => lp.PersonalWatchedSeconds, lp => lp.PersonalWatchedSeconds + personalDelta)
                    .SetProperty(lp => lp.UpdatedAt, (DateTime?)now));

            if (updatedProgressRows == 0)
            {
                var initialPos = hasExplicitPosition ? explicitPosition : watchedSeconds;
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
            existingProgress.LastWatchedPositionSeconds = hasExplicitPosition
                ? explicitPosition
                : existingProgress.LastWatchedPositionSeconds + watchedSeconds;
            existingProgress.PersonalWatchedSeconds += personalDelta;
            existingProgress.UpdatedAt = now;
            return existingProgress.LastWatchedPositionSeconds;
        }

        var createdPos = hasExplicitPosition ? explicitPosition : watchedSeconds;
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

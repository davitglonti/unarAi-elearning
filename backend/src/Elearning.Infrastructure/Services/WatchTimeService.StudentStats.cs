using System.Globalization;
using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public partial class WatchTimeService
{
    /// <summary>
    /// Retrieves personal learning analytics, total watch hours, and most watched course for a student.
    /// </summary>
    public async Task<StudentWatchStatsDto> GetStudentWatchStatsAsync(Guid userId)
    {
        var records = await _context.WatchTimeRecords
            .AsNoTracking()
            .Where(w => w.UserId == userId)
            .ToListAsync();

        var userLessonProgresses = await _context.LessonProgresses
            .AsNoTracking()
            .Where(lp => lp.UserId == userId && lp.Lesson != null && lp.Lesson.Section != null)
            .Select(lp => new
            {
                CourseId = lp.Lesson!.Section!.CourseId,
                lp.LessonId,
                lp.IsCompleted,
                lp.LastWatchedPositionSeconds,
                lp.PersonalWatchedSeconds,
                ActivityAt = lp.UpdatedAt ?? lp.CreatedAt
            })
            .ToListAsync();

        var secondsByCourse = new Dictionary<Guid, int>();
        foreach (var r in records)
        {
            secondsByCourse[r.CourseId] = secondsByCourse.GetValueOrDefault(r.CourseId) + r.WatchedSeconds;
        }
        foreach (var p in userLessonProgresses)
        {
            if (p.PersonalWatchedSeconds > 0)
            {
                secondsByCourse[p.CourseId] = secondsByCourse.GetValueOrDefault(p.CourseId) + p.PersonalWatchedSeconds;
            }
        }

        var totalSeconds = secondsByCourse.Values.Sum();
        var totalHours = Math.Round((double)totalSeconds / 3600.0, 1);

        var courseGroups = secondsByCourse
            .Select(kv => new
            {
                CourseId = kv.Key,
                Seconds = kv.Value
            })
            .OrderByDescending(x => x.Seconds)
            .ToList();

        var mostWatched = courseGroups.FirstOrDefault();
        string? mostWatchedTitle = null;
        int mostWatchedSeconds = mostWatched?.Seconds ?? 0;

        if (mostWatched != null)
        {
            var course = await _context.Courses.AsNoTracking().FirstOrDefaultAsync(c => c.Id == mostWatched.CourseId);
            mostWatchedTitle = course?.Title;
        }

        var courseIds = courseGroups.Select(cg => cg.CourseId).ToList();
        var courses = await _context.Courses
            .AsNoTracking()
            .Include(c => c.Instructor)
            .Include(c => c.Sections).ThenInclude(s => s.Lessons)
            .Where(c => courseIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id);

        var userCompletedLessonIds = userLessonProgresses
            .Where(lp => lp.IsCompleted)
            .Select(lp => lp.LessonId)
            .ToHashSet();

        var progressByLessonId = userLessonProgresses
            .GroupBy(lp => lp.LessonId)
            .ToDictionary(
                g => g.Key,
                g => g.OrderByDescending(x => x.ActivityAt).First());

        var latestRecordByCourse = records
            .GroupBy(r => r.CourseId)
            .ToDictionary(
                g => g.Key,
                g => g.OrderByDescending(r => r.CreatedAt).First());

        var latestProgressByCourse = userLessonProgresses
            .GroupBy(lp => lp.CourseId)
            .ToDictionary(
                g => g.Key,
                g => g.OrderByDescending(lp => lp.ActivityAt).First());

        var courseStats = courseGroups.Select(cg =>
        {
            courses.TryGetValue(cg.CourseId, out var c);
            var orderedLessons = c?.Sections?
                .OrderBy(s => s.OrderIndex)
                .SelectMany(s => s.Lessons.OrderBy(l => l.OrderIndex))
                .ToList() ?? new List<Elearning.Domain.Entities.Lesson>();
            var lessonsById = orderedLessons.ToDictionary(l => l.Id);
            var totalLessons = orderedLessons.Count;
            var completedCount = orderedLessons.Count(l => userCompletedLessonIds.Contains(l.Id));
            var percent = totalLessons > 0 ? (int)Math.Round((double)completedCount / totalLessons * 100.0) : 0;

            latestRecordByCourse.TryGetValue(cg.CourseId, out var latestRec);
            latestProgressByCourse.TryGetValue(cg.CourseId, out var latestProg);

            Elearning.Domain.Entities.Lesson? resumeLesson = null;
            if (latestRec != null && lessonsById.TryGetValue(latestRec.LessonId, out var recLesson))
            {
                resumeLesson = recLesson;
            }
            if (latestProg != null && lessonsById.TryGetValue(latestProg.LessonId, out var progLesson))
            {
                if (resumeLesson == null || latestRec == null || (latestProg.ActivityAt >= latestRec.CreatedAt && latestProg.LastWatchedPositionSeconds > 0))
                {
                    resumeLesson = progLesson;
                }
            }
            resumeLesson ??= orderedLessons.FirstOrDefault(l => !userCompletedLessonIds.Contains(l.Id))
                ?? orderedLessons.FirstOrDefault();

            var lastWatchedPositionSeconds = 0;
            if (resumeLesson != null && progressByLessonId.TryGetValue(resumeLesson.Id, out var resumeProg))
            {
                lastWatchedPositionSeconds = resumeProg.LastWatchedPositionSeconds;
            }

            var lastWatchedAt = latestRec != null && latestProg != null
                ? (latestRec.CreatedAt >= latestProg.ActivityAt ? latestRec.CreatedAt : latestProg.ActivityAt)
                : (latestRec?.CreatedAt ?? latestProg?.ActivityAt);

            return new StudentCourseWatchStatDto
            {
                CourseId = cg.CourseId,
                CourseTitle = c?.Title ?? "Course",
                ThumbnailUrl = c?.ThumbnailUrl,
                InstructorName = c?.Instructor?.FullName ?? string.Empty,
                WatchedSeconds = cg.Seconds,
                WatchedHours = Math.Round((double)cg.Seconds / 3600.0, 1),
                CompletedLessonsCount = completedCount,
                TotalLessonsCount = totalLessons,
                ProgressPercentage = percent,
                LastWatchedLessonId = resumeLesson?.Id,
                LastWatchedLessonTitle = resumeLesson?.Title,
                LastWatchedPositionSeconds = lastWatchedPositionSeconds,
                LastWatchedLessonDurationMinutes = resumeLesson?.DurationMinutes ?? 0,
                LastWatchedVideoUrl = resumeLesson?.VideoUrl,
                LastWatchedAt = lastWatchedAt
            };
        }).ToList();

        // Compute accurate day-by-day breakdown for the CURRENT week (Mon–Sun) in the user's timezone.
        // Never leak cumulative all-time PersonalWatchedSeconds or prior weeks' records into this week's chart.
        var userPrefs = await _context.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.WeeklyGoalMinutes, u.TimezoneOffsetMinutes })
            .FirstOrDefaultAsync();

        var weeklyGoalMinutes = userPrefs != null && userPrefs.WeeklyGoalMinutes >= 30
            ? userPrefs.WeeklyGoalMinutes
            : 300;
        var offsetMinutes = userPrefs != null
            ? NormalizeTimezoneOffset(userPrefs.TimezoneOffsetMinutes)
            : 240;

        var localNow = DateTime.UtcNow.AddMinutes(offsetMinutes);
        var localToday = localNow.Date;
        var daysSinceMonday = ((int)localToday.DayOfWeek + 6) % 7;
        var weekStartLocal = localToday.AddDays(-daysSinceMonday);
        var weekEndLocalExclusive = weekStartLocal.AddDays(7);
        var weekStartUtc = DateTime.SpecifyKind(weekStartLocal.AddMinutes(-offsetMinutes), DateTimeKind.Utc);
        var weekEndUtc = DateTime.SpecifyKind(weekEndLocalExclusive.AddMinutes(-offsetMinutes), DateTimeKind.Utc);

        var weekDateKeys = Enumerable.Range(0, 7)
            .Select(i => weekStartLocal.AddDays(i).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture))
            .ToList();

        var dailyLogMap = await _context.UserDailyWatchTimes
            .AsNoTracking()
            .Where(d => d.UserId == userId && weekDateKeys.Contains(d.DateKey))
            .ToDictionaryAsync(d => d.DateKey, d => d.WatchedSeconds);

        // Also map current-week WatchTimeRecords by local date so historical student watch records
        // from earlier days of the current week appear accurately by day without double-counting.
        var recordDayMap = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var r in records)
        {
            var createdUtc = EnsureUtc(r.CreatedAt);
            if (createdUtc >= weekStartUtc && createdUtc < weekEndUtc)
            {
                var key = createdUtc.AddMinutes(offsetMinutes).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
                recordDayMap[key] = recordDayMap.GetValueOrDefault(key) + r.WatchedSeconds;
            }
        }

        var weeklyBreakdown = new List<DailyWatchStatDto>(7);
        for (int i = 0; i < 7; i++)
        {
            var dayDate = weekStartLocal.AddDays(i);
            var key = weekDateKeys[i];
            var fromDailyLog = dailyLogMap.GetValueOrDefault(key);
            var fromRecords = recordDayMap.GetValueOrDefault(key);
            var daySeconds = Math.Max(fromDailyLog, fromRecords);

            weeklyBreakdown.Add(new DailyWatchStatDto
            {
                Date = key,
                DayOfWeekIndex = i,
                DayLabel = GeorgianDayLabels[i],
                WatchedSeconds = daySeconds,
                WatchedMinutes = Math.Round(daySeconds / 60.0, 1),
                IsToday = dayDate == localToday
            });
        }

        var weeklyWatchSeconds = weeklyBreakdown.Sum(d => d.WatchedSeconds);
        var weeklyWatchHours = Math.Round(weeklyWatchSeconds / 3600.0, 2);
        var weeklyGoalSeconds = weeklyGoalMinutes * 60;
        var weeklyProgressPercent = weeklyGoalSeconds > 0
            ? Math.Min(100, (int)Math.Round((double)weeklyWatchSeconds / weeklyGoalSeconds * 100.0))
            : 0;
        var weeklyRemainingSeconds = Math.Max(0, weeklyGoalSeconds - weeklyWatchSeconds);

        // Compute daily study streak (consecutive calendar days with validated watch time or completed lessons/quizzes)
        var allDailyLogs = await _context.UserDailyWatchTimes
            .AsNoTracking()
            .Where(d => d.UserId == userId && d.WatchedSeconds > 0)
            .Select(d => d.DateKey)
            .ToListAsync();

        var studyDates = new SortedSet<DateTime>();
        foreach (var dateKey in allDailyLogs)
        {
            if (DateTime.TryParseExact(dateKey, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedDate))
            {
                studyDates.Add(parsedDate.Date);
            }
        }
        foreach (var r in records.Where(r => r.WatchedSeconds > 0))
        {
            studyDates.Add(EnsureUtc(r.CreatedAt).AddMinutes(offsetMinutes).Date);
        }

        var passedQuizzesCount = await _context.QuizAttempts
            .AsNoTracking()
            .Where(qa => qa.UserId == userId && qa.Passed)
            .Select(qa => qa.QuizId)
            .Distinct()
            .CountAsync();

        var certificatesCount = await _context.Certificates
            .AsNoTracking()
            .CountAsync(cert => cert.UserId == userId);

        var lessonNotesCount = await _context.LessonNotes
            .AsNoTracking()
            .CountAsync(note => note.UserId == userId);

        var flashcardReviewsCount = await _context.StudentFlashcards
            .AsNoTracking()
            .CountAsync(fc => fc.UserId == userId && (fc.Repetitions > 0 || fc.LastReviewedAt != null));

        var lessonRatingsCount = await _context.LessonRatings
            .AsNoTracking()
            .CountAsync(lr => lr.UserId == userId);

        var aiRequestsCount = await _context.AiUsageLogs
            .AsNoTracking()
            .CountAsync(al => al.UserId == userId);

        var completedCoursesCount = courseStats.Count(cs => cs.TotalLessonsCount > 0 && cs.CompletedLessonsCount >= cs.TotalLessonsCount);

        var achievementRewardsJson = await _context.SiteSettings
            .AsNoTracking()
            .Where(s => s.Key == "SiteSetting:AchievementRewards")
            .Select(s => s.Value)
            .FirstOrDefaultAsync();

        var studiedToday = studyDates.Contains(localToday);
        var currentStreakDays = 0;
        var streakAnchor = studiedToday
            ? localToday
            : (studyDates.Contains(localToday.AddDays(-1)) ? localToday.AddDays(-1) : (DateTime?)null);

        if (streakAnchor.HasValue)
        {
            var cursor = streakAnchor.Value;
            while (studyDates.Contains(cursor))
            {
                currentStreakDays++;
                cursor = cursor.AddDays(-1);
            }
        }

        var longestStreakDays = 0;
        var runningStreak = 0;
        DateTime? prevDate = null;
        foreach (var d in studyDates)
        {
            runningStreak = prevDate.HasValue && (d - prevDate.Value).Days == 1
                ? runningStreak + 1
                : 1;
            if (runningStreak > longestStreakDays)
            {
                longestStreakDays = runningStreak;
            }
            prevDate = d;
        }

        var evaluation = BuildAchievementLevels(
            achievementRewardsJson,
            new AchievementMetrics(
                TotalWatchMinutes: totalSeconds / 60,
                TotalCompletedLessonsCount: userCompletedLessonIds.Count,
                WatchedCoursesCount: courseGroups.Count,
                ActiveStudyDaysTotal: studyDates.Count,
                LessonNotesCount: lessonNotesCount,
                PassedQuizzesCount: passedQuizzesCount,
                LessonRatingsCount: lessonRatingsCount,
                BestStreakMetric: Math.Max(currentStreakDays, longestStreakDays),
                FlashcardReviewsCount: flashcardReviewsCount,
                WeeklyProgressPercent: weeklyProgressPercent,
                CompletedCoursesCount: completedCoursesCount,
                CertificatesCount: certificatesCount,
                AiRequestsCount: aiRequestsCount));

        var totalBackgroundAudioSeconds = await _context.WatchTimeRecords
            .AsNoTracking()
            .Where(w => w.UserId == userId)
            .SumAsync(w => (int?)w.BackgroundAudioSeconds) ?? 0;

        return new StudentWatchStatsDto
        {
            TotalWatchSeconds = totalSeconds,
            TotalBackgroundAudioSeconds = totalBackgroundAudioSeconds,
            TotalWatchHours = totalHours,
            MostWatchedCourseTitle = mostWatchedTitle,
            MostWatchedCourseSeconds = mostWatchedSeconds,
            CourseStats = courseStats,
            WeeklyGoalMinutes = weeklyGoalMinutes,
            WeeklyWatchSeconds = weeklyWatchSeconds,
            WeeklyWatchHours = weeklyWatchHours,
            WeeklyProgressPercent = weeklyProgressPercent,
            WeeklyRemainingSeconds = weeklyRemainingSeconds,
            WeekStartDate = weekDateKeys[0],
            WeekEndDate = weekDateKeys[6],
            WeeklyBreakdown = weeklyBreakdown,
            CurrentStreakDays = currentStreakDays,
            LongestStreakDays = longestStreakDays,
            StudiedToday = studiedToday,
            ActiveStudyDaysCount = studyDates.Count,
            TotalXp = evaluation.TotalXp,
            LevelNumber = evaluation.CurrentLevel.LevelNumber,
            LevelTitle = evaluation.CurrentLevel.Title,
            CurrentLevelMinXp = 0,
            NextLevelXp = evaluation.CurrentLevel.Quests.Sum(q => q.XpReward) + evaluation.NextLevelMinXp,
            LevelProgressPercent = evaluation.CurrentLevel.ProgressPercent,
            BonusAiDailyLimit = evaluation.BonusAiDailyLimit,
            Levels = evaluation.Levels,
            Achievements = evaluation.Achievements
        };
    }
}

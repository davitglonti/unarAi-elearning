using System.Globalization;
using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public partial class WatchTimeService
{
    /// <summary>
    /// Returns watch-time records eligible for platform analytics and subscription pool payouts,
    /// excluding administrators and course authors watching their own courses.
    /// </summary>
    private async Task<List<WatchTimeRecord>> GetBillableWatchTimeRecordsAsync(
        DateTime? fromDate = null,
        DateTime? toDate = null)
    {
        var query = _context.WatchTimeRecords.AsNoTracking().AsQueryable();

        if (fromDate.HasValue)
            query = query.Where(w => w.CreatedAt >= fromDate.Value);

        if (toDate.HasValue)
            query = query.Where(w => w.CreatedAt <= toDate.Value);

        var records = await query.ToListAsync();
        if (records.Count == 0)
        {
            return records;
        }

        var adminUserIds = (await _context.Users
            .AsNoTracking()
            .Where(u => u.Role == UserRole.Admin)
            .Select(u => u.Id)
            .ToListAsync())
            .ToHashSet();

        var courseIds = records.Select(r => r.CourseId).Distinct().ToList();
        var courseInstructors = await _context.Courses
            .AsNoTracking()
            .Where(c => courseIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, c => c.InstructorId);

        return records
            .Where(r =>
                !adminUserIds.Contains(r.UserId)
                && (r.InstructorId == Guid.Empty || r.UserId != r.InstructorId)
                && (!courseInstructors.TryGetValue(r.CourseId, out var ownerId) || ownerId == Guid.Empty || r.UserId != ownerId))
            .ToList();
    }

    /// <summary>
    /// Computes platform-wide watch time telemetry, top watched courses, and proportional instructor payouts.
    /// </summary>
    public async Task<AdminWatchTimeAnalyticsDto> GetAdminWatchTimeAnalyticsAsync(
        DateTime? fromDate = null,
        DateTime? toDate = null,
        decimal? customPoolAmount = null)
    {
        var records = await GetBillableWatchTimeRecordsAsync(fromDate, toDate);

        var totalPlatformSeconds = records.Sum(r => r.WatchedSeconds);
        var totalPlatformHours = Math.Round((double)totalPlatformSeconds / 3600.0, 1);

        // Calculate subscription revenue pool & per-subscriber pool weights (User-Centric model)
        var (totalPool, userDirectWeights) = await ResolveSubscriptionPoolAsync(fromDate, toDate, customPoolAmount);
        var (instructorRawPayouts, _) = ComputeUserCentricPayouts(records, totalPool, userDirectWeights);

        // Top courses by watch time
        var topCoursesGroup = records
            .GroupBy(r => r.CourseId)
            .Select(g => new
            {
                CourseId = g.Key,
                Seconds = g.Sum(x => x.WatchedSeconds),
                DistinctStudents = g.Select(x => x.UserId).Distinct().Count()
            })
            .OrderByDescending(x => x.Seconds)
            .Take(10)
            .ToList();

        var courseIds = topCoursesGroup.Select(x => x.CourseId).ToList();
        var coursesDict = await _context.Courses
            .AsNoTracking()
            .Include(c => c.Instructor)
            .Where(c => courseIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id);

        var topCourses = topCoursesGroup.Select(x =>
        {
            coursesDict.TryGetValue(x.CourseId, out var c);
            return new TopCourseWatchDto
            {
                CourseId = x.CourseId,
                Title = c?.Title ?? "Course",
                Instructor = c?.Instructor?.FullName ?? "Instructor",
                WatchHours = Math.Round((double)x.Seconds / 3600.0, 1),
                WatchedSeconds = x.Seconds,
                StudentsCount = x.DistinctStudents
            };
        }).ToList();

        // Instructor payout shares
        var instructorGroups = records
            .GroupBy(r => r.InstructorId)
            .Select(g => new
            {
                InstructorId = g.Key,
                Seconds = g.Sum(x => x.WatchedSeconds)
            })
            .OrderByDescending(x => x.Seconds)
            .ToList();

        var instructorIds = instructorGroups.Select(x => x.InstructorId).ToList();
        var instructorsDict = await _context.Users
            .AsNoTracking()
            .Where(u => instructorIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id);

        var instructorPayoutShares = instructorGroups.Select(g =>
        {
            instructorsDict.TryGetValue(g.InstructorId, out var inst);
            var watchHours = Math.Round((double)g.Seconds / 3600.0, 1);
            var rawPayout = instructorRawPayouts.GetValueOrDefault(g.InstructorId, 0m);
            var estimatedPayout = Math.Round(rawPayout, 2);
            var percentageShare = totalPool > 0m
                ? Math.Round((double)(rawPayout / totalPool * 100m), 2)
                : (totalPlatformSeconds > 0
                    ? Math.Round((double)g.Seconds / totalPlatformSeconds * 100.0, 2)
                    : 0);

            return new InstructorPayoutShareDto
            {
                InstructorId = g.InstructorId,
                InstructorName = inst?.FullName ?? "Instructor",
                InstructorEmail = inst?.Email ?? string.Empty,
                WatchHours = watchHours,
                WatchedSeconds = g.Seconds,
                PercentageShare = percentageShare,
                EstimatedPayoutFromPool = estimatedPayout
            };
        })
        .OrderByDescending(s => s.EstimatedPayoutFromPool)
        .ThenByDescending(s => s.WatchedSeconds)
        .ToList();

        return new AdminWatchTimeAnalyticsDto
        {
            TotalPlatformWatchSeconds = totalPlatformSeconds,
            TotalPlatformWatchHours = totalPlatformHours,
            SubscriptionPoolTotal = totalPool,
            TopCoursesByWatchTime = topCourses,
            InstructorPayoutShares = instructorPayoutShares
        };
    }

    /// <summary>
    /// Calculates an instructor's total watch hours, platform pool percentage share, and estimated subscription earnings.
    /// </summary>
    public async Task<InstructorWatchTimeEarningsDto> GetInstructorWatchTimeEarningsAsync(
        Guid instructorId,
        decimal? customPoolAmount = null)
    {
        var allRecords = await GetBillableWatchTimeRecordsAsync();
        var totalPlatformSeconds = allRecords.Sum(r => r.WatchedSeconds);

        var instructorRecords = allRecords.Where(r => r.InstructorId == instructorId).ToList();
        var instructorSeconds = instructorRecords.Sum(r => r.WatchedSeconds);
        var instructorHours = Math.Round((double)instructorSeconds / 3600.0, 1);

        var (totalPool, userDirectWeights) = await ResolveSubscriptionPoolAsync(null, null, customPoolAmount);
        var (instructorRawPayouts, courseRawPayouts) = ComputeUserCentricPayouts(allRecords, totalPool, userDirectWeights);

        var instructorRawEarnings = instructorRawPayouts.GetValueOrDefault(instructorId, 0m);
        var estimatedEarnings = Math.Round(instructorRawEarnings, 2);
        var percentageShare = totalPool > 0m
            ? Math.Round((double)(instructorRawEarnings / totalPool * 100m), 2)
            : (totalPlatformSeconds > 0
                ? Math.Round((double)instructorSeconds / totalPlatformSeconds * 100.0, 2)
                : 0);

        // Course breakdown
        var courseGroups = instructorRecords
            .GroupBy(r => r.CourseId)
            .Select(g => new
            {
                CourseId = g.Key,
                Seconds = g.Sum(x => x.WatchedSeconds),
                DistinctStudents = g.Select(x => x.UserId).Distinct().Count()
            })
            .OrderByDescending(x => x.Seconds)
            .ToList();

        var courseIds = courseGroups.Select(x => x.CourseId).ToList();
        var coursesDict = await _context.Courses
            .AsNoTracking()
            .Where(c => courseIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id);

        var courseBreakdown = courseGroups.Select(g =>
        {
            coursesDict.TryGetValue(g.CourseId, out var c);
            var courseHours = Math.Round((double)g.Seconds / 3600.0, 1);
            var courseEarnings = Math.Round(courseRawPayouts.GetValueOrDefault(g.CourseId, 0m), 2);

            return new InstructorCourseWatchBreakdownDto
            {
                CourseId = g.CourseId,
                CourseTitle = c?.Title ?? "Course",
                ThumbnailUrl = c?.ThumbnailUrl,
                WatchedSeconds = g.Seconds,
                WatchedHours = courseHours,
                StudentsCount = g.DistinctStudents,
                EstimatedEarnings = courseEarnings
            };
        }).ToList();

        return new InstructorWatchTimeEarningsDto
        {
            InstructorId = instructorId,
            TotalInstructorWatchHours = instructorHours,
            TotalInstructorWatchSeconds = instructorSeconds,
            PercentageOfPlatformPool = percentageShare,
            EstimatedSubscriptionEarnings = estimatedEarnings,
            PlatformPoolTotal = totalPool,
            CourseBreakdown = courseBreakdown
        };
    }

    private async Task<(decimal TotalPool, Dictionary<Guid, decimal> UserDirectWeights)> ResolveSubscriptionPoolAsync(
        DateTime? fromDate,
        DateTime? toDate,
        decimal? customPoolAmount)
    {
        if (customPoolAmount.HasValue)
        {
            return (customPoolAmount.Value, new Dictionary<Guid, decimal>());
        }

        var poolSharePercent = 80m;
        if (_settingsService != null)
        {
            var settings = await _settingsService.GetSettingsAsync();
            poolSharePercent = settings.SubscriptionPoolShare;
        }
        else
        {
            var setting = await _context.SiteSettings.AsNoTracking()
                .FirstOrDefaultAsync(s => s.Key == "SiteSetting:SubscriptionPoolShare");
            if (setting != null && decimal.TryParse(setting.Value, out var val))
                poolSharePercent = val;
        }

        var orderQuery = _context.Orders.AsNoTracking().Where(o => o.PaymentStatus == PaymentStatus.Paid);
        if (fromDate.HasValue)
            orderQuery = orderQuery.Where(o => o.CreatedAt >= fromDate.Value);
        if (toDate.HasValue)
            orderQuery = orderQuery.Where(o => o.CreatedAt <= toDate.Value);

        var subOrdersByUser = await orderQuery
            .Where(o => o.OrderType == "Subscription")
            .GroupBy(o => o.UserId)
            .Select(g => new { UserId = g.Key, PaidAmount = g.Sum(o => o.Amount) })
            .ToListAsync();

        if (subOrdersByUser.Count > 0)
        {
            var ratio = poolSharePercent / 100m;
            var totalSubPool = subOrdersByUser.Sum(x => x.PaidAmount) * ratio;
            var userWeights = subOrdersByUser
                .Where(x => x.PaidAmount > 0m)
                .ToDictionary(x => x.UserId, x => x.PaidAmount * ratio);
            return (totalSubPool, userWeights);
        }

        var fallbackRevenue = await orderQuery.SumAsync(o => (decimal?)o.Amount) ?? 0m;
        return (fallbackRevenue * (poolSharePercent / 100m), new Dictionary<Guid, decimal>());
    }

    /// <summary>
    /// User-Centric subscription pool distribution:
    /// Each active subscriber's pool contribution is split across ONLY the instructors/courses
    /// that specific student watched (proportional to their watch time).
    /// Any remaining pool (dormant subscribers, B2B/non-order watchers, or customPoolAmount)
    /// is distributed equally per active watching student, and within each student by watch time.
    /// </summary>
    private static (Dictionary<Guid, decimal> InstructorPayouts, Dictionary<Guid, decimal> CoursePayouts) ComputeUserCentricPayouts(
        List<WatchTimeRecord> records,
        decimal totalPool,
        Dictionary<Guid, decimal> userDirectWeights)
    {
        var instructorPayouts = new Dictionary<Guid, decimal>();
        var coursePayouts = new Dictionary<Guid, decimal>();

        if (totalPool <= 0m || records.Count == 0)
            return (instructorPayouts, coursePayouts);

        var studentGroups = records
            .Where(r => r.WatchedSeconds > 0)
            .GroupBy(r => r.UserId)
            .Select(g => new
            {
                UserId = g.Key,
                TotalSeconds = g.Sum(r => r.WatchedSeconds),
                CourseSlices = g
                    .GroupBy(r => new { r.CourseId, r.InstructorId })
                    .Select(cg => new
                    {
                        cg.Key.CourseId,
                        cg.Key.InstructorId,
                        Seconds = cg.Sum(x => x.WatchedSeconds)
                    })
                    .ToList()
            })
            .Where(s => s.TotalSeconds > 0)
            .ToList();

        if (studentGroups.Count == 0)
            return (instructorPayouts, coursePayouts);

        var allocatedDirect = studentGroups.Sum(s => userDirectWeights.GetValueOrDefault(s.UserId, 0m));
        var scaleDirect = allocatedDirect > totalPool && allocatedDirect > 0m
            ? totalPool / allocatedDirect
            : 1m;
        var remainderPerStudent = allocatedDirect < totalPool
            ? (totalPool - allocatedDirect) / studentGroups.Count
            : 0m;

        foreach (var student in studentGroups)
        {
            var direct = userDirectWeights.GetValueOrDefault(student.UserId, 0m) * scaleDirect;
            var studentBudget = direct + remainderPerStudent;
            if (studentBudget <= 0m)
                continue;

            foreach (var slice in student.CourseSlices)
            {
                var share = studentBudget * (slice.Seconds / (decimal)student.TotalSeconds);
                instructorPayouts[slice.InstructorId] = instructorPayouts.GetValueOrDefault(slice.InstructorId, 0m) + share;
                coursePayouts[slice.CourseId] = coursePayouts.GetValueOrDefault(slice.CourseId, 0m) + share;
            }
        }

        return (instructorPayouts, coursePayouts);
    }
}

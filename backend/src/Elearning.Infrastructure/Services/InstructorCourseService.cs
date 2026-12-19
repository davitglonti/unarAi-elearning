using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Implements instructor course authoring, multi-section/lesson curriculum orchestration,
/// moderation workflow gating, and instructor performance summaries.
/// </summary>
public partial class InstructorCourseService : IInstructorCourseService
{
    private readonly ElearningDbContext _context;
    private readonly IRefundService _refundService;
    private readonly INotificationService _notificationService;

    public InstructorCourseService(
        ElearningDbContext context,
        IRefundService? refundService = null,
        INotificationService? notificationService = null)
    {
        _context = context;
        _refundService = refundService ?? new RefundService(_context);
        _notificationService = notificationService ?? new NotificationService(_context);
    }

    public async Task<InstructorSummaryDto> GetMyInstructorCoursesAsync(Guid userId, string? userEmail)
    {
        var instructor = await ResolveInstructorAsync(userId, userEmail);

        var query = _context.Courses
            .AsNoTracking()
            .Include(c => c.Category)
            .Include(c => c.Instructor)
            .Include(c => c.Enrollments)
            .Include(c => c.Reviews)
            .Include(c => c.Sections)
                .ThenInclude(s => s.Lessons)
            .AsQueryable();

        // Show ONLY courses authored by this specific user (even when logged in as Admin)
        query = query.Where(c => c.InstructorId == instructor.Id);

        var courses = await query.OrderByDescending(c => c.CreatedAt).ToListAsync();
        var instructorCourseIds = courses.Select(c => c.Id).ToList();

        var lessonRatingByCourse = instructorCourseIds.Count > 0
            ? await _context.LessonRatings
                .AsNoTracking()
                .Where(lr => instructorCourseIds.Contains(lr.CourseId))
                .GroupBy(lr => lr.CourseId)
                .Select(g => new
                {
                    CourseId = g.Key,
                    AverageRating = g.Average(x => (double)x.Rating),
                    RatingsCount = g.Count()
                })
                .ToDictionaryAsync(x => x.CourseId)
            : new();

        var courseOrders = instructorCourseIds.Count > 0
            ? await _context.Orders
                .AsNoTracking()
                .Where(o => !o.IsDeleted
                    && o.CourseId.HasValue
                    && instructorCourseIds.Contains(o.CourseId.Value)
                    && (o.PaymentStatus == PaymentStatus.Paid || o.PaymentStatus == PaymentStatus.Refunded))
                .ToListAsync()
            : new List<Order>();

        var refundedOrdersCount = courseOrders.Count(o => o.PaymentStatus == PaymentStatus.Refunded);
        var paidOrders = courseOrders
            .Where(o => o.PaymentStatus == PaymentStatus.Paid)
            .ToList();

        var paidRevenueByCourse = paidOrders
            .Where(o => o.CourseId.HasValue)
            .GroupBy(o => o.CourseId!.Value)
            .ToDictionary(g => g.Key, g => g.Sum(o => o.Amount));

        var courseItems = courses.Select(c =>
        {
            var totalLessons = c.Sections.Sum(s => s.Lessons.Count);
            var studentsCount = c.Enrollments.Count;
            var revenue = paidRevenueByCourse.GetValueOrDefault(c.Id, 0m);
            var avgRating = c.Reviews.Count > 0 ? c.Reviews.Average(r => r.Rating) : 5.0;
            lessonRatingByCourse.TryGetValue(c.Id, out var lessonRatingAgg);

            return new InstructorCourseItemDto
            {
                Id = c.Id,
                Title = c.Title,
                Description = c.Description,
                ThumbnailUrl = c.ThumbnailUrl,
                Price = c.Price,
                Level = c.Level.ToString(),
                CategoryName = c.Category != null ? c.Category.Name : "General",
                CategoryId = c.CategoryId,
                InstructorId = c.InstructorId,
                InstructorName = c.Instructor?.FullName ?? instructor.FullName,
                InstructorEmail = c.Instructor?.Email ?? instructor.Email,
                IsPublished = c.IsPublished,
                ApprovalStatus = c.ApprovalStatus,
                RejectionReason = c.RejectionReason,
                DeletionRequested = c.DeletionRequested,
                DeletionReason = c.DeletionReason,
                DeletionRequestedAt = c.DeletionRequestedAt,
                SectionsCount = c.Sections.Count,
                LessonsCount = totalLessons,
                StudentsCount = studentsCount,
                Revenue = revenue,
                Rating = Math.Round(avgRating, 1),
                LessonAverageRating = lessonRatingAgg != null ? Math.Round(lessonRatingAgg.AverageRating, 1) : 0.0,
                LessonRatingsCount = lessonRatingAgg?.RatingsCount ?? 0,
                CreatedAt = c.CreatedAt
            };
        }).ToList();

        var totalCoursesCount = courseItems.Count;
        var totalLessonsCount = courseItems.Sum(c => c.LessonsCount);
        var totalStudentsCount = courseItems.Sum(c => c.StudentsCount);
        var totalRevenueAmount = paidOrders.Sum(o => o.Amount);
        var overallRating = courseItems.Count > 0 ? courseItems.Average(c => c.Rating) : 5.0;

        decimal clearedRevenue = 0m;
        decimal bufferedRevenue = 0m;
        int earlyReleasedOrdersCount = 0;

        if (paidOrders.Count > 0)
        {
            var eligibilities = await _refundService.EvaluateOrdersEligibilityBatchAsync(paidOrders);
            foreach (var order in paidOrders)
            {
                if (!eligibilities.TryGetValue(order.Id, out var el))
                {
                    continue;
                }

                if (el.IsBufferCleared)
                {
                    clearedRevenue += order.Amount;
                    if (el.DaysRemaining > 0)
                    {
                        earlyReleasedOrdersCount++;
                    }
                }
                else
                {
                    bufferedRevenue += order.Amount;
                }
            }
        }

        return new InstructorSummaryDto
        {
            TotalCourses = totalCoursesCount,
            TotalLessons = totalLessonsCount,
            TotalStudents = totalStudentsCount,
            TotalRevenue = totalRevenueAmount,
            ClearedRevenue = clearedRevenue,
            BufferedRevenue = bufferedRevenue,
            EarlyReleasedOrdersCount = earlyReleasedOrdersCount,
            RefundedOrdersCount = refundedOrdersCount,
            AverageRating = Math.Round(overallRating, 1),
            Courses = courseItems
        };
    }

    private async Task<User> ResolveInstructorAsync(Guid userId, string? userEmail)
    {
        var user = await _context.Users.FindAsync(userId);
        if (user == null && !string.IsNullOrWhiteSpace(userEmail))
        {
            user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == userEmail.ToLower());
        }

        if (user == null)
        {
            throw new UnauthorizedAccessException("Session expired or user account not found. Please log out and log back in.");
        }

        return user;
    }
}

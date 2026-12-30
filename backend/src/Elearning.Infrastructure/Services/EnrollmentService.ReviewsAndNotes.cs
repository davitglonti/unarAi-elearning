using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Course reviews and lesson notes operations for <see cref="EnrollmentService"/>.
/// </summary>
public partial class EnrollmentService
{

    public async Task<List<ReviewDto>> GetCourseReviewsAsync(Guid courseId)
    {
        return await _context.Reviews
            .Include(r => r.User)
            .Where(r => r.CourseId == courseId)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new ReviewDto
            {
                Id = r.Id,
                UserId = r.UserId,
                UserName = r.User != null ? r.User.FullName : "Student",
                UserAvatar = r.User != null ? r.User.AvatarUrl : null,
                Rating = r.Rating,
                Comment = r.Comment,
                CreatedAt = r.CreatedAt
            })
            .ToListAsync();
    }

    public async Task<ReviewDto> AddCourseReviewAsync(Guid courseId, Guid userId, CreateReviewDto dto)
    {
        var hasAccess = await _courseAccessService.HasCourseAccessAsync(userId, courseId);
        if (!hasAccess)
            throw new UnauthorizedAccessException("Only enrolled students can review this course.");

        var enrollment = await _context.Enrollments
            .AsNoTracking()
            .FirstOrDefaultAsync(e => e.UserId == userId && e.CourseId == courseId);
        var isCompleted = enrollment != null && enrollment.IsCompleted;
        if (!isCompleted)
            throw new UnauthorizedAccessException("კურსის შეფასება შესაძლებელია მხოლოდ მისი დასრულების შემდეგ.");

        var review = new Review
        {
            CourseId = courseId,
            UserId = userId,
            Rating = dto.Rating,
            Comment = dto.Comment.Trim(),
            CreatedAt = DateTime.UtcNow
        };

        _context.Reviews.Add(review);
        await _context.SaveChangesAsync();

        await _context.Entry(review).Reference(r => r.User).LoadAsync();

        var courseInfo = await _context.Courses.AsNoTracking()
            .Where(c => c.Id == courseId)
            .Select(c => new { c.Title, c.InstructorId })
            .FirstOrDefaultAsync();
        if (courseInfo != null && courseInfo.InstructorId != Guid.Empty && courseInfo.InstructorId != userId)
        {
            await _notificationService.NotifyUserAsync(
                courseInfo.InstructorId,
                NotificationType.Review,
                $"ახალი შეფასება ({dto.Rating}★)",
                $"{review.User?.FullName ?? "სტუდენტი"}-მა შეაფასა კურსი «{courseInfo.Title}».",
                courseId: courseId,
                targetPage: "course-detail");
        }

        return new ReviewDto
        {
            Id = review.Id,
            UserId = review.UserId,
            UserName = review.User?.FullName ?? "Student",
            UserAvatar = review.User?.AvatarUrl,
            Rating = review.Rating,
            Comment = review.Comment,
            CreatedAt = review.CreatedAt
        };
    }

    public async Task<List<LessonNoteDto>> GetLessonNotesAsync(Guid lessonId, Guid userId)
    {
        await EnsureLessonNotesAccessAsync(lessonId, userId);

        return await _context.LessonNotes
            .AsNoTracking()
            .Where(n => n.LessonId == lessonId && n.UserId == userId)
            .OrderByDescending(n => n.CreatedAt)
            .Select(n => new LessonNoteDto
            {
                Id = n.Id,
                LessonId = n.LessonId,
                VideoTimestampSeconds = n.VideoTimestampSeconds,
                Content = n.Content,
                CreatedAt = n.CreatedAt
            })
            .ToListAsync();
    }

    public async Task<LessonNoteDto> AddLessonNoteAsync(Guid lessonId, Guid userId, CreateLessonNoteDto dto)
    {
        var content = dto.Content?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(content))
            throw new ArgumentException("Note content cannot be empty.");
        if (content.Length > 2000)
            throw new ArgumentException("Note content cannot exceed 2000 characters.");

        await EnsureLessonNotesAccessAsync(lessonId, userId);

        var note = new LessonNote
        {
            LessonId = lessonId,
            UserId = userId,
            VideoTimestampSeconds = Math.Max(0, dto.VideoTimestampSeconds),
            Content = content,
            CreatedAt = DateTime.UtcNow
        };

        _context.LessonNotes.Add(note);
        await _context.SaveChangesAsync();

        return new LessonNoteDto
        {
            Id = note.Id,
            LessonId = note.LessonId,
            VideoTimestampSeconds = note.VideoTimestampSeconds,
            Content = note.Content,
            CreatedAt = note.CreatedAt
        };
    }

    public async Task<bool> DeleteLessonNoteAsync(Guid lessonId, Guid noteId, Guid userId)
    {
        var note = await _context.LessonNotes
            .FirstOrDefaultAsync(n => n.Id == noteId && n.LessonId == lessonId && n.UserId == userId);

        if (note == null)
            throw new KeyNotFoundException("Lesson note not found.");

        note.IsDeleted = true;
        note.DeletedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        return true;
    }

    private async Task EnsureLessonNotesAccessAsync(Guid lessonId, Guid userId)
    {
        var lesson = await _context.Lessons
            .AsNoTracking()
            .Include(l => l.Section)
                .ThenInclude(s => s!.Course)
                    .ThenInclude(c => c!.Instructor)
            .FirstOrDefaultAsync(l => l.Id == lessonId);

        if (lesson == null)
            throw new KeyNotFoundException("Lesson not found.");

        var lessonCourse = lesson.Section?.Course;
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        var isInstructorOrAdmin = lessonCourse != null && IsInstructorOrAdmin(user, lessonCourse);

        if (lessonCourse == null || (!IsCoursePublished(lessonCourse) && !isInstructorOrAdmin))
            throw new UnauthorizedAccessException("This course is not currently published.");

        if (isInstructorOrAdmin || lesson.IsFreePreview)
            return;

        var hasAccess = await _courseAccessService.HasCourseAccessAsync(userId, lessonCourse.Id);
        if (!hasAccess)
            throw new UnauthorizedAccessException("You must be enrolled in the course to manage lesson notes.");
    }

    public const double RequiredVideoWatchRatio = 0.80;

    internal static int ComputeRequiredWatchSeconds(Lesson? lesson)
    {
        if (lesson == null
            || string.IsNullOrWhiteSpace(lesson.VideoUrl)
            || lesson.DurationMinutes <= 0
            || string.Equals(lesson.LessonType, "Quiz", StringComparison.OrdinalIgnoreCase))
        {
            return 0;
        }

        return (int)Math.Ceiling(lesson.DurationMinutes * 60.0 * RequiredVideoWatchRatio);
    }

    private static bool IsCoursePublished(Course course) =>
        !course.IsDeleted
        && course.IsPublished
        && string.Equals(course.ApprovalStatus, "Approved", StringComparison.OrdinalIgnoreCase);

    private static bool IsInstructorOrAdmin(User? user, Course course) =>
        user != null && (
            user.Role == UserRole.Admin
            || course.InstructorId == user.Id
            || (!string.IsNullOrWhiteSpace(user.Email)
                && course.Instructor != null
                && string.Equals(course.Instructor.Email, user.Email, StringComparison.OrdinalIgnoreCase)));
}

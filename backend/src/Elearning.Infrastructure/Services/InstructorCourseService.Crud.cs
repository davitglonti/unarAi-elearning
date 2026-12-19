using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public partial class InstructorCourseService
{
    public async Task<InstructorCourseItemDto> CreateFullCourseAsync(
        Guid userId,
        string? userEmail,
        bool isAdmin,
        CreateFullCourseDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
            throw new ArgumentException("Course title is required.");

        var instructor = await ResolveInstructorAsync(userId, userEmail);

        // Verify or fallback category
        Category? category = null;
        if (dto.CategoryId != Guid.Empty)
        {
            category = await _context.Categories.FindAsync(dto.CategoryId);
        }
        if (category == null)
        {
            category = await _context.Categories.FirstOrDefaultAsync();
            if (category == null)
            {
                category = new Category { Name = "General Development", Slug = "development" };
                _context.Categories.Add(category);
                await _context.SaveChangesAsync();
            }
        }

        var isUserAdmin = instructor.Role == UserRole.Admin || isAdmin;
        var approvalStatus = isUserAdmin ? "Approved" : "PendingApproval";
        var isPublished = isUserAdmin ? dto.IsPublished : false;

        var course = new Course
        {
            Title = dto.Title.Trim(),
            Description = dto.Description?.Trim() ?? string.Empty,
            ThumbnailUrl = string.IsNullOrWhiteSpace(dto.ThumbnailUrl) ? "/assets/explore_row_1.png" : dto.ThumbnailUrl.Trim(),
            Price = dto.Price >= 0 ? dto.Price : 49m,
            Level = dto.Level,
            CategoryId = category.Id,
            InstructorId = instructor.Id,
            ApprovalStatus = approvalStatus,
            IsPublished = isPublished,
            IsOpenAccess = dto.IsOpenAccess,
            CreatedAt = DateTime.UtcNow
        };

        AddInitialCurriculum(course, dto.Sections);

        _context.Courses.Add(course);
        await _context.SaveChangesAsync();

        if (course.IsPublished)
        {
            await _notificationService.NotifyAllUsersAsync(
                NotificationType.CourseAdded,
                "ახალი კურსი დაემატა",
                $"პლატფორმაზე დაემატა ახალი კურსი: «{course.Title}».",
                courseId: course.Id,
                targetPage: "course-detail");
        }
        else if (course.ApprovalStatus == "PendingApproval")
        {
            await _notificationService.NotifyAdminsAsync(
                NotificationType.Moderation,
                "ახალი კურსი მოდერაციაზე",
                $"ინსტრუქტორმა ({instructor.FullName}) წარადგინა კურსი «{course.Title}» დასამტკიცებლად.",
                courseId: course.Id,
                targetPage: "admin");
        }

        return new InstructorCourseItemDto
        {
            Id = course.Id,
            Title = course.Title,
            Description = course.Description,
            ThumbnailUrl = course.ThumbnailUrl,
            Price = course.Price,
            Level = course.Level.ToString(),
            CategoryName = category.Name,
            CategoryId = category.Id,
            IsPublished = course.IsPublished,
            IsOpenAccess = course.IsOpenAccess,
            ApprovalStatus = course.ApprovalStatus,
            RejectionReason = course.RejectionReason,
            SectionsCount = course.Sections.Count,
            LessonsCount = course.Sections.Sum(s => s.Lessons.Count),
            StudentsCount = 0,
            Revenue = 0,
            Rating = 5.0,
            CreatedAt = course.CreatedAt
        };
    }

    public async Task<(bool IsPublished, string Message)> TogglePublishAsync(Guid courseId, Guid userId, bool isAdmin)
    {
        var course = await _context.Courses.FindAsync(courseId);
        if (course == null)
            throw new KeyNotFoundException("Course not found.");

        if (course.InstructorId != userId)
            throw new UnauthorizedAccessException("You are not authorized to modify this course.");

        // Enforce moderation approval guard: instructors cannot publish unapproved or rejected courses
        if (!course.IsPublished && !isAdmin && course.ApprovalStatus != "Approved")
        {
            throw new InvalidOperationException($"Course cannot be published until approved by an administrator. Current status: '{course.ApprovalStatus}'.");
        }

        course.IsPublished = !course.IsPublished;
        await _context.SaveChangesAsync();

        if (course.IsPublished)
        {
            await _notificationService.NotifyAllUsersAsync(
                NotificationType.CourseUpdated,
                "კურსი გამოქვეყნდა",
                $"კურსი «{course.Title}» ახლა ხელმისაწვდომია სასწავლო კატალოგში.",
                courseId: course.Id,
                targetPage: "course-detail");
        }

        var stateText = course.IsPublished ? "Published" : "Draft";
        return (course.IsPublished, $"Course is now {stateText}.");
    }

    public async Task RequestCourseDeletionAsync(Guid courseId, Guid userId, string? userEmail, string? reason)
    {
        var instructor = await ResolveInstructorAsync(userId, userEmail);
        var course = await _context.Courses.FirstOrDefaultAsync(c => c.Id == courseId);
        if (course == null)
            throw new KeyNotFoundException("Course not found.");

        if (course.InstructorId != instructor.Id)
            throw new UnauthorizedAccessException("You are not authorized to request deletion for this course.");

        course.DeletionRequested = true;
        course.DeletionReason = string.IsNullOrWhiteSpace(reason) ? "ინსტრუქტორმა მოითხოვა კურსის წაშლა." : reason.Trim();
        course.DeletionRequestedAt = DateTime.UtcNow;
        course.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
    }

    public async Task DeleteCourseAsync(Guid courseId, Guid userId, bool isAdmin)
    {
        if (!isAdmin)
            throw new UnauthorizedAccessException("Only administrators can delete courses. Instructors must submit a deletion request to Admin.");

        var course = await _context.Courses.FirstOrDefaultAsync(c => c.Id == courseId);
        if (course == null)
            throw new KeyNotFoundException("Course not found.");

        // Soft delete to protect relational consistency with existing orders and progress
        course.IsDeleted = true;
        course.DeletedAt = DateTime.UtcNow;
        course.DeletionRequested = false;
        await _context.SaveChangesAsync();
    }

    public async Task<InstructorCourseEditDto> GetFullCourseForEditAsync(
        Guid courseId,
        Guid userId,
        string? userEmail,
        bool isAdmin)
    {
        var instructor = await ResolveInstructorAsync(userId, userEmail);

        var course = await _context.Courses
            .Include(c => c.Category)
            .Include(c => c.Sections.OrderBy(s => s.OrderIndex))
                .ThenInclude(s => s.Lessons.OrderBy(l => l.OrderIndex))
                    .ThenInclude(l => l.Quiz!)
                        .ThenInclude(q => q.Questions.OrderBy(qu => qu.OrderIndex))
                            .ThenInclude(qu => qu.Options)
            .FirstOrDefaultAsync(c => c.Id == courseId);

        if (course == null)
            throw new KeyNotFoundException("Course not found.");

        if (course.InstructorId != instructor.Id)
            throw new UnauthorizedAccessException("You are not authorized to edit this course.");

        return new InstructorCourseEditDto
        {
            Id = course.Id,
            Title = course.Title,
            Description = course.Description,
            ThumbnailUrl = course.ThumbnailUrl,
            Price = course.Price,
            Level = course.Level.ToString(),
            CategoryId = course.CategoryId,
            CategoryName = course.Category?.Name ?? "General",
            IsPublished = course.IsPublished,
            IsOpenAccess = course.IsOpenAccess,
            ApprovalStatus = course.ApprovalStatus,
            RejectionReason = course.RejectionReason,
            Sections = MapSectionsForEdit(course.Sections)
        };
    }

    public async Task<InstructorCourseItemDto> UpdateFullCourseAsync(
        Guid courseId,
        Guid userId,
        string? userEmail,
        bool isAdmin,
        UpdateFullCourseDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
            throw new ArgumentException("Course title is required.");

        var instructor = await ResolveInstructorAsync(userId, userEmail);

        var course = await _context.Courses
            .Include(c => c.Category)
            .Include(c => c.Enrollments)
            .FirstOrDefaultAsync(c => c.Id == courseId);

        if (course == null)
            throw new KeyNotFoundException("Course not found.");

        var isUserAdmin = instructor.Role == UserRole.Admin || isAdmin;
        if (course.InstructorId != instructor.Id)
            throw new UnauthorizedAccessException("You are not authorized to update this course.");

        // Update Category
        if (dto.CategoryId != Guid.Empty && dto.CategoryId != course.CategoryId)
        {
            var cat = await _context.Categories.FindAsync(dto.CategoryId);
            if (cat != null) course.CategoryId = cat.Id;
        }

        // Update Course Metadata
        course.Title = dto.Title.Trim();
        course.Description = dto.Description?.Trim() ?? string.Empty;
        if (!string.IsNullOrWhiteSpace(dto.ThumbnailUrl))
            course.ThumbnailUrl = dto.ThumbnailUrl.Trim();
        course.Price = dto.Price >= 0 ? dto.Price : 0m;
        course.Level = dto.Level;
        course.IsOpenAccess = dto.IsOpenAccess;

        // Non-admin edits to course content/pricing require admin re-review before staying live
        if (!isUserAdmin)
        {
            course.ApprovalStatus = "PendingApproval";
            course.IsPublished = false;
            course.RejectionReason = null;
            course.ApprovedAt = null;
        }
        else
        {
            course.IsPublished = dto.IsPublished;
        }

        var now = DateTime.UtcNow;
        await SyncCourseCurriculumAsync(course, dto.Sections, now);

        await _context.SaveChangesAsync();

        if (course.IsPublished)
        {
            await _notificationService.NotifyCourseStudentsAsync(
                course.Id,
                NotificationType.CourseUpdated,
                "კურსი განახლდა",
                $"კურსი «{course.Title}» განახლდა (დაემატა ან შეიცვალა მასალები).",
                targetPage: "course-detail",
                deduplicateWindow: TimeSpan.FromMinutes(60));
        }

        var totalLessonsCount = await _context.Lessons.CountAsync(l => l.Section != null && l.Section.CourseId == course.Id);
        var totalSectionsCount = await _context.Sections.CountAsync(s => s.CourseId == course.Id);
        var lessonRatingValues = await _context.LessonRatings
            .AsNoTracking()
            .Where(lr => lr.CourseId == course.Id)
            .Select(lr => lr.Rating)
            .ToListAsync();

        return new InstructorCourseItemDto
        {
            Id = course.Id,
            Title = course.Title,
            Description = course.Description,
            ThumbnailUrl = course.ThumbnailUrl,
            Price = course.Price,
            Level = course.Level.ToString(),
            CategoryName = course.Category?.Name ?? "General",
            CategoryId = course.CategoryId,
            InstructorId = course.InstructorId,
            InstructorName = instructor.FullName,
            InstructorEmail = instructor.Email,
            IsPublished = course.IsPublished,
            ApprovalStatus = course.ApprovalStatus,
            RejectionReason = course.RejectionReason,
            SectionsCount = totalSectionsCount,
            LessonsCount = totalLessonsCount,
            StudentsCount = course.Enrollments.Count,
            Revenue = course.Enrollments.Count * course.Price,
            Rating = 5.0,
            LessonAverageRating = lessonRatingValues.Count > 0 ? Math.Round(lessonRatingValues.Average(r => (double)r), 1) : 0.0,
            LessonRatingsCount = lessonRatingValues.Count,
            CreatedAt = course.CreatedAt
        };
    }
}

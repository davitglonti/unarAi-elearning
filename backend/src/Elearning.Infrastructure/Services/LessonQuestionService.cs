using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public class LessonQuestionService : ILessonQuestionService
{
    private readonly ElearningDbContext _context;
    private readonly ICourseAccessService _courseAccessService;

    public LessonQuestionService(ElearningDbContext context, ICourseAccessService courseAccessService)
    {
        _context = context;
        _courseAccessService = courseAccessService;
    }

    public async Task<List<LessonQuestionDto>> GetLessonQuestionsAsync(
        Guid lessonId,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        await EnsureLessonAccessAsync(lessonId, userId, cancellationToken);

        var items = await _context.LessonQuestions
            .AsNoTracking()
            .Include(q => q.User)
            .Where(q => q.LessonId == lessonId && !q.IsDeleted)
            .OrderByDescending(q => q.CreatedAt)
            .ToListAsync(cancellationToken);

        var authorIds = items.Select(q => q.UserId).Distinct().ToList();
        var activeB2BAuthorIds = authorIds.Count > 0
            ? (await _context.OrganizationMembers
                .AsNoTracking()
                .Include(m => m.Organization)
                .Where(m => m.UserId.HasValue
                    && authorIds.Contains(m.UserId.Value)
                    && m.Status == OrganizationMemberStatus.Active
                    && m.Organization != null
                    && m.Organization.IsActive)
                .Select(m => m.UserId!.Value)
                .Distinct()
                .ToListAsync(cancellationToken)).ToHashSet()
            : new HashSet<Guid>();

        var repliesByParent = items
            .Where(q => q.ParentQuestionId.HasValue)
            .GroupBy(q => q.ParentQuestionId!.Value)
            .ToDictionary(
                g => g.Key,
                g => g.OrderBy(r => r.CreatedAt)
                    .Select(r => new LessonQuestionReplyDto
                    {
                        Id = r.Id,
                        AuthorId = r.UserId,
                        AuthorName = r.User?.FullName ?? "მომხმარებელი",
                        AuthorAvatarUrl = r.User?.AvatarUrl,
                        AuthorRole = r.User?.Role.ToString() ?? "Student",
                        AuthorIsPro = IsUserPro(r.User),
                        AuthorIsB2B = activeB2BAuthorIds.Contains(r.UserId),
                        Content = r.Content,
                        IsEdited = r.IsEdited,
                        IsMine = r.UserId == userId,
                        CreatedAt = r.CreatedAt
                    })
                    .ToList());

        return items
            .Where(q => !q.ParentQuestionId.HasValue)
            .Select(q => new LessonQuestionDto
            {
                Id = q.Id,
                LessonId = q.LessonId,
                AuthorId = q.UserId,
                AuthorName = q.User?.FullName ?? "მომხმარებელი",
                AuthorAvatarUrl = q.User?.AvatarUrl,
                AuthorRole = q.User?.Role.ToString() ?? "Student",
                AuthorIsPro = IsUserPro(q.User),
                AuthorIsB2B = activeB2BAuthorIds.Contains(q.UserId),
                VideoTimestampSeconds = q.VideoTimestampSeconds,
                Content = q.Content,
                IsEdited = q.IsEdited,
                IsMine = q.UserId == userId,
                CreatedAt = q.CreatedAt,
                Replies = repliesByParent.GetValueOrDefault(q.Id) ?? new List<LessonQuestionReplyDto>()
            })
            .ToList();
    }

    public async Task<LessonQuestionDto> AddLessonQuestionAsync(
        Guid lessonId,
        Guid userId,
        CreateLessonQuestionDto dto,
        CancellationToken cancellationToken = default)
    {
        var content = dto.Content?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(content))
            throw new ArgumentException("კითხვის ტექსტი არ შეიძლება იყოს ცარიელი.");
        if (content.Length > 2000)
            throw new ArgumentException("კითხვის ტექსტი არ უნდა აღემატებოდეს 2000 სიმბოლოს.");

        await EnsureLessonAccessAsync(lessonId, userId, cancellationToken);

        var question = new LessonQuestion
        {
            LessonId = lessonId,
            UserId = userId,
            VideoTimestampSeconds = dto.VideoTimestampSeconds.HasValue ? Math.Max(0, dto.VideoTimestampSeconds.Value) : null,
            Content = content,
            IsEdited = false,
            CreatedAt = DateTime.UtcNow
        };

        _context.LessonQuestions.Add(question);
        await _context.SaveChangesAsync(cancellationToken);

        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        var hasB2B = await _context.OrganizationMembers
            .AsNoTracking()
            .Include(m => m.Organization)
            .AnyAsync(m => m.UserId == userId
                && m.Status == OrganizationMemberStatus.Active
                && m.Organization != null
                && m.Organization.IsActive, cancellationToken);

        return new LessonQuestionDto
        {
            Id = question.Id,
            LessonId = question.LessonId,
            AuthorId = userId,
            AuthorName = user?.FullName ?? "მომხმარებელი",
            AuthorAvatarUrl = user?.AvatarUrl,
            AuthorRole = user?.Role.ToString() ?? "Student",
            AuthorIsPro = IsUserPro(user),
            AuthorIsB2B = hasB2B,
            VideoTimestampSeconds = question.VideoTimestampSeconds,
            Content = question.Content,
            IsEdited = false,
            IsMine = true,
            CreatedAt = question.CreatedAt,
            Replies = new List<LessonQuestionReplyDto>()
        };
    }

    public async Task<LessonQuestionDto> UpdateLessonQuestionAsync(
        Guid lessonId,
        Guid questionId,
        Guid userId,
        UpdateLessonQuestionDto dto,
        CancellationToken cancellationToken = default)
    {
        var content = dto.Content?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(content))
            throw new ArgumentException("კითხვის ტექსტი არ შეიძლება იყოს ცარიელი.");
        if (content.Length > 2000)
            throw new ArgumentException("კითხვის ტექსტი არ უნდა აღემატებოდეს 2000 სიმბოლოს.");

        var question = await _context.LessonQuestions
            .Include(q => q.User)
            .FirstOrDefaultAsync(q => q.Id == questionId && q.LessonId == lessonId && !q.IsDeleted, cancellationToken);

        if (question == null)
            throw new KeyNotFoundException("კითხვა ვერ მოიძებნა.");

        if (question.UserId != userId)
            throw new UnauthorizedAccessException("თქვენ შეგიძლიათ მხოლოდ საკუთარი კომენტარის რედაქტირება.");

        question.Content = content;
        question.IsEdited = true;
        question.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);

        var hasB2B = await _context.OrganizationMembers
            .AsNoTracking()
            .Include(m => m.Organization)
            .AnyAsync(m => m.UserId == userId
                && m.Status == OrganizationMemberStatus.Active
                && m.Organization != null
                && m.Organization.IsActive, cancellationToken);

        return new LessonQuestionDto
        {
            Id = question.Id,
            LessonId = question.LessonId,
            AuthorId = question.UserId,
            AuthorName = question.User?.FullName ?? "მომხმარებელი",
            AuthorAvatarUrl = question.User?.AvatarUrl,
            AuthorRole = question.User?.Role.ToString() ?? "Student",
            AuthorIsPro = IsUserPro(question.User),
            AuthorIsB2B = hasB2B,
            VideoTimestampSeconds = question.VideoTimestampSeconds,
            Content = question.Content,
            IsEdited = question.IsEdited,
            IsMine = true,
            CreatedAt = question.CreatedAt
        };
    }

    public async Task<bool> DeleteLessonQuestionAsync(
        Guid lessonId,
        Guid questionId,
        Guid userId,
        bool isAdmin = false,
        CancellationToken cancellationToken = default)
    {
        var question = await _context.LessonQuestions
            .FirstOrDefaultAsync(q => q.Id == questionId && q.LessonId == lessonId && !q.IsDeleted, cancellationToken);

        if (question == null)
            throw new KeyNotFoundException("კითხვა ვერ მოიძებნა.");

        if (question.UserId != userId && !isAdmin)
            throw new UnauthorizedAccessException("თქვენ შეგიძლიათ მხოლოდ საკუთარი კომენტარის წაშლა.");

        question.IsDeleted = true;
        question.DeletedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);

        return true;
    }

    private static bool IsUserPro(User? user)
    {
        if (user == null || !user.IsSubscribed) return false;
        return !user.SubscriptionExpiresAt.HasValue || user.SubscriptionExpiresAt.Value > DateTime.UtcNow;
    }

    private async Task EnsureLessonAccessAsync(Guid lessonId, Guid userId, CancellationToken cancellationToken)
    {
        var lesson = await _context.Lessons
            .AsNoTracking()
            .Include(l => l.Section)
                .ThenInclude(s => s!.Course)
            .FirstOrDefaultAsync(l => l.Id == lessonId, cancellationToken);

        if (lesson?.Section?.Course == null)
            throw new KeyNotFoundException("გაკვეთილი ვერ მოიძებნა.");

        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user?.Role == UserRole.Admin || lesson.Section.Course.InstructorId == userId)
            return;

        if (!lesson.Section.Course.IsPublished ||
            !string.Equals(lesson.Section.Course.ApprovalStatus, "Approved", StringComparison.OrdinalIgnoreCase))
        {
            throw new UnauthorizedAccessException("ეს კურსი ამჟამად გამოუქვეყნებელია.");
        }

        if (lesson.IsFreePreview) return;

        var hasAccess = await _courseAccessService.HasCourseAccessAsync(userId, lesson.Section.CourseId);
        if (!hasAccess)
            throw new UnauthorizedAccessException("ამ გაკვეთილზე კითხვის დასასმელად საჭიროა კურსზე წვდომა.");
    }
}

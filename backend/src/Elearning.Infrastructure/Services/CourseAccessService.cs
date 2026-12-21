using Elearning.Application.Interfaces;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Evaluates whether a user has access to a course via role ownership, personal subscription,
/// individual enrollment, or an active B2B organization seat license.
/// </summary>
public class CourseAccessService : ICourseAccessService
{
    private readonly ElearningDbContext _context;

    public CourseAccessService(ElearningDbContext context)
    {
        _context = context;
    }

    public async Task<bool> HasCourseAccessAsync(Guid userId, Guid courseId)
    {
        if (userId == Guid.Empty || courseId == Guid.Empty)
        {
            return false;
        }

        // 1. Load user & course (respecting global soft-delete filters)
        var user = await _context.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId);

        var course = await _context.Courses
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == courseId);

        if (user == null || course == null)
        {
            return false;
        }

        // 2. Admin or course author instructor
        if (user.Role == UserRole.Admin || course.InstructorId == user.Id)
        {
            return true;
        }

        if (!string.IsNullOrWhiteSpace(user.Email) && course.InstructorId != Guid.Empty)
        {
            var instructorEmail = await _context.Users
                .AsNoTracking()
                .Where(u => u.Id == course.InstructorId)
                .Select(u => u.Email)
                .FirstOrDefaultAsync();

            if (!string.IsNullOrWhiteSpace(instructorEmail)
                && string.Equals(instructorEmail, user.Email, StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }
        }

        // Non-admin / non-author users cannot access unpublished or unapproved draft courses
        if (!course.IsPublished || !string.Equals(course.ApprovalStatus, "Approved", StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        // 3. Personal active Pro subscription
        var now = DateTime.UtcNow;
        if (user.IsSubscribed && (user.SubscriptionExpiresAt == null || user.SubscriptionExpiresAt > now))
        {
            return true;
        }

        // 4. Individual course enrollment
        var hasEnrollment = await _context.Enrollments
            .AsNoTracking()
            .AnyAsync(e => e.UserId == userId && e.CourseId == courseId);

        if (hasEnrollment)
        {
            return true;
        }

        // 5. Active B2B organization seat license
        return await _context.OrganizationMembers
            .AsNoTracking()
            .AnyAsync(m =>
                m.UserId == userId
                && m.ConsumesSeat
                && m.Status == OrganizationMemberStatus.Active
                && !m.IsDeleted
                && m.Organization != null
                && m.Organization.IsActive
                && !m.Organization.IsDeleted
                && m.Organization.SubscriptionStartAt <= now
                && m.Organization.SubscriptionEndAt > now
                && (m.Organization.AccessType == OrganizationAccessType.AllCourses
                    || (m.Organization.AccessType == OrganizationAccessType.SelectedCourses
                        && m.Organization.OrganizationCourses.Any(oc => oc.CourseId == courseId))
                    || (m.Organization.AccessType == OrganizationAccessType.SelectedCategories
                        && m.Organization.OrganizationCategories.Any(oc => oc.CategoryId == course.CategoryId))));
    }

    public async Task<(bool HasAllCourses, HashSet<Guid> SelectedCourseIds, HashSet<Guid> SelectedCategoryIds)> GetOrganizationCourseAccessAsync(Guid userId)
    {
        if (userId == Guid.Empty)
        {
            return (false, new HashSet<Guid>(), new HashSet<Guid>());
        }

        var now = DateTime.UtcNow;

        var activeMemberships = await _context.OrganizationMembers
            .AsNoTracking()
            .Where(m =>
                m.UserId == userId
                && m.ConsumesSeat
                && m.Status == OrganizationMemberStatus.Active
                && !m.IsDeleted
                && m.Organization != null
                && m.Organization.IsActive
                && !m.Organization.IsDeleted
                && m.Organization.SubscriptionStartAt <= now
                && m.Organization.SubscriptionEndAt > now)
            .Select(m => new
            {
                m.Organization!.AccessType,
                CourseIds = m.Organization.OrganizationCourses.Select(oc => oc.CourseId).ToList(),
                CategoryIds = m.Organization.OrganizationCategories.Select(oc => oc.CategoryId).ToList()
            })
            .ToListAsync();

        if (activeMemberships.Any(x => x.AccessType == OrganizationAccessType.AllCourses))
        {
            return (true, new HashSet<Guid>(), new HashSet<Guid>());
        }

        var selectedCourseIds = activeMemberships
            .Where(x => x.AccessType == OrganizationAccessType.SelectedCourses)
            .SelectMany(x => x.CourseIds)
            .ToHashSet();

        var selectedCategoryIds = activeMemberships
            .Where(x => x.AccessType == OrganizationAccessType.SelectedCategories)
            .SelectMany(x => x.CategoryIds)
            .ToHashSet();

        return (false, selectedCourseIds, selectedCategoryIds);
    }

    public async Task<HashSet<Guid>> GetAccessibleCourseIdsAsync(Guid userId, IReadOnlyCollection<Guid> courseIds)
    {
        var accessible = new HashSet<Guid>();
        if (userId == Guid.Empty || courseIds == null || courseIds.Count == 0)
        {
            return accessible;
        }

        var distinctIds = courseIds.Where(id => id != Guid.Empty).Distinct().ToList();
        if (distinctIds.Count == 0)
        {
            return accessible;
        }

        var user = await _context.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.Id, u.Role, u.Email, u.IsSubscribed, u.SubscriptionExpiresAt })
            .FirstOrDefaultAsync();

        if (user == null)
        {
            return accessible;
        }

        var now = DateTime.UtcNow;
        if (user.Role == UserRole.Admin
            || (user.IsSubscribed && (user.SubscriptionExpiresAt == null || user.SubscriptionExpiresAt > now)))
        {
            return distinctIds.ToHashSet();
        }

        var (hasAllOrgCourses, selectedOrgCourseIds, selectedOrgCategoryIds) = await GetOrganizationCourseAccessAsync(userId);
        if (hasAllOrgCourses)
        {
            return distinctIds.ToHashSet();
        }

        var enrolledIds = await _context.Enrollments
            .AsNoTracking()
            .Where(e => e.UserId == userId && distinctIds.Contains(e.CourseId))
            .Select(e => e.CourseId)
            .ToListAsync();
        foreach (var id in enrolledIds)
        {
            accessible.Add(id);
        }

        var courseMeta = await _context.Courses
            .AsNoTracking()
            .Where(c => distinctIds.Contains(c.Id))
            .Select(c => new
            {
                c.Id,
                c.CategoryId,
                c.InstructorId,
                InstructorEmail = c.Instructor != null ? c.Instructor.Email : null
            })
            .ToListAsync();

        foreach (var c in courseMeta)
        {
            if (accessible.Contains(c.Id))
                continue;

            var isAuthor = c.InstructorId == user.Id
                || (!string.IsNullOrWhiteSpace(user.Email)
                    && !string.IsNullOrWhiteSpace(c.InstructorEmail)
                    && string.Equals(c.InstructorEmail, user.Email, StringComparison.OrdinalIgnoreCase));

            if (isAuthor
                || selectedOrgCourseIds.Contains(c.Id)
                || selectedOrgCategoryIds.Contains(c.CategoryId))
            {
                accessible.Add(c.Id);
            }
        }

        return accessible;
    }

    public static async Task<DateTime?> GetActiveOrganizationAiExpiryAsync(
        ElearningDbContext context,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
            return null;

        var now = DateTime.UtcNow;
        return await context.OrganizationMembers
            .AsNoTracking()
            .Where(m =>
                m.UserId == userId
                && (m.ConsumesSeat || m.OrgRole == OrganizationRole.OrgAdmin)
                && m.Status == OrganizationMemberStatus.Active
                && !m.IsDeleted
                && m.Organization != null
                && m.Organization.IsActive
                && !m.Organization.IsDeleted
                && m.Organization.IncludesAiAccess
                && m.Organization.SubscriptionStartAt <= now
                && m.Organization.SubscriptionEndAt > now)
            .OrderByDescending(m => m.Organization!.SubscriptionEndAt)
            .Select(m => (DateTime?)m.Organization!.SubscriptionEndAt)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public static async Task<bool> HasActiveOrganizationAiAccessAsync(
        ElearningDbContext context,
        Guid userId,
        CancellationToken cancellationToken = default)
        => (await GetActiveOrganizationAiExpiryAsync(context, userId, cancellationToken)).HasValue;
}

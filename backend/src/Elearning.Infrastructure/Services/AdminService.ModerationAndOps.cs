using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Orders, certificates, reviews moderation, and broadcast operations for <see cref="AdminService"/>.
/// </summary>
public partial class AdminService
{

    public async Task<List<AdminOrderListItemDto>> GetOrdersAsync()
    {
        var orders = await _context.Orders
            .AsNoTracking()
            .Include(o => o.User)
            .Include(o => o.Course)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync();

        if (orders.Count == 0)
        {
            return new List<AdminOrderListItemDto>();
        }

        var missingCourseIds = orders
            .Where(o => o.Course == null && o.CourseId.HasValue && o.CourseId.Value != Guid.Empty)
            .Select(o => o.CourseId!.Value)
            .Distinct()
            .ToList();

        var fallbackCourseTitles = missingCourseIds.Count > 0
            ? await _context.Courses
                .IgnoreQueryFilters()
                .AsNoTracking()
                .Where(c => missingCourseIds.Contains(c.Id))
                .ToDictionaryAsync(c => c.Id, c => c.Title)
            : new Dictionary<Guid, string>();

        var eligibilities = await _refundService.EvaluateOrdersEligibilityBatchAsync(orders);

        return orders.Select(o =>
        {
            var el = eligibilities.GetValueOrDefault(o.Id) ?? new RefundEligibilityDto();
            var itemTitle = o.Course != null
                ? o.Course.Title
                : (o.CourseId.HasValue && fallbackCourseTitles.TryGetValue(o.CourseId.Value, out var title)
                    ? title
                    : (o.OrderType ?? "Subscription"));

            return new AdminOrderListItemDto
            {
                Id = o.Id,
                CourseId = o.CourseId,
                UserFullName = o.User != null ? o.User.FullName : "Unknown",
                UserEmail = o.User != null ? o.User.Email : "Unknown",
                ItemTitle = itemTitle,
                OrderType = o.OrderType ?? "Purchase",
                Amount = o.Amount,
                Currency = o.Currency,
                PaymentStatus = o.PaymentStatus.ToString(),
                TransactionId = o.TransactionId,
                CreatedAt = o.CreatedAt,
                WatchedSeconds = el.WatchedSeconds,
                ConsumptionPercent = el.ConsumptionPercent,
                HasCertificate = el.HasCertificate,
                HasPassedQuiz = el.HasPassedQuiz,
                HasDownloadedResources = el.HasDownloadedResources,
                RefundPolicyAccepted = o.RefundPolicyAccepted,
                RefundPolicyAcceptedAt = o.RefundPolicyAcceptedAt,
                RefundStatus = o.RefundStatus.ToString(),
                RefundReason = o.RefundReason,
                RefundRequestedAt = o.RefundRequestedAt,
                RefundAdminNote = o.RefundAdminNote,
                IsRefundEligible = el.IsEligible,
                RefundBlockReasonCode = el.BlockReasonCode,
                RefundBlockReason = el.BlockReason,
                IsBufferCleared = el.IsBufferCleared,
                BufferDaysRemaining = el.DaysRemaining
            };
        }).ToList();
    }

    public async Task<List<AdminCertificateItemDto>> GetCertificatesAsync(string? search = null)
    {
        var query = _context.Certificates
            .AsNoTracking()
            .Include(c => c.User)
            .Include(c => c.Course).ThenInclude(c => c!.Instructor)
            .OrderByDescending(c => c.IssuedAt)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(c =>
                c.CertificateNumber.ToLower().Contains(term) ||
                c.VerificationHash.ToLower().Contains(term) ||
                (c.User != null && (c.User.FullName.ToLower().Contains(term) || c.User.Email.ToLower().Contains(term))) ||
                (c.Course != null && c.Course.Title.ToLower().Contains(term)));
        }

        return await query
            .Take(200)
            .Select(c => new AdminCertificateItemDto
            {
                Id = c.Id,
                CertificateNumber = c.CertificateNumber,
                VerificationHash = c.VerificationHash,
                UserId = c.UserId,
                StudentName = c.User != null ? c.User.FullName : "Unknown",
                StudentEmail = c.User != null ? c.User.Email : string.Empty,
                CourseId = c.CourseId,
                CourseTitle = c.Course != null ? c.Course.Title : "Course",
                InstructorName = c.Course != null && c.Course.Instructor != null ? c.Course.Instructor.FullName : "UnarAi",
                IssuedAt = c.IssuedAt
            })
            .ToListAsync();
    }

    public async Task<bool> RevokeCertificateAsync(Guid certificateId)
    {
        var cert = await _context.Certificates.FirstOrDefaultAsync(c => c.Id == certificateId)
            ?? throw new KeyNotFoundException("Certificate not found.");

        cert.IsDeleted = true;
        cert.DeletedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<List<AdminReviewItemDto>> GetReviewsAsync(string? search = null)
    {
        var query = _context.Reviews
            .AsNoTracking()
            .Include(r => r.User)
            .Include(r => r.Course)
            .OrderByDescending(r => r.CreatedAt)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(r =>
                r.Comment.ToLower().Contains(term) ||
                (r.User != null && (r.User.FullName.ToLower().Contains(term) || r.User.Email.ToLower().Contains(term))) ||
                (r.Course != null && r.Course.Title.ToLower().Contains(term)));
        }

        return await query
            .Take(200)
            .Select(r => new AdminReviewItemDto
            {
                Id = r.Id,
                CourseId = r.CourseId,
                CourseTitle = r.Course != null ? r.Course.Title : "Course",
                UserId = r.UserId,
                UserName = r.User != null ? r.User.FullName : "Unknown",
                UserEmail = r.User != null ? r.User.Email : string.Empty,
                Rating = r.Rating,
                Comment = r.Comment,
                CreatedAt = r.CreatedAt
            })
            .ToListAsync();
    }

    public async Task<bool> DeleteReviewAsync(Guid reviewId)
    {
        var review = await _context.Reviews.FirstOrDefaultAsync(r => r.Id == reviewId)
            ?? throw new KeyNotFoundException("Review not found.");

        review.IsDeleted = true;
        review.DeletedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<AdminBroadcastResultDto> SendBroadcastAsync(AdminBroadcastRequestDto dto)
    {
        var title = (dto.Title ?? string.Empty).Trim();
        var message = (dto.Message ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(title))
            throw new ArgumentException("შეტყობინების სათაური სავალდებულოა.");
        if (string.IsNullOrWhiteSpace(message))
            throw new ArgumentException("შეტყობინების ტექსტი სავალდებულოა.");

        var audience = (dto.Audience ?? "All").Trim();
        var channel = (dto.Channel ?? "Both").Trim();
        var sendInApp = string.Equals(channel, "InApp", StringComparison.OrdinalIgnoreCase)
            || string.Equals(channel, "Both", StringComparison.OrdinalIgnoreCase);
        var sendEmail = string.Equals(channel, "Email", StringComparison.OrdinalIgnoreCase)
            || string.Equals(channel, "Both", StringComparison.OrdinalIgnoreCase);
        var sendPush = dto.SendPush
            || string.Equals(channel, "Push", StringComparison.OrdinalIgnoreCase);

        if (!sendInApp && !sendEmail && !sendPush)
            throw new ArgumentException("გთხოვთ აირჩიოთ გაგზავნის არხი (პლატფორმა, ელ-ფოსტა, ტელეფონის Push ან კომბინაცია).");

        var now = DateTime.UtcNow;
        var usersQuery = _context.Users.AsNoTracking().Where(u => !u.IsDeleted && !u.IsSuspended && u.IsEmailVerified);

        if (string.Equals(audience, "Students", StringComparison.OrdinalIgnoreCase))
        {
            usersQuery = usersQuery.Where(u => u.Role == UserRole.Student);
        }
        else if (string.Equals(audience, "Instructors", StringComparison.OrdinalIgnoreCase))
        {
            usersQuery = usersQuery.Where(u => u.Role == UserRole.Instructor);
        }
        else if (string.Equals(audience, "Pro", StringComparison.OrdinalIgnoreCase))
        {
            usersQuery = usersQuery.Where(u => u.IsSubscribed && (u.SubscriptionExpiresAt == null || u.SubscriptionExpiresAt > now));
        }
        else if (string.Equals(audience, "B2B", StringComparison.OrdinalIgnoreCase))
        {
            var b2bUserIds = _context.OrganizationMembers
                .AsNoTracking()
                .Where(m => !m.IsDeleted
                    && m.UserId.HasValue
                    && m.Status == OrganizationMemberStatus.Active
                    && m.Organization != null
                    && !m.Organization.IsDeleted
                    && m.Organization.IsActive
                    && m.Organization.SubscriptionEndAt > now)
                .Select(m => m.UserId!.Value);
            usersQuery = usersQuery.Where(u => b2bUserIds.Contains(u.Id));
        }

        var recipients = await usersQuery
            .Select(u => new { u.Id, u.Email, u.FullName, u.ExpoPushToken })
            .ToListAsync();

        var safeTitle = title.Length > 200 ? title[..200] : title;
        var safeMessage = message.Length > 1000 ? message[..1000] : message;
        var safeTarget = string.IsNullOrWhiteSpace(dto.TargetPage)
            ? null
            : (dto.TargetPage.Trim().Length > 64 ? dto.TargetPage.Trim()[..64] : dto.TargetPage.Trim());

        var notificationsSent = 0;
        if (sendInApp && recipients.Count > 0)
        {
            var batch = recipients.Select(r => new Notification
            {
                UserId = r.Id,
                Type = NotificationType.Announcement,
                Title = safeTitle,
                Message = safeMessage,
                TargetPage = safeTarget,
                IsRead = false,
                CreatedAt = now
            }).ToList();

            await _context.Notifications.AddRangeAsync(batch);
            await _context.SaveChangesAsync();
            notificationsSent = batch.Count;
        }

        var pushSent = 0;
        if (sendPush && recipients.Count > 0)
        {
            var pushUserIds = recipients
                .Where(r => !string.IsNullOrWhiteSpace(r.ExpoPushToken) &&
                            (r.ExpoPushToken!.StartsWith("ExponentPushToken[", StringComparison.Ordinal) ||
                             r.ExpoPushToken!.StartsWith("ExpoPushToken[", StringComparison.Ordinal)))
                .Select(r => r.Id)
                .Distinct()
                .ToList();

            if (pushUserIds.Count > 0)
            {
                await _notificationService.SendPushToUsersAsync(
                    pushUserIds,
                    safeTitle,
                    safeMessage,
                    null,
                    safeTarget);
                pushSent = pushUserIds.Count;
            }
        }

        var emailsSent = 0;
        var emailFailures = 0;
        if (sendEmail && _emailService != null && recipients.Count > 0)
        {
            foreach (var r in recipients)
            {
                if (string.IsNullOrWhiteSpace(r.Email)) continue;
                try
                {
                    await _emailService.SendBroadcastEmailAsync(r.Email, r.FullName, title, message);
                    emailsSent++;
                }
                catch
                {
                    emailFailures++;
                }
            }
        }
        else if (sendEmail && _emailService == null)
        {
            emailFailures = recipients.Count;
        }

        return new AdminBroadcastResultDto
        {
            TargetUsers = recipients.Count,
            NotificationsSent = notificationsSent,
            PushSent = pushSent,
            EmailsSent = emailsSent,
            EmailFailures = emailFailures,
            Audience = audience,
            Channel = channel
        };
    }
}

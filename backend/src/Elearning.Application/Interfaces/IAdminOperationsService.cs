using Elearning.Application.DTOs;

namespace Elearning.Application.Interfaces;

public interface IAdminOperationsService
{
    Task LogActionAsync(
        Guid adminUserId,
        string adminEmail,
        string action,
        string targetType,
        string? targetId = null,
        string? targetLabel = null,
        string? details = null,
        string? ipAddress = null);

    Task<List<AdminAuditLogItemDto>> GetAuditLogsAsync(string? search = null, string? action = null, int limit = 100);

    Task GrantSubscriptionAsync(Guid userId, AdminGrantSubscriptionDto dto, Guid adminId, string adminEmail, string? ipAddress = null);
    Task<List<AdminUserEnrollmentItemDto>> GetUserEnrollmentsAsync(Guid userId);
    Task ManualEnrollAsync(Guid userId, AdminManualEnrollDto dto, Guid adminId, string adminEmail, string? ipAddress = null);
    Task ManualUnenrollAsync(Guid userId, Guid courseId, Guid adminId, string adminEmail, string? ipAddress = null);
    Task VerifyUserEmailAsync(Guid userId, Guid adminId, string adminEmail, string? ipAddress = null);
    Task SendPasswordResetForUserAsync(Guid userId, Guid adminId, string adminEmail, string? ipAddress = null);

    Task<AdminPayoutSummaryDto> GetMonthlyPayoutsAsync(string? periodMonth = null);
    Task<AdminPayoutRowDto> MarkPayoutPaidAsync(MarkInstructorPayoutPaidDto dto, Guid adminId, string adminEmail, string? ipAddress = null);

    Task<AdminAiUsageOverviewDto> GetAiUsageOverviewAsync(int days = 30);

    Task<AdminSystemHealthDto> GetSystemHealthAsync();
    Task SendTestEmailAsync(string toEmail, Guid adminId, string adminEmail, string? ipAddress = null);
}

namespace Elearning.Application.DTOs;

public class AdminGrantSubscriptionDto
{
    /// <summary>
    /// "Pro", "ProAI", "AiAddon", or "Revoke"
    /// </summary>
    public string Plan { get; set; } = "ProAI";
    public int DurationDays { get; set; } = 30;
    public string? Note { get; set; }
}

public class AdminManualEnrollDto
{
    public Guid CourseId { get; set; }
    public string? Note { get; set; }
}

public class AdminUserEnrollmentItemDto
{
    public Guid CourseId { get; set; }
    public string CourseTitle { get; set; } = string.Empty;
    public DateTime EnrolledAt { get; set; }
    public bool IsCompleted { get; set; }
    public double ProgressPercentage { get; set; }
}

public class AdminPayoutRowDto
{
    public Guid InstructorId { get; set; }
    public string InstructorName { get; set; } = string.Empty;
    public string InstructorEmail { get; set; } = string.Empty;
    public string PeriodMonth { get; set; } = string.Empty;
    public double WatchTimeMinutes { get; set; }
    public double SharePercent { get; set; }
    public decimal CalculatedAmountGel { get; set; }
    public decimal RecordedAmountGel { get; set; }
    public string Status { get; set; } = "Pending";
    public string? BankIban { get; set; }
    public string? TransferReference { get; set; }
    public string? AdminNote { get; set; }
    public DateTime? PaidAt { get; set; }
}

public class AdminPayoutSummaryDto
{
    public string PeriodMonth { get; set; } = string.Empty;
    public decimal TotalPoolGel { get; set; }
    public decimal TotalPendingGel { get; set; }
    public decimal TotalPaidGel { get; set; }
    public int InstructorsCount { get; set; }
    public List<AdminPayoutRowDto> Rows { get; set; } = new();
}

public class MarkInstructorPayoutPaidDto
{
    public Guid InstructorId { get; set; }
    public string PeriodMonth { get; set; } = string.Empty;
    public decimal AmountGel { get; set; }
    public string? BankIban { get; set; }
    public string? TransferReference { get; set; }
    public string? AdminNote { get; set; }
}

public class AdminAiUsageActionBreakdownDto
{
    public string ActionType { get; set; } = string.Empty;
    public int RequestsCount { get; set; }
    public long TotalTokens { get; set; }
}

public class AdminAiTopUserDto
{
    public Guid UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public int RequestsToday { get; set; }
    public int RequestsPeriod { get; set; }
    public long TotalTokens { get; set; }
}

public class AdminAiUsageOverviewDto
{
    public int Days { get; set; }
    public int DailyLimit { get; set; }
    public int RequestsToday { get; set; }
    public int RequestsPeriod { get; set; }
    public long PromptTokensPeriod { get; set; }
    public long CompletionTokensPeriod { get; set; }
    public int InterviewsToday { get; set; }
    public int InterviewsPeriod { get; set; }
    public double InterviewMinutesPeriod { get; set; }
    public List<AdminAiUsageActionBreakdownDto> ByActionType { get; set; } = new();
    public List<AdminAiTopUserDto> TopUsers { get; set; } = new();
}

public class AdminAuditLogItemDto
{
    public Guid Id { get; set; }
    public Guid AdminUserId { get; set; }
    public string AdminEmail { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string TargetType { get; set; } = string.Empty;
    public string? TargetId { get; set; }
    public string? TargetLabel { get; set; }
    public string? Details { get; set; }
    public string? IpAddress { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class AdminSystemHealthDto
{
    public string DatabaseProvider { get; set; } = string.Empty;
    public bool DatabaseConnected { get; set; }
    public double DatabaseLatencyMs { get; set; }
    public string DotNetVersion { get; set; } = string.Empty;
    public double ProcessMemoryMb { get; set; }
    public double UptimeHours { get; set; }
    public double DiskFreeGb { get; set; }
    public double DiskTotalGb { get; set; }
    public double UploadsSizeMb { get; set; }
    public bool SmtpConfigured { get; set; }
    public string SmtpHost { get; set; } = string.Empty;
    public int UsersCount { get; set; }
    public int CoursesCount { get; set; }
    public int EnrollmentsCount { get; set; }
    public int OrdersCount { get; set; }
    public int TracksCount { get; set; }
    public int InterviewsCount { get; set; }
    public int AuditLogsCount { get; set; }
    public DateTime CheckedAtUtc { get; set; }
}

public class AdminTestEmailDto
{
    public string ToEmail { get; set; } = string.Empty;
}

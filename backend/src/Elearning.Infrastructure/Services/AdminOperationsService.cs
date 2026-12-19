using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Implements advanced administrator operational controls:
/// manual user grants, instructor monthly payout settlements,
/// AI usage telemetry, audit logging, and live system health diagnostics.
/// </summary>
public class AdminOperationsService : IAdminOperationsService
{
    private static readonly DateTime ProcessStartUtc = Process.GetCurrentProcess().StartTime.ToUniversalTime();

    private readonly ElearningDbContext _context;
    private readonly IWatchTimeService _watchTimeService;
    private readonly ISettingsService _settingsService;
    private readonly INotificationService _notificationService;
    private readonly IAuthService? _authService;
    private readonly IEmailService? _emailService;
    private readonly IConfiguration? _configuration;

    public AdminOperationsService(
        ElearningDbContext context,
        IWatchTimeService watchTimeService,
        ISettingsService settingsService,
        INotificationService? notificationService = null,
        IAuthService? authService = null,
        IEmailService? emailService = null,
        IConfiguration? configuration = null)
    {
        _context = context;
        _watchTimeService = watchTimeService;
        _settingsService = settingsService;
        _notificationService = notificationService ?? new NotificationService(_context);
        _authService = authService;
        _emailService = emailService;
        _configuration = configuration;
    }

    public async Task LogActionAsync(
        Guid adminUserId,
        string adminEmail,
        string action,
        string targetType,
        string? targetId = null,
        string? targetLabel = null,
        string? details = null,
        string? ipAddress = null)
    {
        try
        {
            _context.AdminAuditLogs.Add(new AdminAuditLog
            {
                AdminUserId = adminUserId,
                AdminEmail = string.IsNullOrWhiteSpace(adminEmail) ? "admin" : adminEmail.Trim(),
                Action = action.Trim(),
                TargetType = targetType.Trim(),
                TargetId = targetId?.Trim(),
                TargetLabel = targetLabel?.Trim(),
                Details = details?.Trim(),
                IpAddress = ipAddress?.Trim(),
            });
            await _context.SaveChangesAsync();
        }
        catch
        {
            // Audit log write failure should never crash an already-completed primary operation.
        }
    }

    public async Task<List<AdminAuditLogItemDto>> GetAuditLogsAsync(string? search = null, string? action = null, int limit = 100)
    {
        var safeLimit = Math.Clamp(limit, 10, 500);
        var query = _context.AdminAuditLogs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(action) && !action.Equals("ALL", StringComparison.OrdinalIgnoreCase))
        {
            var act = action.Trim();
            query = query.Where(x => x.Action == act);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x =>
                x.AdminEmail.ToLower().Contains(term) ||
                x.Action.ToLower().Contains(term) ||
                x.TargetType.ToLower().Contains(term) ||
                (x.TargetLabel != null && x.TargetLabel.ToLower().Contains(term)) ||
                (x.Details != null && x.Details.ToLower().Contains(term)));
        }

        return await query
            .OrderByDescending(x => x.CreatedAt)
            .Take(safeLimit)
            .Select(x => new AdminAuditLogItemDto
            {
                Id = x.Id,
                AdminUserId = x.AdminUserId,
                AdminEmail = x.AdminEmail,
                Action = x.Action,
                TargetType = x.TargetType,
                TargetId = x.TargetId,
                TargetLabel = x.TargetLabel,
                Details = x.Details,
                IpAddress = x.IpAddress,
                CreatedAt = x.CreatedAt,
            })
            .ToListAsync();
    }

    public async Task GrantSubscriptionAsync(
        Guid userId,
        AdminGrantSubscriptionDto dto,
        Guid adminId,
        string adminEmail,
        string? ipAddress = null)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new KeyNotFoundException("მომხმარებელი ვერ მოიძებნა.");

        var plan = (dto.Plan ?? "ProAI").Trim();
        var days = Math.Clamp(dto.DurationDays, 1, 3650);
        var now = DateTime.UtcNow;

        string summary;
        if (plan.Equals("Revoke", StringComparison.OrdinalIgnoreCase))
        {
            user.IsSubscribed = false;
            user.SubscriptionPlan = null;
            user.SubscriptionExpiresAt = null;
            user.HasAiSubscription = false;
            user.AiSubscriptionPlan = null;
            user.AiSubscriptionExpiresAt = null;
            summary = "გამოწერა გაუქმდა ადმინისტრატორის მიერ";
        }
        else if (plan.Equals("Pro", StringComparison.OrdinalIgnoreCase))
        {
            var baseExpiry = user.SubscriptionExpiresAt.HasValue && user.SubscriptionExpiresAt.Value > now
                ? user.SubscriptionExpiresAt.Value
                : now;
            user.IsSubscribed = true;
            user.SubscriptionPlan = "Pro";
            user.SubscriptionExpiresAt = baseExpiry.AddDays(days);
            summary = $"გააქტიურდა Pro გამოწერა +{days} დღით ({user.SubscriptionExpiresAt:yyyy-MM-dd})";
        }
        else if (plan.Equals("AiAddon", StringComparison.OrdinalIgnoreCase))
        {
            var baseAiExpiry = user.AiSubscriptionExpiresAt.HasValue && user.AiSubscriptionExpiresAt.Value > now
                ? user.AiSubscriptionExpiresAt.Value
                : now;
            user.HasAiSubscription = true;
            user.AiSubscriptionPlan = "AiAddon";
            user.AiSubscriptionExpiresAt = baseAiExpiry.AddDays(days);
            summary = $"გააქტიურდა AI გამოწერა +{days} დღით ({user.AiSubscriptionExpiresAt:yyyy-MM-dd})";
        }
        else if (plan.Equals("ProAI", StringComparison.OrdinalIgnoreCase))
        {
            var baseExpiry = user.SubscriptionExpiresAt.HasValue && user.SubscriptionExpiresAt.Value > now
                ? user.SubscriptionExpiresAt.Value
                : now;
            var baseAiExpiry = user.AiSubscriptionExpiresAt.HasValue && user.AiSubscriptionExpiresAt.Value > now
                ? user.AiSubscriptionExpiresAt.Value
                : now;
            user.IsSubscribed = true;
            user.SubscriptionPlan = "ProAI";
            user.SubscriptionExpiresAt = baseExpiry.AddDays(days);
            user.HasAiSubscription = true;
            user.AiSubscriptionPlan = "ProAI";
            user.AiSubscriptionExpiresAt = baseAiExpiry.AddDays(days);
            summary = $"გააქტიურდა Pro + AI გამოწერა +{days} დღით ({user.SubscriptionExpiresAt:yyyy-MM-dd})";
        }
        else
        {
            throw new ArgumentException("არასწორი პაკეტის ტიპი. დასაშვებია: Pro, ProAI, AiAddon, Revoke.");
        }

        await _context.SaveChangesAsync();

        await _notificationService.NotifyUserAsync(
            user.Id,
            Domain.Enums.NotificationType.Payment,
            plan.Equals("Revoke", StringComparison.OrdinalIgnoreCase) ? "გამოწერა განახლდა" : "გამოწერა გააქტიურდა!",
            string.IsNullOrWhiteSpace(dto.Note) ? summary : $"{summary} • {dto.Note.Trim()}",
            null,
            "dashboard");

        await LogActionAsync(
            adminId,
            adminEmail,
            plan.Equals("Revoke", StringComparison.OrdinalIgnoreCase) ? "SUBSCRIPTION_REVOKED" : "SUBSCRIPTION_GRANTED",
            "User",
            user.Id.ToString(),
            user.Email,
            string.IsNullOrWhiteSpace(dto.Note) ? summary : $"{summary} | შენიშვნა: {dto.Note.Trim()}",
            ipAddress);
    }

    public async Task<List<AdminUserEnrollmentItemDto>> GetUserEnrollmentsAsync(Guid userId)
    {
        return await _context.Enrollments
            .AsNoTracking()
            .Where(e => e.UserId == userId)
            .Include(e => e.Course)
            .OrderByDescending(e => e.CreatedAt)
            .Select(e => new AdminUserEnrollmentItemDto
            {
                CourseId = e.CourseId,
                CourseTitle = e.Course != null ? e.Course.Title : "კურსი",
                EnrolledAt = e.CreatedAt,
                IsCompleted = e.IsCompleted,
                ProgressPercentage = e.IsCompleted ? 100 : 0,
            })
            .ToListAsync();
    }

    public async Task ManualEnrollAsync(
        Guid userId,
        AdminManualEnrollDto dto,
        Guid adminId,
        string adminEmail,
        string? ipAddress = null)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new KeyNotFoundException("მომხმარებელი ვერ მოიძებნა.");
        var course = await _context.Courses.FirstOrDefaultAsync(c => c.Id == dto.CourseId)
            ?? throw new KeyNotFoundException("კურსი ვერ მოიძებნა.");

        var exists = await _context.Enrollments.AnyAsync(e => e.UserId == userId && e.CourseId == dto.CourseId);
        if (exists)
        {
            throw new InvalidOperationException("მომხმარებელი უკვე ჩარიცხულია ამ კურსზე.");
        }

        _context.Enrollments.Add(new Enrollment
        {
            UserId = userId,
            CourseId = dto.CourseId,
            EnrolledAt = DateTime.UtcNow,
        });
        await _context.SaveChangesAsync();

        await _notificationService.NotifyUserAsync(
            user.Id,
            Domain.Enums.NotificationType.Enrollment,
            "ახალი კურსი გაიხსნა!",
            $"ადმინისტრატორმა გაგიხსნათ წვდომა კურსზე „{course.Title}“.",
            course.Id,
            "dashboard");

        await LogActionAsync(
            adminId,
            adminEmail,
            "MANUAL_ENROLL",
            "Enrollment",
            course.Id.ToString(),
            $"{user.Email} → {course.Title}",
            dto.Note,
            ipAddress);
    }

    public async Task ManualUnenrollAsync(
        Guid userId,
        Guid courseId,
        Guid adminId,
        string adminEmail,
        string? ipAddress = null)
    {
        var enrollment = await _context.Enrollments
            .Include(e => e.User)
            .Include(e => e.Course)
            .FirstOrDefaultAsync(e => e.UserId == userId && e.CourseId == courseId)
            ?? throw new KeyNotFoundException("ჩარიცხვა ვერ მოიძებნა.");

        var userEmail = enrollment.User?.Email ?? userId.ToString();
        var courseTitle = enrollment.Course?.Title ?? courseId.ToString();

        _context.Enrollments.Remove(enrollment);
        await _context.SaveChangesAsync();

        await LogActionAsync(
            adminId,
            adminEmail,
            "MANUAL_UNENROLL",
            "Enrollment",
            courseId.ToString(),
            $"{userEmail} ✕ {courseTitle}",
            "ადმინისტრატორის მიერ წვდომის მოხსნა",
            ipAddress);
    }

    public async Task VerifyUserEmailAsync(Guid userId, Guid adminId, string adminEmail, string? ipAddress = null)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new KeyNotFoundException("მომხმარებელი ვერ მოიძებნა.");

        user.IsEmailVerified = true;
        user.EmailVerificationTokenHash = null;
        user.EmailVerificationTokenExpiresAt = null;
        await _context.SaveChangesAsync();

        await LogActionAsync(
            adminId,
            adminEmail,
            "EMAIL_VERIFIED_MANUALLY",
            "User",
            user.Id.ToString(),
            user.Email,
            "ელ-ფოსტა დადასტურდა ადმინისტრატორის მიერ",
            ipAddress);
    }

    public async Task SendPasswordResetForUserAsync(Guid userId, Guid adminId, string adminEmail, string? ipAddress = null)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new KeyNotFoundException("მომხმარებელი ვერ მოიძებნა.");

        if (_authService == null)
        {
            throw new InvalidOperationException("ავტორიზაციის სერვისი მიუწვდომელია.");
        }

        await _authService.ForgotPasswordAsync(new ForgotPasswordDto { Email = user.Email });

        await LogActionAsync(
            adminId,
            adminEmail,
            "PASSWORD_RESET_SENT",
            "User",
            user.Id.ToString(),
            user.Email,
            "პაროლის აღდგენის ბმული გაიგზავნა ადმინ-პანელიდან",
            ipAddress);
    }

    public async Task<AdminPayoutSummaryDto> GetMonthlyPayoutsAsync(string? periodMonth = null)
    {
        var now = DateTime.UtcNow;
        DateTime monthStart;
        string normalizedPeriod;

        if (!string.IsNullOrWhiteSpace(periodMonth) &&
            DateTime.TryParseExact(periodMonth.Trim() + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out var parsed))
        {
            monthStart = new DateTime(parsed.Year, parsed.Month, 1, 0, 0, 0, DateTimeKind.Utc);
            normalizedPeriod = monthStart.ToString("yyyy-MM", CultureInfo.InvariantCulture);
        }
        else
        {
            monthStart = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);
            normalizedPeriod = monthStart.ToString("yyyy-MM", CultureInfo.InvariantCulture);
        }

        var monthEnd = monthStart.AddMonths(1);
        var analytics = await _watchTimeService.GetAdminWatchTimeAnalyticsAsync(monthStart, monthEnd);

        var existingRecords = await _context.InstructorPayoutRecords
            .AsNoTracking()
            .Where(r => r.PeriodMonth == normalizedPeriod)
            .ToDictionaryAsync(r => r.InstructorId);

        var instructors = await _context.Users
            .AsNoTracking()
            .Where(u => u.Role == Domain.Enums.UserRole.Instructor || u.Role == Domain.Enums.UserRole.Admin)
            .Select(u => new { u.Id, u.FullName, u.Email })
            .ToDictionaryAsync(u => u.Id);

        var rows = new List<AdminPayoutRowDto>();
        var seenIds = new HashSet<Guid>();

        foreach (var share in analytics.InstructorPayoutShares)
        {
            seenIds.Add(share.InstructorId);
            existingRecords.TryGetValue(share.InstructorId, out var rec);
            rows.Add(new AdminPayoutRowDto
            {
                InstructorId = share.InstructorId,
                InstructorName = share.InstructorName,
                InstructorEmail = share.InstructorEmail,
                PeriodMonth = normalizedPeriod,
                WatchTimeMinutes = Math.Round(share.WatchedSeconds / 60.0, 1),
                SharePercent = Math.Round(share.PercentageShare, 2),
                CalculatedAmountGel = Math.Round(share.EstimatedPayoutFromPool, 2),
                RecordedAmountGel = rec != null ? rec.AmountGel : Math.Round(share.EstimatedPayoutFromPool, 2),
                Status = rec?.Status ?? "Pending",
                BankIban = rec?.BankIban,
                TransferReference = rec?.TransferReference,
                AdminNote = rec?.AdminNote,
                PaidAt = rec?.PaidAt,
            });
        }

        // Include instructors that already have a payout record for this period even if 0 watch time
        foreach (var rec in existingRecords.Values.Where(r => !seenIds.Contains(r.InstructorId)))
        {
            instructors.TryGetValue(rec.InstructorId, out var inst);
            rows.Add(new AdminPayoutRowDto
            {
                InstructorId = rec.InstructorId,
                InstructorName = inst?.FullName ?? "ინსტრუქტორი",
                InstructorEmail = inst?.Email ?? string.Empty,
                PeriodMonth = normalizedPeriod,
                WatchTimeMinutes = rec.WatchTimeMinutes,
                SharePercent = rec.SharePercent,
                CalculatedAmountGel = rec.AmountGel,
                RecordedAmountGel = rec.AmountGel,
                Status = rec.Status,
                BankIban = rec.BankIban,
                TransferReference = rec.TransferReference,
                AdminNote = rec.AdminNote,
                PaidAt = rec.PaidAt,
            });
        }

        rows = rows.OrderByDescending(r => r.RecordedAmountGel).ThenBy(r => r.InstructorName).ToList();

        return new AdminPayoutSummaryDto
        {
            PeriodMonth = normalizedPeriod,
            TotalPoolGel = Math.Round(analytics.SubscriptionPoolTotal, 2),
            TotalPaidGel = rows.Where(r => r.Status == "Paid").Sum(r => r.RecordedAmountGel),
            TotalPendingGel = rows.Where(r => r.Status != "Paid").Sum(r => r.RecordedAmountGel),
            InstructorsCount = rows.Count,
            Rows = rows,
        };
    }

    public async Task<AdminPayoutRowDto> MarkPayoutPaidAsync(
        MarkInstructorPayoutPaidDto dto,
        Guid adminId,
        string adminEmail,
        string? ipAddress = null)
    {
        if (string.IsNullOrWhiteSpace(dto.PeriodMonth) || dto.PeriodMonth.Trim().Length != 7)
        {
            throw new ArgumentException("პერიოდი უნდა იყოს YYYY-MM ფორმატში (მაგ: 2026-12).");
        }

        var instructor = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == dto.InstructorId)
            ?? throw new KeyNotFoundException("ინსტრუქტორი ვერ მოიძებნა.");

        var period = dto.PeriodMonth.Trim();
        var record = await _context.InstructorPayoutRecords
            .FirstOrDefaultAsync(r => r.InstructorId == dto.InstructorId && r.PeriodMonth == period);

        var now = DateTime.UtcNow;
        if (record == null)
        {
            record = new InstructorPayoutRecord
            {
                InstructorId = dto.InstructorId,
                PeriodMonth = period,
                AmountGel = Math.Max(0m, Math.Round(dto.AmountGel, 2)),
                Status = "Paid",
                BankIban = dto.BankIban?.Trim(),
                TransferReference = dto.TransferReference?.Trim(),
                AdminNote = dto.AdminNote?.Trim(),
                PaidAt = now,
                PaidByAdminId = adminId,
            };
            _context.InstructorPayoutRecords.Add(record);
        }
        else
        {
            record.AmountGel = Math.Max(0m, Math.Round(dto.AmountGel, 2));
            record.Status = "Paid";
            record.BankIban = dto.BankIban?.Trim() ?? record.BankIban;
            record.TransferReference = dto.TransferReference?.Trim();
            record.AdminNote = dto.AdminNote?.Trim();
            record.PaidAt = now;
            record.PaidByAdminId = adminId;
        }

        await _context.SaveChangesAsync();

        await _notificationService.NotifyUserAsync(
            instructor.Id,
            Domain.Enums.NotificationType.Payment,
            $"ანაზღაურება ჩარიცხულია ({period})",
            $"თქვენი {period} პერიოდის ანაზღაურება ({record.AmountGel:F2} ₾) მონიშნულია გადახდილად.",
            null,
            "instructor-dashboard");

        await LogActionAsync(
            adminId,
            adminEmail,
            "PAYOUT_MARKED_PAID",
            "InstructorPayout",
            record.Id.ToString(),
            $"{instructor.Email} ({period})",
            $"თანხა: {record.AmountGel:F2} ₾ | Ref: {record.TransferReference ?? "-"}",
            ipAddress);

        return new AdminPayoutRowDto
        {
            InstructorId = instructor.Id,
            InstructorName = instructor.FullName,
            InstructorEmail = instructor.Email,
            PeriodMonth = period,
            WatchTimeMinutes = record.WatchTimeMinutes,
            SharePercent = record.SharePercent,
            CalculatedAmountGel = record.AmountGel,
            RecordedAmountGel = record.AmountGel,
            Status = record.Status,
            BankIban = record.BankIban,
            TransferReference = record.TransferReference,
            AdminNote = record.AdminNote,
            PaidAt = record.PaidAt,
        };
    }

    public async Task<AdminAiUsageOverviewDto> GetAiUsageOverviewAsync(int days = 30)
    {
        var safeDays = Math.Clamp(days, 1, 365);
        var now = DateTime.UtcNow;
        var todayStart = now.Date;
        var periodStart = now.AddDays(-safeDays);

        var settings = await _settingsService.GetSettingsAsync();

        var periodLogs = await _context.AiUsageLogs
            .AsNoTracking()
            .Where(x => x.CreatedAt >= periodStart)
            .Select(x => new
            {
                x.UserId,
                x.ActionType,
                x.PromptTokens,
                x.CompletionTokens,
                x.CreatedAt,
            })
            .ToListAsync();

        var requestsToday = periodLogs.Count(x => x.CreatedAt >= todayStart);
        var byAction = periodLogs
            .GroupBy(x => string.IsNullOrWhiteSpace(x.ActionType) ? "Chat" : x.ActionType)
            .Select(g => new AdminAiUsageActionBreakdownDto
            {
                ActionType = g.Key,
                RequestsCount = g.Count(),
                TotalTokens = g.Sum(x => (long)x.PromptTokens + x.CompletionTokens),
            })
            .OrderByDescending(x => x.RequestsCount)
            .ToList();

        var topUserGroups = periodLogs
            .GroupBy(x => x.UserId)
            .Select(g => new
            {
                UserId = g.Key,
                RequestsToday = g.Count(x => x.CreatedAt >= todayStart),
                RequestsPeriod = g.Count(),
                TotalTokens = g.Sum(x => (long)x.PromptTokens + x.CompletionTokens),
            })
            .OrderByDescending(x => x.RequestsPeriod)
            .Take(15)
            .ToList();

        var topIds = topUserGroups.Select(x => x.UserId).ToList();
        var userMap = await _context.Users
            .AsNoTracking()
            .Where(u => topIds.Contains(u.Id))
            .Select(u => new { u.Id, u.FullName, u.Email })
            .ToDictionaryAsync(u => u.Id);

        var topUsers = topUserGroups.Select(g =>
        {
            userMap.TryGetValue(g.UserId, out var u);
            return new AdminAiTopUserDto
            {
                UserId = g.UserId,
                FullName = u?.FullName ?? "მომხმარებელი",
                Email = u?.Email ?? string.Empty,
                RequestsToday = g.RequestsToday,
                RequestsPeriod = g.RequestsPeriod,
                TotalTokens = g.TotalTokens,
            };
        }).ToList();

        var interviews = await _context.UnarHireInterviews
            .AsNoTracking()
            .Where(i => i.CreatedAt >= periodStart)
            .Select(i => new { i.CreatedAt, i.DurationSeconds })
            .ToListAsync();

        return new AdminAiUsageOverviewDto
        {
            Days = safeDays,
            DailyLimit = settings.DailyAiRequestLimit,
            RequestsToday = requestsToday,
            RequestsPeriod = periodLogs.Count,
            PromptTokensPeriod = periodLogs.Sum(x => (long)x.PromptTokens),
            CompletionTokensPeriod = periodLogs.Sum(x => (long)x.CompletionTokens),
            InterviewsToday = interviews.Count(i => i.CreatedAt >= todayStart),
            InterviewsPeriod = interviews.Count,
            InterviewMinutesPeriod = Math.Round(interviews.Sum(i => i.DurationSeconds) / 60.0, 1),
            ByActionType = byAction,
            TopUsers = topUsers,
        };
    }

    public async Task<AdminSystemHealthDto> GetSystemHealthAsync()
    {
        var sw = Stopwatch.StartNew();
        bool dbConnected;
        try
        {
            dbConnected = await _context.Database.CanConnectAsync();
        }
        catch
        {
            dbConnected = false;
        }
        sw.Stop();

        var providerName = _context.Database.ProviderName ?? "Unknown";
        var friendlyDb = providerName.Contains("Npgsql", StringComparison.OrdinalIgnoreCase)
            ? "PostgreSQL (Npgsql / EF Core 9)"
            : providerName.Contains("Sqlite", StringComparison.OrdinalIgnoreCase)
                ? "SQLite (EF Core 9)"
                : providerName.Contains("InMemory", StringComparison.OrdinalIgnoreCase)
                    ? "InMemory (Test)"
                    : providerName;

        double diskFreeGb = 0;
        double diskTotalGb = 0;
        try
        {
            var root = Path.GetPathRoot(AppContext.BaseDirectory);
            if (!string.IsNullOrWhiteSpace(root))
            {
                var drive = new DriveInfo(root);
                if (drive.IsReady)
                {
                    diskFreeGb = Math.Round(drive.AvailableFreeSpace / (1024.0 * 1024 * 1024), 2);
                    diskTotalGb = Math.Round(drive.TotalSize / (1024.0 * 1024 * 1024), 2);
                }
            }
        }
        catch { }

        double uploadsSizeMb = 0;
        try
        {
            var uploadsDir = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads");
            if (Directory.Exists(uploadsDir))
            {
                var bytes = Directory.EnumerateFiles(uploadsDir, "*", SearchOption.AllDirectories)
                    .Sum(f => new FileInfo(f).Length);
                uploadsSizeMb = Math.Round(bytes / (1024.0 * 1024.0), 2);
            }
        }
        catch { }

        var smtpHost = _configuration?["Email:SmtpHost"]
            ?? _configuration?["Smtp:Host"]
            ?? Environment.GetEnvironmentVariable("EMAIL_SMTP_HOST")
            ?? string.Empty;
        var smtpUser = _configuration?["Email:SmtpUser"]
            ?? _configuration?["Smtp:Username"]
            ?? Environment.GetEnvironmentVariable("EMAIL_SMTP_USER")
            ?? string.Empty;
        var smtpConfigured = !string.IsNullOrWhiteSpace(smtpHost) && !string.IsNullOrWhiteSpace(smtpUser);

        var proc = Process.GetCurrentProcess();

        return new AdminSystemHealthDto
        {
            DatabaseProvider = friendlyDb,
            DatabaseConnected = dbConnected,
            DatabaseLatencyMs = Math.Round(sw.Elapsed.TotalMilliseconds, 1),
            DotNetVersion = RuntimeInformation.FrameworkDescription,
            ProcessMemoryMb = Math.Round(proc.WorkingSet64 / (1024.0 * 1024.0), 1),
            UptimeHours = Math.Round((DateTime.UtcNow - ProcessStartUtc).TotalHours, 2),
            DiskFreeGb = diskFreeGb,
            DiskTotalGb = diskTotalGb,
            UploadsSizeMb = uploadsSizeMb,
            SmtpConfigured = smtpConfigured,
            SmtpHost = smtpHost,
            UsersCount = await _context.Users.CountAsync(),
            CoursesCount = await _context.Courses.CountAsync(),
            EnrollmentsCount = await _context.Enrollments.CountAsync(),
            OrdersCount = await _context.Orders.CountAsync(),
            TracksCount = await _context.CareerTracks.CountAsync(),
            InterviewsCount = await _context.UnarHireInterviews.CountAsync(),
            AuditLogsCount = await _context.AdminAuditLogs.CountAsync(),
            CheckedAtUtc = DateTime.UtcNow,
        };
    }

    public async Task SendTestEmailAsync(string toEmail, Guid adminId, string adminEmail, string? ipAddress = null)
    {
        if (string.IsNullOrWhiteSpace(toEmail) || !toEmail.Contains('@'))
        {
            throw new ArgumentException("გთხოვთ მიუთითოთ სწორი ელ-ფოსტის მისამართი.");
        }

        if (_emailService == null)
        {
            throw new InvalidOperationException("SMTP / Email სერვისი არ არის კონფიგურირებული.");
        }

        await _emailService.SendBroadcastEmailAsync(
            toEmail.Trim(),
            "UnarAi Admin",
            "UnarAi SMTP ტესტ-შეტყობინება",
            $"ეს არის სატესტო შეტყობინება UnarAi ადმინ-პანელიდან.\nდრო (UTC): {DateTime.UtcNow:yyyy-MM-dd HH:mm:ss}");

        await LogActionAsync(
            adminId,
            adminEmail,
            "SMTP_TEST_EMAIL_SENT",
            "System",
            null,
            toEmail.Trim(),
            "სატესტო ელ-ფოსტა წარმატებით გაიგზავნა",
            ipAddress);
    }
}

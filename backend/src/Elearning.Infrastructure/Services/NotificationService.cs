using System.Text;
using System.Text.Json;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public class NotificationService : INotificationService
{
    private static readonly HttpClient ExpoPushHttp = new()
    {
        Timeout = TimeSpan.FromSeconds(10)
    };
    private const string ExpoPushEndpoint = "https://exp.host/--/api/v2/push/send";

    private readonly ElearningDbContext _context;

    public NotificationService(ElearningDbContext context)
    {
        _context = context;
    }

    public async Task RegisterPushTokenAsync(Guid userId, string? expoPushToken, CancellationToken ct = default)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user == null) return;

        var trimmed = string.IsNullOrWhiteSpace(expoPushToken) ? null : expoPushToken.Trim();
        if (trimmed != null && trimmed.Length > 256)
            trimmed = trimmed[..256];

        if (user.ExpoPushToken != trimmed)
        {
            user.ExpoPushToken = trimmed;
            user.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync(ct);
        }
    }

    public async Task SendPushToUsersAsync(
        IEnumerable<Guid> userIds,
        string title,
        string message,
        Guid? courseId = null,
        string? targetPage = null,
        CancellationToken ct = default)
    {
        var ids = userIds.Distinct().ToList();
        if (ids.Count == 0) return;

        var tokens = await _context.Users
            .AsNoTracking()
            .Where(u => ids.Contains(u.Id) && u.ExpoPushToken != null)
            .Select(u => u.ExpoPushToken!)
            .ToListAsync(ct);

        if (tokens.Count > 0)
        {
            await SendExpoPushNotificationsAsync(tokens, title, message, courseId, targetPage);
        }
    }

    private async Task SendExpoPushNotificationsAsync(
        IEnumerable<string> expoTokens,
        string title,
        string message,
        Guid? courseId,
        string? targetPage)
    {
        var validTokens = expoTokens
            .Where(t => !string.IsNullOrWhiteSpace(t) &&
                        (t.StartsWith("ExponentPushToken[", StringComparison.Ordinal) ||
                         t.StartsWith("ExpoPushToken[", StringComparison.Ordinal)))
            .Distinct(StringComparer.Ordinal)
            .ToList();

        if (validTokens.Count == 0) return;

        try
        {
            // Expo Push API accepts up to 100 messages per batch
            foreach (var batch in validTokens.Chunk(100))
            {
                var payload = batch.Select(token => new
                {
                    to = token,
                    sound = "default",
                    channelId = "default",
                    priority = "high",
                    title,
                    body = message,
                    data = new
                    {
                        courseId = courseId?.ToString(),
                        targetPage
                    }
                });

                using var content = new StringContent(
                    JsonSerializer.Serialize(payload),
                    Encoding.UTF8,
                    "application/json");
                using var resp = await ExpoPushHttp.PostAsync(ExpoPushEndpoint, content);
                if (!resp.IsSuccessStatusCode)
                {
                    var errBody = await resp.Content.ReadAsStringAsync();
                    Console.WriteLine($"[ExpoPush] HTTP {(int)resp.StatusCode}: {errBody}");
                }
            }
        }
        catch
        {
            // Never let push delivery failures break core API flows
        }
    }

    private async Task<DateTime?> GetUserCreatedAtUtcAsync(Guid userId, CancellationToken ct)
    {
        var createdAt = await _context.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => (DateTime?)u.CreatedAt)
            .FirstOrDefaultAsync(ct);

        return createdAt.HasValue
            ? DateTime.SpecifyKind(createdAt.Value, DateTimeKind.Utc)
            : null;
    }

    public async Task<NotificationListResponseDto> GetUserNotificationsAsync(
        Guid userId,
        int limit = 30,
        CancellationToken ct = default)
    {
        var clampedLimit = Math.Clamp(limit, 1, 100);
        var createdAfter = await GetUserCreatedAtUtcAsync(userId, ct);

        var query = _context.Notifications
            .AsNoTracking()
            .Where(n => n.UserId == userId && (!createdAfter.HasValue || n.CreatedAt >= createdAfter.Value));

        var unreadCount = await query.CountAsync(n => !n.IsRead, ct);

        var items = await query
            .OrderByDescending(n => n.CreatedAt)
            .Take(clampedLimit)
            .Select(n => new NotificationDto
            {
                Id = n.Id,
                Type = n.Type.ToString(),
                Title = n.Title,
                Message = n.Message,
                CourseId = n.CourseId,
                TargetPage = n.TargetPage,
                IsRead = n.IsRead,
                CreatedAt = DateTime.SpecifyKind(n.CreatedAt, DateTimeKind.Utc)
            })
            .ToListAsync(ct);

        return new NotificationListResponseDto
        {
            UnreadCount = unreadCount,
            Items = items
        };
    }

    public async Task<int> GetUnreadCountAsync(Guid userId, CancellationToken ct = default)
    {
        var createdAfter = await GetUserCreatedAtUtcAsync(userId, ct);
        return await _context.Notifications
            .AsNoTracking()
            .CountAsync(n => n.UserId == userId && !n.IsRead && (!createdAfter.HasValue || n.CreatedAt >= createdAfter.Value), ct);
    }

    public async Task<bool> MarkAsReadAsync(Guid userId, Guid notificationId, CancellationToken ct = default)
    {
        var notification = await _context.Notifications
            .FirstOrDefaultAsync(n => n.Id == notificationId && n.UserId == userId, ct);

        if (notification == null)
            return false;

        if (!notification.IsRead)
        {
            notification.IsRead = true;
            notification.ReadAt = DateTime.UtcNow;
            await _context.SaveChangesAsync(ct);
        }

        return true;
    }

    public async Task<int> MarkAllAsReadAsync(Guid userId, CancellationToken ct = default)
    {
        var createdAfter = await GetUserCreatedAtUtcAsync(userId, ct);
        var unread = await _context.Notifications
            .Where(n => n.UserId == userId && !n.IsRead && (!createdAfter.HasValue || n.CreatedAt >= createdAfter.Value))
            .ToListAsync(ct);

        if (unread.Count == 0)
            return 0;

        var now = DateTime.UtcNow;
        foreach (var item in unread)
        {
            item.IsRead = true;
            item.ReadAt = now;
        }

        await _context.SaveChangesAsync(ct);
        return unread.Count;
    }

    public async Task<int> ClearAllAsync(Guid userId, CancellationToken ct = default)
    {
        var items = await _context.Notifications
            .Where(n => n.UserId == userId)
            .ToListAsync(ct);

        if (items.Count == 0)
            return 0;

        _context.Notifications.RemoveRange(items);
        await _context.SaveChangesAsync(ct);
        return items.Count;
    }

    public async Task NotifyUserAsync(
        Guid userId,
        NotificationType type,
        string title,
        string message,
        Guid? courseId = null,
        string? targetPage = null,
        CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var notification = new Notification
        {
            UserId = userId,
            Type = type,
            Title = Truncate(title, 200),
            Message = Truncate(message, 1000),
            CourseId = courseId,
            TargetPage = string.IsNullOrWhiteSpace(targetPage) ? null : Truncate(targetPage, 64),
            IsRead = false,
            CreatedAt = now
        };

        _context.Notifications.Add(notification);
        await _context.SaveChangesAsync(ct);

        var pushToken = await _context.Users
            .AsNoTracking()
            .Where(u => u.Id == userId && u.ExpoPushToken != null)
            .Select(u => u.ExpoPushToken!)
            .FirstOrDefaultAsync(ct);
        if (!string.IsNullOrWhiteSpace(pushToken))
        {
            await SendExpoPushNotificationsAsync(new[] { pushToken }, notification.Title, notification.Message, courseId, notification.TargetPage);
        }
    }

    public async Task NotifyAllUsersAsync(
        NotificationType type,
        string title,
        string message,
        Guid? courseId = null,
        string? targetPage = null,
        CancellationToken ct = default)
    {
        var userIds = await _context.Users
            .AsNoTracking()
            .Where(u => !u.IsDeleted && !u.IsSuspended && u.IsEmailVerified)
            .Select(u => u.Id)
            .ToListAsync(ct);

        if (userIds.Count == 0)
            return;

        var now = DateTime.UtcNow;
        var safeTitle = Truncate(title, 200);
        var safeMessage = Truncate(message, 1000);
        var safeTarget = string.IsNullOrWhiteSpace(targetPage) ? null : Truncate(targetPage, 64);

        var notifications = userIds.Select(uid => new Notification
        {
            UserId = uid,
            Type = type,
            Title = safeTitle,
            Message = safeMessage,
            CourseId = courseId,
            TargetPage = safeTarget,
            IsRead = false,
            CreatedAt = now
        }).ToList();

        await _context.Notifications.AddRangeAsync(notifications, ct);
        await _context.SaveChangesAsync(ct);

        var tokens = await _context.Users
            .AsNoTracking()
            .Where(u => userIds.Contains(u.Id) && u.ExpoPushToken != null)
            .Select(u => u.ExpoPushToken!)
            .ToListAsync(ct);
        if (tokens.Count > 0)
        {
            await SendExpoPushNotificationsAsync(tokens, safeTitle, safeMessage, courseId, safeTarget);
        }
    }

    public async Task NotifyAdminsAsync(
        NotificationType type,
        string title,
        string message,
        Guid? courseId = null,
        string? targetPage = "admin",
        CancellationToken ct = default)
    {
        var adminIds = await _context.Users
            .AsNoTracking()
            .Where(u => !u.IsDeleted && u.Role == UserRole.Admin)
            .Select(u => u.Id)
            .ToListAsync(ct);

        if (adminIds.Count == 0)
            return;

        var now = DateTime.UtcNow;
        var safeTitle = Truncate(title, 200);
        var safeMessage = Truncate(message, 1000);
        var safeTarget = string.IsNullOrWhiteSpace(targetPage) ? null : Truncate(targetPage, 64);

        var notifications = adminIds.Select(uid => new Notification
        {
            UserId = uid,
            Type = type,
            Title = safeTitle,
            Message = safeMessage,
            CourseId = courseId,
            TargetPage = safeTarget,
            IsRead = false,
            CreatedAt = now
        }).ToList();

        await _context.Notifications.AddRangeAsync(notifications, ct);
        await _context.SaveChangesAsync(ct);

        var tokens = await _context.Users
            .AsNoTracking()
            .Where(u => adminIds.Contains(u.Id) && u.ExpoPushToken != null)
            .Select(u => u.ExpoPushToken!)
            .ToListAsync(ct);
        if (tokens.Count > 0)
        {
            await SendExpoPushNotificationsAsync(tokens, safeTitle, safeMessage, courseId, safeTarget);
        }
    }

    public async Task NotifyCourseStudentsAsync(
        Guid courseId,
        NotificationType type,
        string title,
        string message,
        string? targetPage = "course-detail",
        TimeSpan? deduplicateWindow = null,
        CancellationToken ct = default)
    {
        if (courseId == Guid.Empty)
            return;

        var now = DateTime.UtcNow;
        if (deduplicateWindow.HasValue && deduplicateWindow.Value > TimeSpan.Zero)
        {
            var cutoff = now - deduplicateWindow.Value;
            var recentExists = await _context.Notifications
                .AsNoTracking()
                .AnyAsync(n => n.CourseId == courseId && n.Type == type && n.CreatedAt >= cutoff, ct);
            if (recentExists)
                return;
        }

        var enrolledIds = await _context.Enrollments
            .AsNoTracking()
            .Where(e => e.CourseId == courseId)
            .Select(e => e.UserId)
            .ToListAsync(ct);

        var startedIds = await _context.UserCourseStarts
            .AsNoTracking()
            .Where(s => s.CourseId == courseId)
            .Select(s => s.UserId)
            .ToListAsync(ct);

        var targetUserIds = enrolledIds.Concat(startedIds).Distinct().ToList();
        if (targetUserIds.Count == 0)
            return;

        var safeTitle = Truncate(title, 200);
        var safeMessage = Truncate(message, 1000);
        var safeTarget = string.IsNullOrWhiteSpace(targetPage) ? null : Truncate(targetPage, 64);

        var notifications = targetUserIds.Select(uid => new Notification
        {
            UserId = uid,
            Type = type,
            Title = safeTitle,
            Message = safeMessage,
            CourseId = courseId,
            TargetPage = safeTarget,
            IsRead = false,
            CreatedAt = now
        }).ToList();

        await _context.Notifications.AddRangeAsync(notifications, ct);
        await _context.SaveChangesAsync(ct);

        var tokens = await _context.Users
            .AsNoTracking()
            .Where(u => targetUserIds.Contains(u.Id) && u.ExpoPushToken != null)
            .Select(u => u.ExpoPushToken!)
            .ToListAsync(ct);
        if (tokens.Count > 0)
        {
            await SendExpoPushNotificationsAsync(tokens, safeTitle, safeMessage, courseId, safeTarget);
        }
    }

    private static string Truncate(string value, int maxLength) =>
        TextAndJsonHelpers.Truncate(value, maxLength, suffix: string.Empty, collapseWhitespace: false);
}

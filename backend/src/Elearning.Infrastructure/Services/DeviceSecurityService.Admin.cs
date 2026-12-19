using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public partial class DeviceSecurityService
{
    public async Task<AdminSecurityOverviewDto> GetAdminSecurityOverviewAsync()
    {
        var now = _utcNow();
        var since7d = now.AddDays(-7);
        var since24h = now.AddHours(-24);

        var users = await _context.Users
            .AsNoTracking()
            .Select(u => new
            {
                u.Id,
                u.FullName,
                u.Email,
                u.Role,
                u.AvatarUrl,
                u.IsSuspended,
                u.SuspensionReason,
                u.SuspendedAt,
                u.CreatedAt
            })
            .ToListAsync();

        var activeDevicesByUser = await _context.UserDevices
            .AsNoTracking()
            .Where(d => !d.IsRevoked)
            .GroupBy(d => d.UserId)
            .Select(g => new
            {
                UserId = g.Key,
                Count = g.Count(),
                LastIp = g.OrderByDescending(x => x.LastActiveAt).Select(x => x.LastIpAddress).FirstOrDefault(),
                LastActiveAt = g.Max(x => (DateTime?)x.LastActiveAt)
            })
            .ToDictionaryAsync(x => x.UserId);

        var recentEvents = await _context.UserSecurityEvents
            .AsNoTracking()
            .Where(e => e.CreatedAt >= since7d)
            .Select(e => new
            {
                e.UserId,
                e.EventType,
                e.IpAddress,
                e.CreatedAt
            })
            .ToListAsync();

        var eventsByUser = recentEvents.GroupBy(e => e.UserId).ToDictionary(g => g.Key, g => g.ToList());

        var accounts = new List<AdminSuspiciousUserDto>();
        foreach (var u in users)
        {
            activeDevicesByUser.TryGetValue(u.Id, out var devInfo);
            eventsByUser.TryGetValue(u.Id, out var userEvents);

            var activeDevicesCount = devInfo?.Count ?? 0;
            var concurrentBlocks = userEvents?.Count(e => e.EventType == "CONCURRENT_PLAYBACK_BLOCKED") ?? 0;
            var takeovers = userEvents?.Count(e => e.EventType == "PLAYBACK_TAKEOVER") ?? 0;
            var deviceLimitBlocks = userEvents?.Count(e => e.EventType == "DEVICE_LIMIT_BLOCKED") ?? 0;

            var uniqueIps7d = userEvents?
                .Where(e => !string.IsNullOrWhiteSpace(e.IpAddress))
                .Select(e => e.IpAddress!)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Count() ?? 0;

            var uniqueIps24h = userEvents?
                .Where(e => e.CreatedAt >= since24h && !string.IsNullOrWhiteSpace(e.IpAddress))
                .Select(e => e.IpAddress!)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Count() ?? 0;

            var lastEventAt = userEvents?.Max(e => (DateTime?)e.CreatedAt);
            var lastEventIp = userEvents?
                .OrderByDescending(e => e.CreatedAt)
                .Select(e => e.IpAddress)
                .FirstOrDefault(ip => !string.IsNullOrWhiteSpace(ip));

            var (score, level, reasons) = ComputeRisk(
                activeDevicesCount,
                uniqueIps24h,
                uniqueIps7d,
                concurrentBlocks,
                takeovers,
                deviceLimitBlocks,
                u.IsSuspended);

            if (score == 0 && activeDevicesCount == 0 && !u.IsSuspended && (userEvents == null || userEvents.Count == 0))
            {
                continue;
            }

            accounts.Add(new AdminSuspiciousUserDto
            {
                UserId = u.Id,
                FullName = u.FullName,
                Email = u.Email,
                Role = u.Role.ToString(),
                AvatarUrl = u.AvatarUrl,
                IsSuspended = u.IsSuspended,
                SuspensionReason = u.SuspensionReason,
                SuspendedAt = u.SuspendedAt,
                RiskScore = score,
                RiskLevel = level,
                RiskReasons = reasons,
                ActiveDevicesCount = activeDevicesCount,
                MaxDevices = MaxBoundDevices,
                UniqueIps24h = uniqueIps24h,
                UniqueIps7d = uniqueIps7d,
                ConcurrentBlocks7d = concurrentBlocks,
                Takeovers7d = takeovers,
                DeviceLimitBlocks7d = deviceLimitBlocks,
                LastIpAddress = devInfo?.LastIp ?? lastEventIp,
                LastActivityAt = devInfo?.LastActiveAt ?? lastEventAt
            });
        }

        var ordered = accounts
            .OrderByDescending(a => a.IsSuspended)
            .ThenByDescending(a => a.RiskScore)
            .ThenByDescending(a => a.ConcurrentBlocks7d + a.DeviceLimitBlocks7d)
            .ThenByDescending(a => a.LastActivityAt ?? DateTime.MinValue)
            .Take(100)
            .ToList();

        return new AdminSecurityOverviewDto
        {
            Summary = new AdminSecuritySummaryDto
            {
                TotalMonitoredAccounts = ordered.Count,
                HighRiskUsersCount = ordered.Count(a => a.RiskLevel == "High"),
                MediumRiskUsersCount = ordered.Count(a => a.RiskLevel == "Medium"),
                ConcurrentBlocks7d = recentEvents.Count(e => e.EventType == "CONCURRENT_PLAYBACK_BLOCKED"),
                Takeovers7d = recentEvents.Count(e => e.EventType == "PLAYBACK_TAKEOVER"),
                DeviceLimitBlocks7d = recentEvents.Count(e => e.EventType == "DEVICE_LIMIT_BLOCKED"),
                SuspendedAccountsCount = users.Count(u => u.IsSuspended)
            },
            Accounts = ordered
        };
    }

    public async Task<AdminUserSecurityDetailDto> GetAdminUserSecurityDetailAsync(Guid userId)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new KeyNotFoundException("მომხმარებელი ვერ მოიძებნა.");

        var now = _utcNow();
        var since7d = now.AddDays(-7);
        var since24h = now.AddHours(-24);

        var devices = await _context.UserDevices
            .AsNoTracking()
            .Where(d => d.UserId == userId)
            .OrderBy(d => d.IsRevoked)
            .ThenByDescending(d => d.LastActiveAt)
            .ToListAsync();

        var events7d = await _context.UserSecurityEvents
            .AsNoTracking()
            .Where(e => e.UserId == userId && e.CreatedAt >= since7d)
            .Select(e => new { e.EventType, e.IpAddress, e.CreatedAt })
            .ToListAsync();

        var activeDevices = devices.Where(d => !d.IsRevoked).ToList();
        var activeDevicesCount = activeDevices.Count;
        var lastDev = activeDevices.OrderByDescending(d => d.LastActiveAt).FirstOrDefault();

        var concurrentBlocks = events7d.Count(e => e.EventType == "CONCURRENT_PLAYBACK_BLOCKED");
        var takeovers = events7d.Count(e => e.EventType == "PLAYBACK_TAKEOVER");
        var deviceLimitBlocks = events7d.Count(e => e.EventType == "DEVICE_LIMIT_BLOCKED");

        var uniqueIps7d = events7d
            .Where(e => !string.IsNullOrWhiteSpace(e.IpAddress))
            .Select(e => e.IpAddress!)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Count();

        var uniqueIps24h = events7d
            .Where(e => e.CreatedAt >= since24h && !string.IsNullOrWhiteSpace(e.IpAddress))
            .Select(e => e.IpAddress!)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Count();

        var lastEventAt = events7d.Count > 0 ? events7d.Max(e => (DateTime?)e.CreatedAt) : null;
        var lastEventIp = events7d
            .OrderByDescending(e => e.CreatedAt)
            .Select(e => e.IpAddress)
            .FirstOrDefault(ip => !string.IsNullOrWhiteSpace(ip));

        var (score, level, reasons) = ComputeRisk(
            activeDevicesCount,
            uniqueIps24h,
            uniqueIps7d,
            concurrentBlocks,
            takeovers,
            deviceLimitBlocks,
            user.IsSuspended);

        var userSummary = new AdminSuspiciousUserDto
        {
            UserId = user.Id,
            FullName = user.FullName,
            Email = user.Email,
            Role = user.Role.ToString(),
            AvatarUrl = user.AvatarUrl,
            IsSuspended = user.IsSuspended,
            SuspensionReason = user.SuspensionReason,
            SuspendedAt = user.SuspendedAt,
            RiskScore = score,
            RiskLevel = level,
            RiskReasons = reasons,
            ActiveDevicesCount = activeDevicesCount,
            MaxDevices = MaxBoundDevices,
            UniqueIps24h = uniqueIps24h,
            UniqueIps7d = uniqueIps7d,
            ConcurrentBlocks7d = concurrentBlocks,
            Takeovers7d = takeovers,
            DeviceLimitBlocks7d = deviceLimitBlocks,
            LastIpAddress = lastDev?.LastIpAddress ?? lastEventIp,
            LastActivityAt = lastDev?.LastActiveAt ?? lastEventAt
        };

        var events = await _context.UserSecurityEvents
            .AsNoTracking()
            .Where(e => e.UserId == userId)
            .OrderByDescending(e => e.CreatedAt)
            .Take(50)
            .ToListAsync();

        return new AdminUserSecurityDetailDto
        {
            UserSummary = userSummary,
            Devices = devices.Select(d => MapDeviceDto(d, null)).ToList(),
            RecentEvents = events.Select(e => new UserSecurityEventDto
            {
                Id = e.Id,
                EventType = e.EventType,
                EventLabel = MapEventLabel(e.EventType),
                DeviceId = e.DeviceId,
                DeviceName = e.DeviceName,
                IpAddress = e.IpAddress,
                Details = e.Details,
                CreatedAt = e.CreatedAt
            }).ToList()
        };
    }

    public async Task RevokeAllUserSessionsByAdminAsync(Guid userId, Guid adminId)
    {
        var user = await _context.Users.FindAsync(userId)
            ?? throw new KeyNotFoundException("მომხმარებელი ვერ მოიძებნა.");

        var now = _utcNow();
        user.TokenVersion++;
        user.UpdatedAt = now;

        var devices = await _context.UserDevices
            .Where(d => d.UserId == userId && !d.IsRevoked)
            .ToListAsync();

        foreach (var d in devices)
        {
            d.IsRevoked = true;
            d.RevokedAt = now;
        }

        _context.UserSecurityEvents.Add(new UserSecurityEvent
        {
            UserId = userId,
            EventType = "LOGOUT_ALL",
            Details = $"ადმინისტრატორმა ({adminId}) გააუქმა ყველა სესია და {devices.Count} მოწყობილობა.",
            CreatedAt = now
        });

        await _context.SaveChangesAsync();
    }

    public async Task SetUserSuspensionAsync(Guid userId, bool suspend, string? reason, Guid adminId)
    {
        if (userId == adminId && suspend)
        {
            throw new InvalidOperationException("საკუთარი ადმინისტრატორის ანგარიშის დაბლოკვა შეუძლებელია.");
        }

        var user = await _context.Users.FindAsync(userId)
            ?? throw new KeyNotFoundException("მომხმარებელი ვერ მოიძებნა.");

        var now = _utcNow();
        user.IsSuspended = suspend;
        user.SuspensionReason = suspend
            ? (string.IsNullOrWhiteSpace(reason) ? "საეჭვო აქტივობა / ექაუნთის გაზიარება" : reason.Trim())
            : null;
        user.SuspendedAt = suspend ? now : null;
        user.UpdatedAt = now;

        if (suspend)
        {
            user.TokenVersion++;
        }

        _context.UserSecurityEvents.Add(new UserSecurityEvent
        {
            UserId = userId,
            EventType = suspend ? "ACCOUNT_SUSPENDED" : "ACCOUNT_UNSUSPENDED",
            Details = suspend
                ? $"ანგარიში დაიბლოკა ადმინის მიერ: {user.SuspensionReason}"
                : "ანგარიში განიბლოკა ადმინის მიერ.",
            CreatedAt = now
        });

        await _context.SaveChangesAsync();
    }
}

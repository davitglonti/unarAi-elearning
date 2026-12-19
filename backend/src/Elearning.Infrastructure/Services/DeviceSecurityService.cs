using System.Collections.Concurrent;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Enforces the max-4 bound devices policy, tracks active devices for User Settings,
/// and computes anti-account-sharing risk telemetry for the Admin Dashboard.
/// </summary>
public partial class DeviceSecurityService : IDeviceSecurityService
{
    public const int MaxBoundDevices = 4;
    public const int InactiveDeviceRetentionDays = 30;

    private const int BindLockStripeCount = 256;
    private static readonly SemaphoreSlim[] DeviceBindLockStripes = Enumerable
        .Range(0, BindLockStripeCount)
        .Select(_ => new SemaphoreSlim(1, 1))
        .ToArray();
    private static readonly ConcurrentDictionary<string, DateTime> DebouncedEvents = new();

    private static SemaphoreSlim GetBindLock(Guid userId) =>
        DeviceBindLockStripes[(userId.GetHashCode() & int.MaxValue) % BindLockStripeCount];

    private readonly ElearningDbContext _context;
    private readonly Func<DateTime> _utcNow;

    public DeviceSecurityService(ElearningDbContext context) : this(context, () => DateTime.UtcNow)
    {
    }

    public DeviceSecurityService(ElearningDbContext context, Func<DateTime> utcNow)
    {
        _context = context;
        _utcNow = utcNow;
    }

    public async Task EnsureDeviceAllowedAndBindAsync(
        User user,
        string? deviceId,
        string? userAgent,
        string? ipAddress,
        string loginEventType,
        CancellationToken cancellationToken = default)
    {
        if (user.IsSuspended)
        {
            throw new UnauthorizedAccessException(BuildSuspensionMessage(user.SuspensionReason));
        }

        var now = _utcNow();
        var cleanDeviceId = NormalizeDeviceId(deviceId);
        var cleanIp = NormalizeIp(ipAddress);
        var (deviceName, browser, osName, deviceType) = ParseUserAgent(userAgent);

        if (!string.IsNullOrEmpty(cleanDeviceId))
        {
            var sem = GetBindLock(user.Id);
            await sem.WaitAsync(cancellationToken);
            try
            {
                await PurgeStaleInactiveDevicesAsync(user.Id, now, cleanDeviceId, cancellationToken);

                var existing = await _context.UserDevices
                    .FirstOrDefaultAsync(d => d.UserId == user.Id && d.DeviceId == cleanDeviceId, cancellationToken);

                if (existing != null)
                {
                    if (existing.IsRevoked && user.Role != UserRole.Admin)
                    {
                        await EvictOldestDevicesIfOverLimitAsync(
                            user.Id,
                            cleanDeviceId,
                            deviceName,
                            cleanIp,
                            now,
                            cancellationToken);
                    }

                    existing.IsRevoked = false;
                    existing.RevokedAt = null;
                    existing.DeviceName = deviceName;
                    existing.Browser = browser;
                    existing.OsName = osName;
                    existing.DeviceType = deviceType;
                    if (!string.IsNullOrEmpty(cleanIp))
                    {
                        existing.LastIpAddress = cleanIp;
                    }
                    existing.LastActiveAt = now;
                }
                else
                {
                    if (user.Role != UserRole.Admin)
                    {
                        await EvictOldestDevicesIfOverLimitAsync(
                            user.Id,
                            cleanDeviceId,
                            deviceName,
                            cleanIp,
                            now,
                            cancellationToken);
                    }

                    _context.UserDevices.Add(new UserDevice
                    {
                        UserId = user.Id,
                        DeviceId = cleanDeviceId,
                        DeviceName = deviceName,
                        Browser = browser,
                        OsName = osName,
                        DeviceType = deviceType,
                        LastIpAddress = cleanIp,
                        FirstSeenAt = now,
                        LastActiveAt = now,
                        IsRevoked = false,
                        CreatedAt = now
                    });

                    _context.UserSecurityEvents.Add(new UserSecurityEvent
                    {
                        UserId = user.Id,
                        EventType = "DEVICE_REGISTERED",
                        DeviceId = cleanDeviceId,
                        DeviceName = deviceName,
                        IpAddress = cleanIp,
                        Details = $"ახალი მოწყობილობა დაემატა ({deviceName}).",
                        CreatedAt = now
                    });
                }
            }
            finally
            {
                sem.Release();
            }
        }

        _context.UserSecurityEvents.Add(new UserSecurityEvent
        {
            UserId = user.Id,
            EventType = string.IsNullOrWhiteSpace(loginEventType) ? "LOGIN" : loginEventType,
            DeviceId = cleanDeviceId,
            DeviceName = deviceName,
            IpAddress = cleanIp,
            Details = $"ავტორიზაცია ({deviceName}).",
            CreatedAt = now
        });

        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<(bool Allowed, string? FailureReason)> ValidateOrTouchAuthenticatedDeviceAsync(
        Guid userId,
        bool isAdmin,
        string? deviceId,
        string? userAgent,
        string? ipAddress,
        CancellationToken cancellationToken = default)
    {
        var cleanDeviceId = NormalizeDeviceId(deviceId);
        if (string.IsNullOrEmpty(cleanDeviceId))
        {
            return (true, null);
        }

        var now = _utcNow();
        var cleanIp = NormalizeIp(ipAddress);
        var (deviceName, browser, osName, deviceType) = ParseUserAgent(userAgent);

        var sem = GetBindLock(userId);
        await sem.WaitAsync(cancellationToken);
        try
        {
            var existing = await _context.UserDevices
                .FirstOrDefaultAsync(d => d.UserId == userId && d.DeviceId == cleanDeviceId, cancellationToken);

            if (existing != null)
            {
                if (existing.IsRevoked)
                {
                    return (false, "ეს მოწყობილობა გათიშულია. გთხოვთ შეხვიდეთ თავიდან.");
                }

                var ipChanged = !string.IsNullOrEmpty(cleanIp) &&
                                !string.Equals(existing.LastIpAddress, cleanIp, StringComparison.OrdinalIgnoreCase);
                var staleActivity = (now - existing.LastActiveAt) >= TimeSpan.FromMinutes(2);

                if (ipChanged || staleActivity)
                {
                    if (!string.IsNullOrEmpty(cleanIp))
                    {
                        existing.LastIpAddress = cleanIp;
                    }
                    existing.DeviceName = deviceName;
                    existing.Browser = browser;
                    existing.OsName = osName;
                    existing.DeviceType = deviceType;
                    existing.LastActiveAt = now;

                    if (ipChanged && ShouldLogDebounced($"ip:{userId}:{cleanIp}", TimeSpan.FromMinutes(20), now))
                    {
                        _context.UserSecurityEvents.Add(new UserSecurityEvent
                        {
                            UserId = userId,
                            EventType = "SESSION_IP_ACTIVE",
                            DeviceId = cleanDeviceId,
                            DeviceName = deviceName,
                            IpAddress = cleanIp,
                            Details = $"სესია გაგრძელდა ახალი IP მისამართიდან ({cleanIp}).",
                            CreatedAt = now
                        });
                    }

                    await _context.SaveChangesAsync(cancellationToken);
                }

                return (true, null);
            }

            // First time seeing this DeviceId on an already-authenticated token (e.g., pre-feature session or copied JWT)
            var activeCount = await _context.UserDevices
                .CountAsync(d => d.UserId == userId && !d.IsRevoked, cancellationToken);

            if (!isAdmin && activeCount >= MaxBoundDevices)
            {
                if (ShouldLogDebounced($"limit:{userId}:{cleanDeviceId}", TimeSpan.FromMinutes(2), now))
                {
                    _context.UserSecurityEvents.Add(new UserSecurityEvent
                    {
                        UserId = userId,
                        EventType = "DEVICE_LIMIT_BLOCKED",
                        DeviceId = cleanDeviceId,
                        DeviceName = deviceName,
                        IpAddress = cleanIp,
                        Details = $"უარყოფილი სესია: {activeCount}/{MaxBoundDevices} მოწყობილობის ლიმიტი ამოწურულია.",
                        CreatedAt = now
                    });
                    await _context.SaveChangesAsync(cancellationToken);
                }

                return (false, $"მიბმული მოწყობილობების ლიმიტი ({MaxBoundDevices}) ამოწურულია.");
            }

            _context.UserDevices.Add(new UserDevice
            {
                UserId = userId,
                DeviceId = cleanDeviceId,
                DeviceName = deviceName,
                Browser = browser,
                OsName = osName,
                DeviceType = deviceType,
                LastIpAddress = cleanIp,
                FirstSeenAt = now,
                LastActiveAt = now,
                IsRevoked = false,
                CreatedAt = now
            });

            _context.UserSecurityEvents.Add(new UserSecurityEvent
            {
                UserId = userId,
                EventType = "DEVICE_REGISTERED",
                DeviceId = cleanDeviceId,
                DeviceName = deviceName,
                IpAddress = cleanIp,
                Details = $"მოწყობილობა დარეგისტრირდა აქტიურ სესიაში ({deviceName}).",
                CreatedAt = now
            });

            await _context.SaveChangesAsync(cancellationToken);
            return (true, null);
        }
        finally
        {
            sem.Release();
        }
    }

    private async Task PurgeStaleInactiveDevicesAsync(
        Guid userId,
        DateTime now,
        string? excludeDeviceId = null,
        CancellationToken cancellationToken = default)
    {
        var cutoff = now.AddDays(-InactiveDeviceRetentionDays);
        var query = _context.UserDevices
            .Where(d => d.UserId == userId && d.LastActiveAt < cutoff);

        if (!string.IsNullOrEmpty(excludeDeviceId))
        {
            query = query.Where(d => d.DeviceId != excludeDeviceId);
        }

        var stale = await query.ToListAsync(cancellationToken);
        if (stale.Count > 0)
        {
            _context.UserDevices.RemoveRange(stale);
            await _context.SaveChangesAsync(cancellationToken);
        }
    }

    private async Task EvictOldestDevicesIfOverLimitAsync(
        Guid userId,
        string excludeDeviceId,
        string newDeviceName,
        string cleanIp,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var activeOthers = await _context.UserDevices
            .Where(d => d.UserId == userId && !d.IsRevoked && d.DeviceId != excludeDeviceId)
            .OrderBy(d => d.LastActiveAt)
            .ThenBy(d => d.FirstSeenAt)
            .ToListAsync(cancellationToken);

        if (activeOthers.Count < MaxBoundDevices)
            return;

        var evictCount = activeOthers.Count - MaxBoundDevices + 1;
        foreach (var oldest in activeOthers.Take(evictCount))
        {
            oldest.IsRevoked = true;
            oldest.RevokedAt = now;

            _context.UserSecurityEvents.Add(new UserSecurityEvent
            {
                UserId = userId,
                EventType = "DEVICE_FIFO_REVOKED",
                DeviceId = oldest.DeviceId,
                DeviceName = oldest.DeviceName,
                IpAddress = cleanIp,
                Details = $"FIFO ჩანაცვლება: ძველი სესია ({oldest.DeviceName}) გაუქმდა ახალი მოწყობილობის ({newDeviceName}) გამო.",
                CreatedAt = now
            });
        }
    }
}

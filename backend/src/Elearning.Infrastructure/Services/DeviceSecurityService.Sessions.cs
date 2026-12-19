using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public partial class DeviceSecurityService
{
    public async Task<UserDevicesOverviewDto> GetUserDevicesAsync(Guid userId, string? currentDeviceId)
    {
        var cleanCurrentId = NormalizeDeviceId(currentDeviceId);
        await PurgeStaleInactiveDevicesAsync(userId, _utcNow(), cleanCurrentId);

        var devices = await _context.UserDevices
            .AsNoTracking()
            .Where(d => d.UserId == userId && !d.IsRevoked)
            .OrderByDescending(d => d.DeviceId == cleanCurrentId)
            .ThenByDescending(d => d.LastActiveAt)
            .ToListAsync();

        var mapped = devices.Select(d => MapDeviceDto(d, cleanCurrentId)).ToList();

        return new UserDevicesOverviewDto
        {
            MaxDevices = MaxBoundDevices,
            ActiveCount = mapped.Count,
            Devices = mapped
        };
    }

    public async Task<UserDevicesOverviewDto> RevokeUserDeviceAsync(Guid userId, Guid deviceRecordId, string? currentDeviceId)
    {
        var device = await _context.UserDevices
            .FirstOrDefaultAsync(d => d.Id == deviceRecordId && d.UserId == userId);

        if (device == null)
        {
            throw new KeyNotFoundException("მოწყობილობა ვერ მოიძებნა.");
        }

        var cleanCurrentId = NormalizeDeviceId(currentDeviceId);
        if (!string.IsNullOrEmpty(cleanCurrentId) &&
            string.Equals(device.DeviceId, cleanCurrentId, StringComparison.Ordinal))
        {
            throw new InvalidOperationException("მიმდინარე მოწყობილობის წაშლა აქედან შეუძლებელია — გამოიყენეთ სისტემიდან გამოსვლა.");
        }

        var now = _utcNow();
        if (!device.IsRevoked)
        {
            device.IsRevoked = true;
            device.RevokedAt = now;

            _context.UserSecurityEvents.Add(new UserSecurityEvent
            {
                UserId = userId,
                EventType = "DEVICE_REMOVED",
                DeviceId = device.DeviceId,
                DeviceName = device.DeviceName,
                IpAddress = device.LastIpAddress,
                Details = $"მომხმარებელმა წაშალა მოწყობილობა ({device.DeviceName}).",
                CreatedAt = now
            });

            await _context.SaveChangesAsync();
        }

        return await GetUserDevicesAsync(userId, currentDeviceId);
    }

    public async Task RevokeAllOtherDevicesAsync(Guid userId, string? keepDeviceId, string? ipAddress = null, string? userAgent = null)
    {
        var cleanKeepId = NormalizeDeviceId(keepDeviceId);
        var now = _utcNow();

        var otherDevices = await _context.UserDevices
            .Where(d => d.UserId == userId && !d.IsRevoked && d.DeviceId != cleanKeepId)
            .ToListAsync();

        foreach (var d in otherDevices)
        {
            d.IsRevoked = true;
            d.RevokedAt = now;
        }

        var (deviceName, _, _, _) = ParseUserAgent(userAgent);
        _context.UserSecurityEvents.Add(new UserSecurityEvent
        {
            UserId = userId,
            EventType = "LOGOUT_ALL",
            DeviceId = cleanKeepId,
            DeviceName = deviceName,
            IpAddress = NormalizeIp(ipAddress),
            Details = $"გათიშულია ყველა სხვა მოწყობილობა ({otherDevices.Count}).",
            CreatedAt = now
        });

        await _context.SaveChangesAsync();
    }

    public async Task LogSecurityEventAsync(
        Guid userId,
        string eventType,
        string? deviceId,
        string? userAgent,
        string? ipAddress,
        string? details = null,
        TimeSpan? debounceWindow = null)
    {
        var now = _utcNow();
        var cleanDeviceId = NormalizeDeviceId(deviceId);
        var cleanIp = NormalizeIp(ipAddress);

        if (debounceWindow.HasValue &&
            !ShouldLogDebounced($"{eventType}:{userId}:{cleanDeviceId}:{cleanIp}", debounceWindow.Value, now))
        {
            return;
        }

        var (deviceName, _, _, _) = ParseUserAgent(userAgent);
        _context.UserSecurityEvents.Add(new UserSecurityEvent
        {
            UserId = userId,
            EventType = eventType,
            DeviceId = cleanDeviceId,
            DeviceName = deviceName,
            IpAddress = cleanIp,
            Details = string.IsNullOrWhiteSpace(details) ? null : details.Trim()[..Math.Min(details.Trim().Length, 500)],
            CreatedAt = now
        });

        await _context.SaveChangesAsync();
    }
}

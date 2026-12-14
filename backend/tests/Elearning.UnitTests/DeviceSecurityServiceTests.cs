using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Security;
using Elearning.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Elearning.UnitTests;

public class DeviceSecurityServiceTests
{
    private static ElearningDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<ElearningDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString("N"))
            .Options;
        return new ElearningDbContext(options);
    }

    [Fact]
    public async Task BindDevices_EnforcesMax4Limit_AllowsSlotReuseAfterRevoke()
    {
        await using var db = CreateDbContext();
        var user = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Student Test",
            Email = "student@test.ge",
            PasswordHash = "hash",
            Role = UserRole.Student
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var service = new DeviceSecurityService(db);

        // Bind 4 distinct devices -> all succeed
        for (var i = 1; i <= 4; i++)
        {
            await service.EnsureDeviceAllowedAndBindAsync(
                user,
                $"dev-{i}",
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0",
                $"10.0.0.{i}",
                "LOGIN");
        }

        var overview = await service.GetUserDevicesAsync(user.Id, "dev-4");
        Assert.Equal(4, overview.MaxDevices);
        Assert.Equal(4, overview.ActiveCount);

        // 5th device succeeds via FIFO by automatically revoking the oldest session (dev-1)
        await service.EnsureDeviceAllowedAndBindAsync(
            user,
            "dev-5",
            "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1",
            "10.0.0.5",
            "LOGIN");

        var afterFifo = await service.GetUserDevicesAsync(user.Id, "dev-5");
        Assert.Equal(4, afterFifo.ActiveCount);
        Assert.DoesNotContain(afterFifo.Devices, d => d.DeviceId == "dev-1");
        Assert.Contains(afterFifo.Devices, d => d.DeviceId == "dev-5" && d.DeviceType == "Mobile");

        // Evicted oldest device (dev-1) is now rejected in JWT validation
        var (dev1Allowed, _) = await service.ValidateOrTouchAuthenticatedDeviceAsync(user.Id, isAdmin: false, "dev-1", "Chrome/130.0", "10.0.0.1");
        Assert.False(dev1Allowed);

        // Verify 30-day inactive device records are automatically purged
        var staleRecord = new UserDevice
        {
            UserId = user.Id,
            DeviceId = "incognito-old",
            DeviceName = "Incognito",
            LastActiveAt = DateTime.UtcNow.AddDays(-35),
            FirstSeenAt = DateTime.UtcNow.AddDays(-35),
            IsRevoked = false,
            CreatedAt = DateTime.UtcNow.AddDays(-35)
        };
        db.UserDevices.Add(staleRecord);
        await db.SaveChangesAsync();

        var afterCleanup = await service.GetUserDevicesAsync(user.Id, "dev-5");
        Assert.DoesNotContain(afterCleanup.Devices, d => d.DeviceId == "incognito-old");
        Assert.False(await db.UserDevices.AnyAsync(d => d.DeviceId == "incognito-old"));
    }

    [Fact]
    public async Task RevokedOrSuspendedDevice_IsRejectedInJwtValidation()
    {
        await using var db = CreateDbContext();
        var user = new User
        {
            Id = Guid.NewGuid(),
            FullName = "JWT User",
            Email = "jwt@test.ge",
            PasswordHash = "hash",
            Role = UserRole.Student,
            TokenVersion = 1
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var service = new DeviceSecurityService(db);
        await service.EnsureDeviceAllowedAndBindAsync(user, "dev-a", "Chrome/130.0 Windows NT", "1.1.1.1", "LOGIN");
        await service.EnsureDeviceAllowedAndBindAsync(user, "dev-b", "Firefox/130.0 Windows NT", "1.1.1.2", "LOGIN");

        var devices = await service.GetUserDevicesAsync(user.Id, "dev-a");
        var devB = devices.Devices.First(d => d.DeviceId == "dev-b");
        await service.RevokeUserDeviceAsync(user.Id, devB.Id, "dev-a");

        var (revokedAllowed, _) = await service.ValidateOrTouchAuthenticatedDeviceAsync(
            user.Id, isAdmin: false, "dev-b", "Firefox/130.0 Windows NT", "1.1.1.2");
        Assert.False(revokedAllowed);

        var (activeAllowed, _) = await service.ValidateOrTouchAuthenticatedDeviceAsync(
            user.Id, isAdmin: false, "dev-a", "Chrome/130.0 Windows NT", "1.1.1.1");
        Assert.True(activeAllowed);

        // Suspension blocks login and session validation
        await service.SetUserSuspensionAsync(user.Id, true, "ექაუნთის გაზიარება", Guid.NewGuid());
        var reloadedUser = await db.Users.FindAsync(user.Id);
        Assert.True(reloadedUser!.IsSuspended);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            service.EnsureDeviceAllowedAndBindAsync(reloadedUser, "dev-a", "Chrome/130.0", "1.1.1.1", "LOGIN"));
    }

    [Fact]
    public async Task AdminSecurityOverview_FlagsConcurrentAndLimitAbuseAsHighRisk()
    {
        await using var db = CreateDbContext();
        var user = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Shared Account",
            Email = "shared@test.ge",
            PasswordHash = "hash",
            Role = UserRole.Student
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var now = new DateTime(2026, 12, 6, 12, 0, 0, DateTimeKind.Utc);
        var service = new DeviceSecurityService(db, () => now);

        for (var i = 1; i <= 4; i++)
        {
            await service.EnsureDeviceAllowedAndBindAsync(user, $"d-{i}", "Chrome/130.0 Windows", $"192.168.1.{i}", "LOGIN");
        }

        await service.LogSecurityEventAsync(user.Id, "CONCURRENT_PLAYBACK_BLOCKED", "d-2", "Chrome", "192.168.1.2", "c1");
        now = now.AddMinutes(5);
        await service.LogSecurityEventAsync(user.Id, "CONCURRENT_PLAYBACK_BLOCKED", "d-3", "Chrome", "192.168.1.3", "c2");
        await service.LogSecurityEventAsync(user.Id, "DEVICE_LIMIT_BLOCKED", "d-5", "Safari", "192.168.1.5", "limit");

        var overview = await service.GetAdminSecurityOverviewAsync();
        var flagged = Assert.Single(overview.Accounts, a => a.UserId == user.Id);
        Assert.Equal("High", flagged.RiskLevel);
        Assert.True(flagged.RiskScore >= 50);
        Assert.Equal(1, overview.Summary.HighRiskUsersCount);
        Assert.Equal(2, flagged.ConcurrentBlocks7d);
        Assert.Equal(1, flagged.DeviceLimitBlocks7d);
        Assert.True(flagged.UniqueIps24h >= 4);
    }
}

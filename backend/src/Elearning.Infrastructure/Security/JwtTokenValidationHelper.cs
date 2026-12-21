using System.Globalization;
using System.Security.Claims;
using Elearning.Application.Interfaces;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Security;

/// <summary>
/// Validates that authenticated JWT claims match the user's current database TokenVersion,
/// active suspension state, and bound device status (max 4 active devices per user).
/// </summary>
public static class JwtTokenValidationHelper
{
    public const string TokenVersionClaimType = "token_version";

    public static async Task<(bool IsValid, string? FailureReason)> ValidateTokenAsync(
        ClaimsPrincipal? principal,
        ElearningDbContext dbContext,
        CancellationToken cancellationToken = default,
        IDeviceSecurityService? deviceSecurityService = null,
        string? deviceId = null,
        string? userAgent = null,
        string? ipAddress = null)
    {
        if (principal == null)
        {
            return (false, "Missing authenticated principal.");
        }

        // Reject any purpose-scoped non-session token (e.g. 2FA challenge JWTs) from authenticating normal API endpoints.
        var purposeClaim = principal.FindFirst("purpose")?.Value;
        if (!string.IsNullOrWhiteSpace(purposeClaim))
        {
            return (false, "Purpose-scoped token is not valid for general API authentication.");
        }

        var userIdClaim = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? principal.FindFirst("nameid")?.Value
            ?? principal.FindFirst("sub")?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId) || userId == Guid.Empty)
        {
            return (false, "Invalid user identifier claim.");
        }

        var versionClaim = principal.FindFirst(TokenVersionClaimType)?.Value;
        if (!int.TryParse(versionClaim, NumberStyles.Integer, CultureInfo.InvariantCulture, out var tokenVersion))
        {
            return (false, "Missing or invalid token version claim.");
        }

        var userState = await dbContext.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.TokenVersion, u.Role, u.IsSuspended, u.SuspensionReason })
            .FirstOrDefaultAsync(cancellationToken);

        if (userState == null)
        {
            return (false, "User account no longer exists or is inactive.");
        }

        if (userState.IsSuspended)
        {
            return (false, DeviceSecurityService.BuildSuspensionMessage(userState.SuspensionReason));
        }

        if (userState.TokenVersion != tokenVersion)
        {
            return (false, "Token has been revoked due to security credentials or role update.");
        }

        var roleClaim = principal.FindFirst(ClaimTypes.Role)?.Value
            ?? principal.FindFirst("role")?.Value;
        if (string.IsNullOrWhiteSpace(roleClaim))
        {
            return (false, "Missing required role claim.");
        }
        if (!string.Equals(roleClaim, userState.Role.ToString(), StringComparison.OrdinalIgnoreCase))
        {
            return (false, "Token role claim no longer matches current user role.");
        }

        if (deviceSecurityService != null)
        {
            var effectiveDeviceId = !string.IsNullOrWhiteSpace(deviceId)
                ? deviceId
                : principal.FindFirst("device_id")?.Value;

            if (!string.IsNullOrWhiteSpace(effectiveDeviceId))
            {
                var (allowed, deviceFailure) = await deviceSecurityService.ValidateOrTouchAuthenticatedDeviceAsync(
                    userId,
                    userState.Role == UserRole.Admin,
                    effectiveDeviceId,
                    userAgent,
                    ipAddress,
                    cancellationToken);

                if (!allowed)
                {
                    return (false, deviceFailure ?? "Device authorization failed.");
                }
            }
            else if (userState.Role != UserRole.Admin)
            {
                // Prevent bypassing revoked-device checks or the 4-device limit by omitting X-Device-Id
                var hasRegisteredDevices = await dbContext.UserDevices
                    .AsNoTracking()
                    .AnyAsync(d => d.UserId == userId, cancellationToken);

                if (hasRegisteredDevices)
                {
                    return (false, "მოწყობილობის იდენტიფიკატორი აუცილებელია. გთხოვთ განაახლოთ გვერდი ან შეხვიდეთ თავიდან.");
                }
            }
        }

        return (true, null);
    }
}

using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Security;
using Google.Apis.Auth;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.IdentityModel.Tokens;

namespace Elearning.Infrastructure.Services;

public partial class AuthService
{
    public async Task<ReferralValidationDto> ValidateReferralCodeAsync(string code)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            return new ReferralValidationDto { Valid = false, Code = string.Empty };
        }

        var normalized = code.Trim().ToUpperInvariant();
        var referrer = await FindReferrerByCodeAsync(normalized);
        if (referrer == null)
        {
            return new ReferralValidationDto { Valid = false, Code = normalized };
        }

        var firstName = (referrer.FullName ?? string.Empty).Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault();
        return new ReferralValidationDto
        {
            Valid = true,
            Code = referrer.ReferralCode ?? normalized,
            ReferrerName = firstName
        };
    }

    private async Task<User?> FindReferrerByCodeAsync(string normalizedCode)
    {
        var referrer = await _context.Users
            .FirstOrDefaultAsync(u => u.ReferralCode != null && u.ReferralCode.ToUpper() == normalizedCode);

        if (referrer != null) return referrer;

        // Backward-compatibility fallback for users whose ReferralCode has not yet been backfilled from GUID prefix
        if (normalizedCode.Length == 8)
        {
            var candidates = await _context.Users
                .Where(u => u.ReferralCode == null || u.ReferralCode == string.Empty)
                .ToListAsync();

            var matched = candidates
                .Where(u => u.Id.ToString("N").StartsWith(normalizedCode, StringComparison.OrdinalIgnoreCase))
                .ToList();

            if (matched.Count == 1)
            {
                await EnsureUserReferralCodeAsync(matched[0]);
                return matched[0];
            }
        }

        return null;
    }

    private async Task<string> GenerateUniqueReferralCodeAsync(Guid userId)
    {
        var candidate = userId.ToString("N")[..8].ToUpperInvariant();
        while (await _context.Users.IgnoreQueryFilters().AnyAsync(u => u.ReferralCode == candidate && u.Id != userId))
        {
            candidate = Guid.NewGuid().ToString("N")[..8].ToUpperInvariant();
        }
        return candidate;
    }

    private async Task EnsureUserReferralCodeAsync(User user, bool saveImmediately = true)
    {
        if (!string.IsNullOrWhiteSpace(user.ReferralCode))
            return;

        user.ReferralCode = await GenerateUniqueReferralCodeAsync(user.Id);
        if (saveImmediately)
        {
            await _context.SaveChangesAsync();
        }
    }

    private static DateTime EnsureUtc(DateTime value)
    {
        return value.Kind switch
        {
            DateTimeKind.Utc => value,
            DateTimeKind.Local => value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
        };
    }

    public async Task<SessionRevokeResponseDto> LogoutAllDevicesAsync(Guid userId, string? keepDeviceId = null, string? ipAddress = null, string? userAgent = null)
    {
        var user = await _context.Users.FindAsync(userId);
        if (user == null)
            throw new KeyNotFoundException("User not found.");

        user.TokenVersion++;
        user.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        await _deviceSecurityService.RevokeAllOtherDevicesAsync(userId, keepDeviceId, ipAddress, userAgent);

        var freshToken = _tokenService?.GenerateToken(user);
        return new SessionRevokeResponseDto
        {
            Success = true,
            Message = "ყველა სხვა აქტიური სესია და მოწყობილობა წარმატებით გამოეთიშა.",
            NewToken = freshToken
        };
    }

    public async Task<object> ExportUserDataAsync(Guid userId)
    {
        var user = await _context.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null)
            throw new KeyNotFoundException("User not found.");

        var enrollments = await _context.Enrollments
            .AsNoTracking()
            .Include(e => e.Course)
            .Where(e => e.UserId == userId)
            .Select(e => new
            {
                e.CourseId,
                CourseTitle = e.Course != null ? e.Course.Title : string.Empty,
                e.EnrolledAt,
                e.IsCompleted,
                e.CompletedAt,
                e.TotalWatchedSeconds
            })
            .ToListAsync();

        var certificates = await _context.Certificates
            .AsNoTracking()
            .Include(c => c.Course)
            .Where(c => c.UserId == userId)
            .Select(c => new
            {
                c.CertificateNumber,
                CourseTitle = c.Course != null ? c.Course.Title : string.Empty,
                c.IssuedAt
            })
            .ToListAsync();

        var orders = await _context.Orders
            .AsNoTracking()
            .Include(o => o.Course)
            .Where(o => o.UserId == userId)
            .OrderByDescending(o => o.CreatedAt)
            .Select(o => new
            {
                o.Id,
                o.OrderType,
                Item = o.Course != null ? o.Course.Title : (o.SubscriptionPlan ?? "Subscription"),
                o.Amount,
                o.Currency,
                PaymentStatus = o.PaymentStatus.ToString(),
                RefundStatus = o.RefundStatus.ToString(),
                o.TransactionId,
                o.CreatedAt
            })
            .ToListAsync();

        var paymentMethods = await _context.UserPaymentMethods
            .AsNoTracking()
            .Where(pm => pm.UserId == userId)
            .Select(pm => new
            {
                pm.Brand,
                pm.Last4,
                pm.ExpiryMonth,
                pm.ExpiryYear,
                pm.CardholderName,
                pm.BankLabel,
                pm.IsDefault
            })
            .ToListAsync();

        return new
        {
            ExportedAt = DateTime.UtcNow,
            Profile = await MapToProfileAsync(user),
            Enrollments = enrollments,
            Certificates = certificates,
            Orders = orders,
            SavedPaymentMethods = paymentMethods
        };
    }

    private const string AccountRestorePurpose = "account-restore";
    private const int AccountDeletionGraceDays = 7;

    private string GenerateAccountRestoreToken(User user)
    {
        var issuer = _configuration["Jwt:Issuer"] ?? "UnarAi-LMS";
        var key = GetTwoFactorChallengeSigningKey();
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim("purpose", AccountRestorePurpose),
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N")),
            new Claim(JwtTokenValidationHelper.TokenVersionClaimType, user.TokenVersion.ToString())
        };

        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Expires = DateTime.UtcNow.AddMinutes(10),
            Issuer = issuer,
            Audience = _configuration["Jwt:Audience"] ?? issuer,
            SigningCredentials = creds
        };

        var handler = new JwtSecurityTokenHandler();
        return handler.WriteToken(handler.CreateToken(descriptor));
    }

    private Guid ValidateAccountRestoreToken(string restoreToken, out int tokenVersion)
    {
        tokenVersion = -1;
        var issuer = _configuration["Jwt:Issuer"] ?? "UnarAi-LMS";
        var key = GetTwoFactorChallengeSigningKey();
        var handler = new JwtSecurityTokenHandler();

        var principal = handler.ValidateToken(restoreToken, new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = key,
            ValidateIssuer = true,
            ValidIssuer = issuer,
            ValidateAudience = true,
            ValidAudience = _configuration["Jwt:Audience"] ?? issuer,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1)
        }, out _);

        var purpose = principal.FindFirst("purpose")?.Value;
        if (!string.Equals(purpose, AccountRestorePurpose, StringComparison.Ordinal))
            throw new UnauthorizedAccessException("აღდგენის ტოკენი არასწორია.");

        var userIdStr = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdStr, out var userId))
            throw new UnauthorizedAccessException("აღდგენის ტოკენი არასწორია.");

        var tvStr = principal.FindFirst(JwtTokenValidationHelper.TokenVersionClaimType)?.Value;
        int.TryParse(tvStr, out tokenVersion);
        return userId;
    }

    private static bool IsWithinDeletionGracePeriod(User user)
    {
        return user.IsDeleted
            && user.DeletedAt.HasValue
            && !user.Email.EndsWith("@deleted.unarai.local", StringComparison.OrdinalIgnoreCase)
            && DateTime.UtcNow <= user.DeletedAt.Value.AddDays(AccountDeletionGraceDays);
    }

    public async Task DeleteAccountAsync(Guid userId, DeleteAccountDto dto)
    {
        var user = await _context.Users.FindAsync(userId);
        if (user == null)
            throw new KeyNotFoundException("User not found.");

        if (!string.Equals(dto?.ConfirmEmail?.Trim(), user.Email, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("დასადასტურებლად შეყვანილი ელ-ფოსტა არ ემთხვევა თქვენს ანგარიშს.");
        }

        if (!string.IsNullOrWhiteSpace(dto?.CurrentPassword) &&
            !BCrypt.Net.BCrypt.Verify(dto.CurrentPassword, user.PasswordHash))
        {
            throw new InvalidOperationException("მიმდინარე პაროლი არასწორია.");
        }

        if (user.Role == UserRole.Admin)
        {
            var otherAdmins = await _context.Users.CountAsync(u => u.Role == UserRole.Admin && u.Id != user.Id);
            if (otherAdmins == 0)
            {
                throw new InvalidOperationException("ბოლო ადმინისტრატორის ანგარიშის წაშლა შეუძლებელია.");
            }
        }

        // Revoke all active sessions & devices immediately so user is logged out everywhere
        var now = DateTime.UtcNow;
        var purgeAt = now.AddDays(AccountDeletionGraceDays);
        var originalEmail = user.Email;
        var originalName = user.FullName;

        var activeDevices = await _context.UserDevices
            .Where(d => d.UserId == user.Id && !d.IsRevoked)
            .ToListAsync();
        foreach (var device in activeDevices)
        {
            device.IsRevoked = true;
            device.RevokedAt = now;
        }

        user.TokenVersion++;
        user.ExpoPushToken = null;
        user.IsDeleted = true;
        user.DeletedAt = now;
        user.UpdatedAt = now;

        await _context.SaveChangesAsync();

        try
        {
            await _emailService.SendAccountDeletionScheduledEmailAsync(originalEmail, originalName, purgeAt);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[AuthService] Failed to send 7-day account deletion email to {Email}", originalEmail);
        }
    }

    public async Task<AuthResponseDto> RestoreAccountAsync(
        RestoreAccountRequestDto dto,
        string? deviceId = null,
        string? userAgent = null,
        string? ipAddress = null)
    {
        if (string.IsNullOrWhiteSpace(dto?.RestoreToken))
            throw new UnauthorizedAccessException("აღდგენის ტოკენი სავალდებულოა.");

        Guid userId;
        int tokenVersion;
        try
        {
            userId = ValidateAccountRestoreToken(dto.RestoreToken.Trim(), out tokenVersion);
        }
        catch
        {
            throw new UnauthorizedAccessException("აღდგენის ბმული ვადაგასულია. გთხოვთ თავიდან შეხვიდეთ ანგარიშში.");
        }

        var user = await _context.Users
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.Id == userId);

        if (user == null || user.Email.EndsWith("@deleted.unarai.local", StringComparison.OrdinalIgnoreCase))
            throw new UnauthorizedAccessException("ანგარიში აღარ არსებობს ან უკვე სამუდამოდ წაიშალა.");

        if (user.TokenVersion != tokenVersion)
            throw new UnauthorizedAccessException("აღდგენის ტოკენი გაუქმებულია. გთხოვთ თავიდან სცადოთ შესვლა.");

        if (!IsWithinDeletionGracePeriod(user) && user.IsDeleted)
            throw new InvalidOperationException("7-დღიანი აღდგენის ვადა ამოიწურა.");

        user.IsDeleted = false;
        user.DeletedAt = null;
        user.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        await _deviceSecurityService.EnsureDeviceAllowedAndBindAsync(user, deviceId, userAgent, ipAddress, "RESTORE");
        await EnsureUserReferralCodeAsync(user);
        await LinkPendingOrganizationInvitesAsync(user, dto.InviteToken);

        var token = _tokenService.GenerateToken(user);
        return new AuthResponseDto
        {
            Token = token,
            User = await MapToProfileAsync(user),
            Message = "თქვენი ანგარიში წარმატებით აღდგა!"
        };
    }

    public async Task<int> PurgeExpiredDeletedAccountsAsync(CancellationToken ct = default)
    {
        var cutoff = DateTime.UtcNow.AddDays(-AccountDeletionGraceDays);
        var expiredUsers = await _context.Users
            .IgnoreQueryFilters()
            .Where(u => u.IsDeleted
                && u.DeletedAt.HasValue
                && u.DeletedAt.Value <= cutoff
                && !u.Email.EndsWith("@deleted.unarai.local"))
            .ToListAsync(ct);

        if (expiredUsers.Count == 0)
            return 0;

        foreach (var user in expiredUsers)
        {
            var methods = await _context.UserPaymentMethods
                .Where(pm => pm.UserId == user.Id)
                .ToListAsync(ct);
            if (methods.Count > 0)
            {
                _context.UserPaymentMethods.RemoveRange(methods);
            }

            var orgMemberships = await _context.OrganizationMembers
                .Where(m => m.UserId == user.Id)
                .ToListAsync(ct);
            foreach (var member in orgMemberships)
            {
                member.Status = OrganizationMemberStatus.Revoked;
                member.ConsumesSeat = false;
                member.UserId = null;
            }

            // Permanently anonymize PII while retaining financial audit integrity
            user.IsSubscribed = false;
            user.SubscriptionPlan = "None";
            user.SubscriptionExpiresAt = null;
            user.HasAiSubscription = false;
            user.AiSubscriptionPlan = "None";
            user.AiSubscriptionExpiresAt = null;
            user.TokenVersion++;
            user.FullName = "Deleted User";
            user.Email = $"deleted-{user.Id:N}@deleted.unarai.local";
            user.AvatarUrl = null;
            user.Headline = null;
            user.Bio = null;
            user.Education = null;
            user.Experience = null;
            user.Website = null;
            user.ReferralCode = null;
            user.ExpoPushToken = null;
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(Guid.NewGuid().ToString("N"));
            user.PasswordResetTokenHash = null;
            user.EmailVerificationTokenHash = null;
            user.UpdatedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync(ct);
        return expiredUsers.Count;
    }
}

using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Elearning.Infrastructure.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.Tokens;

namespace Elearning.Infrastructure.Services;

public partial class AuthService
{
    private const string TwoFactorChallengePurpose = "2fa_challenge";
    private const string TwoFactorIssuer = "UnarAi";

    private string GetTwoFactorMasterSecret()
    {
        var secret = _configuration["Jwt:Secret"];
        if (string.IsNullOrWhiteSpace(secret) || secret.Length < 32)
            throw new InvalidOperationException("FATAL SECURITY CONFIGURATION ERROR: 'Jwt:Secret' is missing or insecure.");
        return secret;
    }

    private string GenerateTwoFactorChallengeToken(User user)
    {
        var secret = GetTwoFactorMasterSecret();
        var issuer = _configuration["Jwt:Issuer"] ?? "UnarAi-LMS";
        var audience = _configuration["Jwt:Audience"] ?? "UnarAi-Students";
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim("purpose", TwoFactorChallengePurpose),
            new Claim(JwtTokenValidationHelper.TokenVersionClaimType, user.TokenVersion.ToString())
        };

        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Expires = DateTime.UtcNow.AddMinutes(5),
            Issuer = issuer,
            Audience = audience,
            SigningCredentials = creds
        };

        var handler = new JwtSecurityTokenHandler();
        return handler.WriteToken(handler.CreateToken(descriptor));
    }

    private (Guid UserId, int TokenVersion) ValidateTwoFactorChallengeToken(string token)
    {
        var secret = GetTwoFactorMasterSecret();
        var issuer = _configuration["Jwt:Issuer"] ?? "UnarAi-LMS";
        var audience = _configuration["Jwt:Audience"] ?? "UnarAi-Students";
        var handler = new JwtSecurityTokenHandler();

        var validationParams = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret)),
            ValidateIssuer = true,
            ValidIssuer = issuer,
            ValidateAudience = true,
            ValidAudience = audience,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30)
        };

        ClaimsPrincipal principal;
        try
        {
            principal = handler.ValidateToken(token, validationParams, out _);
        }
        catch
        {
            throw new UnauthorizedAccessException("2FA სესიის ვადა ამოიწურა. გთხოვთ თავიდან გაიაროთ ავტორიზაცია.");
        }

        var purpose = principal.FindFirst("purpose")?.Value;
        if (!string.Equals(purpose, TwoFactorChallengePurpose, StringComparison.Ordinal))
            throw new UnauthorizedAccessException("არასწორი 2FA ტოკენი.");

        var userIdRaw = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        var verRaw = principal.FindFirst(JwtTokenValidationHelper.TokenVersionClaimType)?.Value;
        if (!Guid.TryParse(userIdRaw, out var userId) || !int.TryParse(verRaw, out var ver))
            throw new UnauthorizedAccessException("არასწორი 2FA ტოკენის მონაცემები.");

        return (userId, ver);
    }

    private static List<string> ParseRecoveryCodeHashes(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<string>();
        try
        {
            return JsonSerializer.Deserialize<List<string>>(json) ?? new List<string>();
        }
        catch
        {
            return new List<string>();
        }
    }

    private bool VerifyUserTotpOrRecoveryCode(User user, string? rawCode, out bool consumedRecoveryCode)
    {
        consumedRecoveryCode = false;
        if (string.IsNullOrWhiteSpace(rawCode) || string.IsNullOrWhiteSpace(user.TwoFactorSecretEncrypted))
            return false;

        string plainSecret;
        try
        {
            plainSecret = TotpHelper.DecryptSecret(user.TwoFactorSecretEncrypted, GetTwoFactorMasterSecret());
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[2FA] Failed to decrypt TOTP secret for user {UserId}", user.Id);
            return false;
        }

        // 1. Check 6-digit TOTP code first
        if (TotpHelper.VerifyTotpCode(plainSecret, rawCode, allowedDriftSteps: 1))
            return true;

        // 2. Fallback: check single-use recovery codes (e.g. ABCD-1234)
        var hashes = ParseRecoveryCodeHashes(user.TwoFactorRecoveryCodesJson);
        if (hashes.Count == 0) return false;

        var candidateHash = TotpHelper.HashRecoveryCode(rawCode);
        var matchIndex = hashes.FindIndex(h => string.Equals(h, candidateHash, StringComparison.OrdinalIgnoreCase));
        if (matchIndex < 0) return false;

        hashes.RemoveAt(matchIndex);
        user.TwoFactorRecoveryCodesJson = JsonSerializer.Serialize(hashes);
        consumedRecoveryCode = true;
        return true;
    }

    public async Task<TwoFactorSetupResponseDto> SetupTwoFactorAsync(Guid userId)
    {
        var user = await _context.Users.FindAsync(userId)
            ?? throw new KeyNotFoundException("მომხმარებელი ვერ მოიძებნა.");

        var secret = TotpHelper.GenerateBase32Secret(20);
        user.TwoFactorPendingSecretEncrypted = TotpHelper.EncryptSecret(secret, GetTwoFactorMasterSecret());
        user.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        var uri = TotpHelper.BuildOtpAuthUri(TwoFactorIssuer, user.Email, secret);
        return new TwoFactorSetupResponseDto
        {
            Secret = secret,
            OtpAuthUri = uri
        };
    }

    public async Task<TwoFactorConfirmResponseDto> ConfirmTwoFactorAsync(Guid userId, TwoFactorConfirmRequestDto dto)
    {
        var user = await _context.Users.FindAsync(userId)
            ?? throw new KeyNotFoundException("მომხმარებელი ვერ მოიძებნა.");

        if (string.IsNullOrWhiteSpace(user.TwoFactorPendingSecretEncrypted))
            throw new InvalidOperationException("ჯერ დაიწყეთ 2FA-ს დაყენება (QR კოდის გენერაცია).");

        var pendingSecret = TotpHelper.DecryptSecret(user.TwoFactorPendingSecretEncrypted, GetTwoFactorMasterSecret());
        if (!TotpHelper.VerifyTotpCode(pendingSecret, dto.Code, allowedDriftSteps: 1))
            throw new InvalidOperationException("6-ნიშნა კოდი არასწორია. გადაამოწმეთ Authenticator აპლიკაციაში.");

        var (plainCodes, hashedCodes) = TotpHelper.GenerateRecoveryCodes(8);

        user.TwoFactorSecretEncrypted = user.TwoFactorPendingSecretEncrypted;
        user.TwoFactorPendingSecretEncrypted = null;
        user.TwoFactorRecoveryCodesJson = JsonSerializer.Serialize(hashedCodes);
        user.IsTwoFactorEnabled = true;
        user.TwoFactorEnabledAt = DateTime.UtcNow;
        user.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        _logger.LogInformation("[2FA] Two-factor authentication enabled for user {UserId} ({Email})", user.Id, user.Email);
        return new TwoFactorConfirmResponseDto
        {
            Enabled = true,
            RecoveryCodes = plainCodes
        };
    }

    public async Task DisableTwoFactorAsync(Guid userId, TwoFactorDisableRequestDto dto)
    {
        var user = await _context.Users.FindAsync(userId)
            ?? throw new KeyNotFoundException("მომხმარებელი ვერ მოიძებნა.");

        if (!user.IsTwoFactorEnabled)
            throw new InvalidOperationException("ორფაქტორიანი ავთენტიფიკაცია უკვე გამორთულია.");

        if (!string.IsNullOrWhiteSpace(dto.Password) && !BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
            throw new UnauthorizedAccessException("მიმდინარე პაროლი არასწორია.");

        if (!VerifyUserTotpOrRecoveryCode(user, dto.Code, out _))
            throw new InvalidOperationException("2FA კოდი ან Recovery კოდი არასწორია.");

        user.IsTwoFactorEnabled = false;
        user.TwoFactorSecretEncrypted = null;
        user.TwoFactorPendingSecretEncrypted = null;
        user.TwoFactorRecoveryCodesJson = null;
        user.TwoFactorEnabledAt = null;
        user.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        _logger.LogInformation("[2FA] Two-factor authentication disabled for user {UserId} ({Email})", user.Id, user.Email);
    }

    public async Task<List<string>> RegenerateRecoveryCodesAsync(Guid userId, TwoFactorConfirmRequestDto dto)
    {
        var user = await _context.Users.FindAsync(userId)
            ?? throw new KeyNotFoundException("მომხმარებელი ვერ მოიძებნა.");

        if (!user.IsTwoFactorEnabled)
            throw new InvalidOperationException("ჯერ ჩართეთ ორფაქტორიანი ავთენტიფიკაცია.");

        if (!VerifyUserTotpOrRecoveryCode(user, dto.Code, out _))
            throw new InvalidOperationException("2FA კოდი არასწორია.");

        var (plainCodes, hashedCodes) = TotpHelper.GenerateRecoveryCodes(8);
        user.TwoFactorRecoveryCodesJson = JsonSerializer.Serialize(hashedCodes);
        user.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        return plainCodes;
    }

    public async Task<AuthResponseDto> VerifyTwoFactorLoginAsync(
        TwoFactorVerifyLoginRequestDto dto,
        string? deviceId = null,
        string? userAgent = null,
        string? ipAddress = null)
    {
        var (userId, tokenVersion) = ValidateTwoFactorChallengeToken(dto.TwoFactorToken);
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null || user.TokenVersion != tokenVersion || !user.IsTwoFactorEnabled)
            throw new UnauthorizedAccessException("2FA სესია არასწორია ან ვადაგასულია.");

        if (!VerifyUserTotpOrRecoveryCode(user, dto.Code, out var consumedRecovery))
            throw new UnauthorizedAccessException("არასწორი 6-ნიშნა ან Recovery კოდი.");

        if (consumedRecovery)
        {
            user.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            _logger.LogInformation("[2FA] Recovery code consumed during login for user {UserId}", user.Id);
        }

        await _deviceSecurityService.EnsureDeviceAllowedAndBindAsync(user, deviceId, userAgent, ipAddress, "LOGIN_2FA");
        await EnsureUserReferralCodeAsync(user);
        await LinkPendingOrganizationInvitesAsync(user, dto.InviteToken);

        var token = _tokenService.GenerateToken(user);
        return new AuthResponseDto
        {
            Token = token,
            User = await MapToProfileAsync(user)
        };
    }
}

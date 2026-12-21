using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Security;
using Elearning.Infrastructure.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace Elearning.UnitTests;

public class TwoFactorSecurityTests
{
    private const string TestSecret = "UnarAi-Super-Secret-Test-Key-At-Least-32-Chars-Long!";
    private const string TestIssuer = "UnarAi-LMS";
    private const string TestAudience = "UnarAi-Students";

    private static ElearningDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<ElearningDbContext>()
            .UseInMemoryDatabase(databaseName: $"2fa_sec_{Guid.NewGuid():N}")
            .Options;
        return new ElearningDbContext(options);
    }

    private static IConfiguration CreateConfig() => new ConfigurationBuilder()
        .AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Jwt:Secret"] = TestSecret,
            ["Jwt:Issuer"] = TestIssuer,
            ["Jwt:Audience"] = TestAudience,
            ["Jwt:ExpiresInDays"] = "7",
            ["Auth:RequireEmailVerification"] = "false"
        })
        .Build();

    private static async Task<(User User, string PlainSecret, List<string> RecoveryCodes)> CreateAdminWith2FaAsync(
        ElearningDbContext db,
        AuthService authService,
        string password = "AdminPassword123!")
    {
        var user = new User
        {
            FullName = "Admin User",
            Email = $"admin-{Guid.NewGuid():N}@unarai.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(password),
            Role = UserRole.Admin,
            IsEmailVerified = true,
            TokenVersion = 1
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var setup = await authService.SetupTwoFactorAsync(user.Id);
        var currentStep = DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 30;
        var validCode = TotpHelper.ComputeTotp(TotpHelper.Base32Decode(setup.Secret), currentStep);
        var confirm = await authService.ConfirmTwoFactorAsync(user.Id, new TwoFactorConfirmRequestDto { Code = validCode });

        return (user, setup.Secret, confirm.RecoveryCodes);
    }

    [Fact]
    public async Task TwoFactorChallengeToken_CannotBeValidatedAsStandardBearerJwt()
    {
        await using var db = CreateDbContext();
        var config = CreateConfig();
        var authService = new AuthService(db, new TokenService(config), config);
        var (admin, _, _) = await CreateAdminWith2FaAsync(db, authService);

        var loginResp = await authService.LoginAsync(new LoginDto
        {
            Email = admin.Email,
            Password = "AdminPassword123!"
        });

        loginResp.RequiresTwoFactor.Should().BeTrue();
        loginResp.Token.Should().BeEmpty();
        loginResp.TwoFactorToken.Should().NotBeNullOrWhiteSpace();

        // Attempt to validate the 2FA challenge JWT using the exact standard API JwtBearer parameters
        var handler = new JwtSecurityTokenHandler();
        var standardApiValidationParams = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestSecret)),
            ValidateIssuer = true,
            ValidIssuer = TestIssuer,
            ValidateAudience = true,
            ValidAudience = TestAudience,
            ValidateLifetime = true
        };

        Action act = () => handler.ValidateToken(loginResp.TwoFactorToken, standardApiValidationParams, out _);
        act.Should().Throw<SecurityTokenException>("2FA challenge tokens must be rejected by standard API JwtBearer validation");
    }

    [Fact]
    public async Task JwtTokenValidationHelper_RejectsPurposeScopedPrincipalAndMissingRoleClaim()
    {
        await using var db = CreateDbContext();
        var user = new User
        {
            FullName = "Admin User",
            Email = "admin-helper@unarai.com",
            PasswordHash = "hash",
            Role = UserRole.Admin,
            TokenVersion = 1
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        // 1. Principal with purpose="2fa_challenge" must be rejected even if role is present
        var purposePrincipal = new ClaimsPrincipal(new ClaimsIdentity(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Role, "Admin"),
            new Claim(JwtTokenValidationHelper.TokenVersionClaimType, "1"),
            new Claim("purpose", "2fa_challenge")
        }, "Bearer"));

        var purposeResult = await JwtTokenValidationHelper.ValidateTokenAsync(purposePrincipal, db);
        purposeResult.IsValid.Should().BeFalse();

        // 2. Principal missing Role claim must be rejected
        var noRolePrincipal = new ClaimsPrincipal(new ClaimsIdentity(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(JwtTokenValidationHelper.TokenVersionClaimType, "1")
        }, "Bearer"));

        var noRoleResult = await JwtTokenValidationHelper.ValidateTokenAsync(noRolePrincipal, db);
        noRoleResult.IsValid.Should().BeFalse();
    }

    [Fact]
    public async Task SetupTwoFactor_WhenAlreadyEnabled_ThrowsInvalidOperationException()
    {
        await using var db = CreateDbContext();
        var config = CreateConfig();
        var authService = new AuthService(db, new TokenService(config), config);
        var (admin, _, _) = await CreateAdminWith2FaAsync(db, authService);

        Func<Task> act = () => authService.SetupTwoFactorAsync(admin.Id);
        await act.Should().ThrowAsync<InvalidOperationException>();
    }

    [Fact]
    public async Task TwoFactorChallengeToken_IsSingleUse_AndLocksAfterFiveFailedAttempts()
    {
        await using var db = CreateDbContext();
        var config = CreateConfig();
        var authService = new AuthService(db, new TokenService(config), config);
        var (admin, _, recoveryCodes) = await CreateAdminWith2FaAsync(db, authService);

        // 1. 5 failed attempts lock the challenge token even if a valid code is supplied on the 6th try
        var login1 = await authService.LoginAsync(new LoginDto { Email = admin.Email, Password = "AdminPassword123!" });
        for (var i = 0; i < 5; i++)
        {
            Func<Task> badAttempt = () => authService.VerifyTwoFactorLoginAsync(new TwoFactorVerifyLoginRequestDto
            {
                TwoFactorToken = login1.TwoFactorToken!,
                Code = "000000"
            });
            await badAttempt.Should().ThrowAsync<UnauthorizedAccessException>();
        }

        Func<Task> sixthWithValidRecovery = () => authService.VerifyTwoFactorLoginAsync(new TwoFactorVerifyLoginRequestDto
        {
            TwoFactorToken = login1.TwoFactorToken!,
            Code = recoveryCodes[0]
        });
        await sixthWithValidRecovery.Should().ThrowAsync<UnauthorizedAccessException>();

        // 2. Fresh challenge token succeeds once with recovery code, then cannot be reused
        var login2 = await authService.LoginAsync(new LoginDto { Email = admin.Email, Password = "AdminPassword123!" });
        var verified = await authService.VerifyTwoFactorLoginAsync(new TwoFactorVerifyLoginRequestDto
        {
            TwoFactorToken = login2.TwoFactorToken!,
            Code = recoveryCodes[0]
        });
        verified.Token.Should().NotBeNullOrWhiteSpace();

        Func<Task> replayChallenge = () => authService.VerifyTwoFactorLoginAsync(new TwoFactorVerifyLoginRequestDto
        {
            TwoFactorToken = login2.TwoFactorToken!,
            Code = recoveryCodes[1]
        });
        await replayChallenge.Should().ThrowAsync<UnauthorizedAccessException>();
    }

    [Fact]
    public async Task TotpCode_CannotBeReplayedWithinSameTimeStep()
    {
        await using var db = CreateDbContext();
        var config = CreateConfig();
        var authService = new AuthService(db, new TokenService(config), config);
        var (admin, plainSecret, _) = await CreateAdminWith2FaAsync(db, authService);

        // Compute code for next step (+1 drift step) so it wasn't already used by ConfirmTwoFactorAsync
        var nextStep = (DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 30) + 1;
        var nextStepCode = TotpHelper.ComputeTotp(TotpHelper.Base32Decode(plainSecret), nextStep);

        var login1 = await authService.LoginAsync(new LoginDto { Email = admin.Email, Password = "AdminPassword123!" });
        var ok = await authService.VerifyTwoFactorLoginAsync(new TwoFactorVerifyLoginRequestDto
        {
            TwoFactorToken = login1.TwoFactorToken!,
            Code = nextStepCode
        });
        ok.Token.Should().NotBeNullOrWhiteSpace();

        // Replaying the exact same 6-digit TOTP code on a new login challenge must fail
        var login2 = await authService.LoginAsync(new LoginDto { Email = admin.Email, Password = "AdminPassword123!" });
        Func<Task> replay = () => authService.VerifyTwoFactorLoginAsync(new TwoFactorVerifyLoginRequestDto
        {
            TwoFactorToken = login2.TwoFactorToken!,
            Code = nextStepCode
        });
        await replay.Should().ThrowAsync<UnauthorizedAccessException>();
    }

    [Fact]
    public async Task SuspendedUserWith2FA_IsRejectedBeforeIssuingChallengeToken()
    {
        await using var db = CreateDbContext();
        var config = CreateConfig();
        var authService = new AuthService(db, new TokenService(config), config);
        var (admin, _, _) = await CreateAdminWith2FaAsync(db, authService);

        admin.IsSuspended = true;
        admin.SuspensionReason = "Security lock";
        await db.SaveChangesAsync();

        Func<Task> act = () => authService.LoginAsync(new LoginDto
        {
            Email = admin.Email,
            Password = "AdminPassword123!"
        });
        await act.Should().ThrowAsync<UnauthorizedAccessException>();
    }
}

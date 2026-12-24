using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Elearning.API.Controllers;

/// <summary>
/// Endpoints for student and instructor registration, JWT login, and Google sign-in.
/// Protected against brute-force and credential stuffing via rate limiting.
/// </summary>
[EnableRateLimiting("auth-policy")]
public class AuthController : BaseApiController
{
    private readonly IAuthService _authService;
    private readonly IConfiguration _configuration;

    public AuthController(IAuthService authService, IConfiguration configuration)
    {
        _authService = authService;
        _configuration = configuration;
    }

    /// <summary>
    /// Retrieve public authentication configuration (Google OAuth Client ID, feature flags).
    /// </summary>
    [HttpGet("config")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public IActionResult GetAuthConfig()
    {
        var googleClientId = _configuration["Google:ClientId"] ?? string.Empty;
        return Ok(new
        {
            googleClientId = googleClientId.Trim(),
            isGoogleAuthEnabled = !string.IsNullOrWhiteSpace(googleClientId)
        });
    }

    /// <summary>
    /// Validate a referral code and return public validation metadata without exposing PII.
    /// </summary>
    [HttpGet("referral/{code}")]
    [ProducesResponseType(typeof(ReferralValidationDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> ValidateReferralCode(string code)
    {
        var result = await _authService.ValidateReferralCodeAsync(code);
        return Ok(result);
    }

    /// <summary>
    /// Register a new student or instructor account.
    /// </summary>
    [HttpPost("register")]
    [ProducesResponseType(typeof(AuthResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Register([FromBody] RegisterDto dto)
    {
        if (dto.Role == Elearning.Domain.Enums.UserRole.Admin || (int)dto.Role > 1 || (int)dto.Role < 0)
        {
            return BadRequest(new { message = "Direct registration as Administrator is strictly prohibited. Administrator accounts can only be provisioned via database seed or by an existing Administrator from the Admin panel." });
        }

        try
        {
            var (deviceId, userAgent, ipAddress) = Elearning.API.Security.HttpRequestContextHelper.Extract(HttpContext);
            var response = await _authService.RegisterAsync(dto, deviceId, userAgent, ipAddress);
            Elearning.API.Security.AuthCookieHelper.AppendAuthCookie(Response, Request, response.Token);
            return Ok(response);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Authenticate user credentials and retrieve a JWT bearer token.
    /// </summary>
    [HttpPost("login")]
    [ProducesResponseType(typeof(AuthResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        try
        {
            var (deviceId, userAgent, ipAddress) = Elearning.API.Security.HttpRequestContextHelper.Extract(HttpContext);
            var response = await _authService.LoginAsync(dto, deviceId, userAgent, ipAddress);
            if (!string.IsNullOrWhiteSpace(response.Token))
            {
                Elearning.API.Security.AuthCookieHelper.AppendAuthCookie(Response, Request, response.Token);
            }
            return Ok(response);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Unauthorized(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Authenticate or register with verified Google OAuth ID Token (GoogleJsonWebSignature).
    /// </summary>
    [HttpPost("google")]
    [ProducesResponseType(typeof(AuthResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GoogleAuth([FromBody] GoogleAuthDto dto)
    {
        if (dto.Role == Elearning.Domain.Enums.UserRole.Admin || (int)dto.Role > 1 || (int)dto.Role < 0)
        {
            return BadRequest(new { message = "Direct registration as Administrator is strictly prohibited." });
        }

        try
        {
            var (deviceId, userAgent, ipAddress) = Elearning.API.Security.HttpRequestContextHelper.Extract(HttpContext);
            var response = await _authService.GoogleAuthAsync(dto, deviceId, userAgent, ipAddress);
            if (!string.IsNullOrWhiteSpace(response.Token))
            {
                Elearning.API.Security.AuthCookieHelper.AppendAuthCookie(Response, Request, response.Token);
            }
            return Ok(response);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Unauthorized(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception)
        {
            return BadRequest(new { message = "Google-ით ავტორიზაცია ვერ განხორციელდა. გთხოვთ სცადოთ ხელახლა." });
        }
    }

    /// <summary>
    /// Request a password reset email. Returns 404 if the email is not registered.
    /// </summary>
    [HttpPost("forgot-password")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordDto dto)
    {
        try
        {
            await _authService.ForgotPasswordAsync(dto);
            return Ok(new { message = "აღდგენის ბმული გამოგზავნილია მეილზე." });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Restores a deactivated account within its 7-day deletion grace period using a signed restore token.
    /// </summary>
    [HttpPost("restore-account")]
    [ProducesResponseType(typeof(AuthResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> RestoreAccount([FromBody] RestoreAccountRequestDto dto)
    {
        try
        {
            var (deviceId, userAgent, ipAddress) = Elearning.API.Security.HttpRequestContextHelper.Extract(HttpContext);
            var response = await _authService.RestoreAccountAsync(dto, deviceId, userAgent, ipAddress);
            Elearning.API.Security.AuthCookieHelper.AppendAuthCookie(Response, Request, response.Token);
            return Ok(response);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Unauthorized(new { message = ex.Message });
        }
        catch (Exception ex) when (ex is InvalidOperationException or ArgumentException)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Reset password using a valid, unexpired one-time cryptographic token.
    /// </summary>
    [HttpPost("reset-password")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto dto)
    {
        try
        {
            await _authService.ResetPasswordAsync(dto);
            return Ok(new { message = "პაროლი წარმატებით შეიცვალა." });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Verify a newly registered user's email address using the one-time token and return a JWT session.
    /// </summary>
    [HttpPost("verify-email")]
    [ProducesResponseType(typeof(AuthResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> VerifyEmail([FromBody] VerifyEmailDto dto)
    {
        try
        {
            var response = await _authService.VerifyEmailAsync(dto);
            Elearning.API.Security.AuthCookieHelper.AppendAuthCookie(Response, Request, response.Token);
            return Ok(response);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Resend an email verification link. Anti-enumeration: always returns 200 OK.
    /// </summary>
    [HttpPost("resend-verification")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> ResendVerification([FromBody] ResendVerificationEmailDto dto)
    {
        await _authService.ResendVerificationEmailAsync(dto);
        return Ok(new { message = "თუ ელ-ფოსტა რეგისტრირებულია და ჯერ არ არის დადასტურებული, ახალი ბმული გაგზავნილია." });
    }

    /// <summary>
    /// Complete login step 2 by verifying a 6-digit TOTP code or single-use recovery code.
    /// </summary>
    [HttpPost("2fa/verify-login")]
    [ProducesResponseType(typeof(AuthResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> VerifyTwoFactorLogin([FromBody] TwoFactorVerifyLoginRequestDto dto)
    {
        try
        {
            var (deviceId, userAgent, ipAddress) = Elearning.API.Security.HttpRequestContextHelper.Extract(HttpContext);
            var response = await _authService.VerifyTwoFactorLoginAsync(dto, deviceId, userAgent, ipAddress);
            if (!string.IsNullOrWhiteSpace(response.Token))
            {
                Elearning.API.Security.AuthCookieHelper.AppendAuthCookie(Response, Request, response.Token);
            }
            return Ok(response);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Unauthorized(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Start TOTP 2FA setup by generating a new secret and otpauth URI for QR scanning.
    /// </summary>
    [Microsoft.AspNetCore.Authorization.Authorize]
    [HttpPost("2fa/setup")]
    [ProducesResponseType(typeof(TwoFactorSetupResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> SetupTwoFactor()
    {
        try
        {
            var userId = CurrentUserId;
            if (!userId.HasValue) return Unauthorized();
            var result = await _authService.SetupTwoFactorAsync(userId.Value);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Confirm TOTP 2FA setup with a 6-digit code and return 8 one-time recovery codes.
    /// </summary>
    [Microsoft.AspNetCore.Authorization.Authorize]
    [HttpPost("2fa/confirm")]
    [ProducesResponseType(typeof(TwoFactorConfirmResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> ConfirmTwoFactor([FromBody] TwoFactorConfirmRequestDto dto)
    {
        try
        {
            var userId = CurrentUserId;
            if (!userId.HasValue) return Unauthorized();
            var result = await _authService.ConfirmTwoFactorAsync(userId.Value, dto);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Disable TOTP 2FA after verifying current 2FA/recovery code (and password if provided).
    /// </summary>
    [Microsoft.AspNetCore.Authorization.Authorize]
    [HttpPost("2fa/disable")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> DisableTwoFactor([FromBody] TwoFactorDisableRequestDto dto)
    {
        try
        {
            var userId = CurrentUserId;
            if (!userId.HasValue) return Unauthorized();
            await _authService.DisableTwoFactorAsync(userId.Value, dto);
            return Ok(new { message = "ორფაქტორიანი ავთენტიფიკაცია გამორთულია." });
        }
        catch (UnauthorizedAccessException ex)
        {
            return Unauthorized(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Regenerate 8 new single-use recovery codes after verifying a current 2FA code.
    /// </summary>
    [Microsoft.AspNetCore.Authorization.Authorize]
    [HttpPost("2fa/recovery-codes")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> RegenerateRecoveryCodes([FromBody] TwoFactorConfirmRequestDto dto)
    {
        try
        {
            var userId = CurrentUserId;
            if (!userId.HasValue) return Unauthorized();
            var codes = await _authService.RegenerateRecoveryCodesAsync(userId.Value, dto);
            return Ok(new { recoveryCodes = codes });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Clear the HttpOnly session cookie on logout.
    /// </summary>
    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public IActionResult Logout()
    {
        Elearning.API.Security.AuthCookieHelper.ClearAuthCookie(Response, Request);
        return Ok(new { message = "გასვლა წარმატებით შესრულდა." });
    }
}

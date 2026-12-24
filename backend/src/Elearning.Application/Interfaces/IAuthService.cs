using Elearning.Application.DTOs;

namespace Elearning.Application.Interfaces;

/// <summary>
/// Service managing user authentication, registration, profile operations, and instructor profiles.
/// </summary>
public interface IAuthService
{
    Task<AuthResponseDto> RegisterAsync(RegisterDto dto, string? deviceId = null, string? userAgent = null, string? ipAddress = null);
    Task<AuthResponseDto> LoginAsync(LoginDto dto, string? deviceId = null, string? userAgent = null, string? ipAddress = null);
    Task<AuthResponseDto> GoogleAuthAsync(GoogleAuthDto dto, string? deviceId = null, string? userAgent = null, string? ipAddress = null);
    Task<UserProfileDto> GetProfileAsync(Guid userId);
    Task<UserProfileDto> UpdateProfileAsync(Guid userId, UpdateProfileDto dto);
    Task<UserProfileDto> SaveOnboardingAsync(Guid userId, OnboardingLearningProfileDto dto);
    Task<InstructorPublicProfileDto> GetInstructorPublicProfileAsync(string idOrName, Guid? viewerUserId = null);
    Task<InstructorReviewDto> AddOrUpdateInstructorReviewAsync(Guid studentUserId, string instructorIdOrName, CreateInstructorReviewDto dto);
    Task ForgotPasswordAsync(ForgotPasswordDto dto);
    Task ResetPasswordAsync(ResetPasswordDto dto);
    Task<AuthResponseDto> VerifyEmailAsync(VerifyEmailDto dto);
    Task ResendVerificationEmailAsync(ResendVerificationEmailDto dto);
    Task<ReferralValidationDto> ValidateReferralCodeAsync(string code);
    Task<TwoFactorSetupResponseDto> SetupTwoFactorAsync(Guid userId);
    Task<TwoFactorConfirmResponseDto> ConfirmTwoFactorAsync(Guid userId, TwoFactorConfirmRequestDto dto);
    Task DisableTwoFactorAsync(Guid userId, TwoFactorDisableRequestDto dto);
    Task<List<string>> RegenerateRecoveryCodesAsync(Guid userId, TwoFactorConfirmRequestDto dto);
    Task<AuthResponseDto> VerifyTwoFactorLoginAsync(TwoFactorVerifyLoginRequestDto dto, string? deviceId = null, string? userAgent = null, string? ipAddress = null);
    Task<SessionRevokeResponseDto> LogoutAllDevicesAsync(Guid userId, string? keepDeviceId = null, string? ipAddress = null, string? userAgent = null);
    Task<object> ExportUserDataAsync(Guid userId);
    Task DeleteAccountAsync(Guid userId, DeleteAccountDto dto);
    Task<AuthResponseDto> RestoreAccountAsync(RestoreAccountRequestDto dto, string? deviceId = null, string? userAgent = null, string? ipAddress = null);
    Task<int> PurgeExpiredDeletedAccountsAsync(CancellationToken ct = default);
}

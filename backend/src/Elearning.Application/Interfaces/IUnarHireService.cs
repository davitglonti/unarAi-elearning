using System.Net.WebSockets;
using Elearning.Application.DTOs;

namespace Elearning.Application.Interfaces;

/// <summary>
/// Manages adaptive UnarHire AI voice interviews, server-side Gemini Live WebSocket relay,
/// objective Readiness Scorecards, and Opt-in UnarPass / AI CV profiles.
/// </summary>
public interface IUnarHireService
{
    Task<UnarHireConfigDto> GetConfigAsync();
    Task<UnarHireConfigDto> UpdateAdminConfigAsync(UpdateUnarHireAdminConfigDto dto);
    Task<UnarHireHubDto> GetHubAsync(Guid userId);
    Task<StartUnarHireInterviewResponseDto> StartInterviewAsync(Guid userId, StartUnarHireInterviewDto dto);
    Task HandleLiveWebSocketAsync(Guid interviewId, string? wsTicket, Guid? authenticatedUserId, WebSocket clientSocket, CancellationToken cancellationToken);
    Task<UnarHireInterviewDetailDto> CompleteInterviewAsync(Guid userId, Guid interviewId);
    Task<UnarHireInterviewDetailDto> GetInterviewDetailAsync(Guid userId, Guid interviewId);
    Task<UnarPassProfileDto?> GetMyPassProfileAsync(Guid userId);
    Task<List<UnarHireMatchedVacancyDto>> GetMatchingVacanciesForUserAsync(Guid userId);
    Task<bool> CanUserManageCvAsync(Guid userId);
    Task<UnarPassProfileDto> UpdatePassOptInAsync(Guid userId, UpdateUnarPassOptInDto dto);
    Task<UnarPassProfileDto> SavePassCvAsync(Guid userId, SaveUnarPassCvDto dto);
    Task<(bool Found, bool Allowed, string? DownloadFileName)> ResolveAuthorizedCvFileAsync(string fileName, Guid? viewerUserId = null, bool viewerIsAdmin = false);
    Task<UnarPassProfileDto> GetPublicPassAsync(string slug, Guid? viewerUserId = null, bool viewerIsAdmin = false);
    Task<List<UnarHireAdminCandidateDto>> GetAdminCandidatesAsync(Guid? courseId = null, int? minScore = null, string? level = null, bool? onlyOptIn = null, string? search = null);
    Task<List<UnarHireVacancyDto>> GetAdminVacanciesAsync();
    Task<UnarHireVacancyDto> CreateAdminVacancyAsync(UpsertUnarHireVacancyDto dto);
    Task<UnarHireVacancyDto> UpdateAdminVacancyAsync(Guid vacancyId, UpsertUnarHireVacancyDto dto);
    Task DeleteAdminVacancyAsync(Guid vacancyId);
    Task<List<UnarHireRankedCandidateDto>> GetRankedCandidatesForVacancyAsync(Guid vacancyId, bool onlyWithCv = false, bool onlyOptIn = false);
}

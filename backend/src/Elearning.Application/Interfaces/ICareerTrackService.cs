using Elearning.Application.DTOs;

namespace Elearning.Application.Interfaces;

public interface ICareerTrackService
{
    Task<List<CareerTrackSummaryDto>> GetPublishedTracksAsync(Guid? userId = null);
    Task<List<CareerTrackSummaryDto>> GetMyTracksAsync(Guid userId);
    Task<CareerTrackDetailDto?> GetTrackBySlugAsync(string slug, Guid? userId = null, bool allowUnpublished = false);
    Task<CareerTrackDetailDto> StartTrackAsync(Guid userId, Guid trackId);
    Task<TrackCapstoneSubmissionDto> SubmitCapstoneAsync(Guid userId, Guid trackId, SubmitTrackCapstoneDto dto);
    Task<TrackCertificateDto> ClaimTrackCertificateAsync(Guid userId, Guid trackId);
    Task<TrackCertificateDto?> VerifyTrackCertificateAsync(string identifier);

    // Admin management
    Task<List<CareerTrackDetailDto>> GetAdminTracksAsync();
    Task<CareerTrackDetailDto> CreateTrackAsync(UpsertCareerTrackDto dto);
    Task<CareerTrackDetailDto> UpdateTrackAsync(Guid trackId, UpsertCareerTrackDto dto);
    Task DeleteTrackAsync(Guid trackId);
    Task<List<TrackCapstoneSubmissionDto>> GetAdminCapstoneSubmissionsAsync();
    Task<TrackCapstoneSubmissionDto> ReviewCapstoneSubmissionAsync(Guid submissionId, ReviewTrackCapstoneDto dto);
}

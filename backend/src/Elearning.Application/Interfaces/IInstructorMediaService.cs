using Elearning.Application.DTOs;

namespace Elearning.Application.Interfaces;

public interface IInstructorMediaAnalysisQueue
{
    ValueTask EnqueueAsync(Guid assetId, CancellationToken cancellationToken = default);
    IAsyncEnumerable<Guid> ReadAllAsync(CancellationToken cancellationToken);
}

public interface IInstructorMediaService
{
    Task<CheckMediaHashResponseDto> CheckHashAsync(Guid instructorId, CheckMediaHashRequestDto dto);
    Task<InitTusUploadResponseDto> InitTusUploadAsync(Guid instructorId, InitTusUploadRequestDto dto);
    Task<InstructorMediaAssetDto> CompleteUploadAsync(Guid instructorId, Guid assetId, CompleteMediaUploadRequestDto dto);
    Task<InstructorMediaAssetDto> RegisterUploadedAsync(Guid instructorId, RegisterUploadedMediaRequestDto dto);
    Task<List<InstructorMediaAssetDto>> GetMyAssetsAsync(Guid instructorId, int limit = 50);
    Task<InstructorMediaAssetDto?> GetAssetByIdAsync(Guid instructorId, Guid assetId, bool isAdmin = false);
    Task<InstructorMediaAssetDto> RetryAnalysisAsync(Guid instructorId, Guid assetId, RetryMediaAnalysisRequestDto dto, bool isAdmin = false);
}

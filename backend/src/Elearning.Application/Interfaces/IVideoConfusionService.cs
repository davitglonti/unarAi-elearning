namespace Elearning.Application.Interfaces;

public sealed record ConfusionEventItemDto(
    int BucketStartSec,
    int RewindCount = 0,
    int PauseCount = 0,
    int AiAskCount = 0
);

public sealed record VideoConfusionBatchRequest(
    List<ConfusionEventItemDto> Events
);

public sealed record ConfusionBucketDto(
    int BucketStartSec,
    int NormalizedScore, // 0..100
    int RewindCount,
    int PauseCount,
    int AiAskCount,
    int UniqueUsersCount
);

public sealed record LessonConfusionHeatmapDto(
    Guid LessonId,
    bool IsReady,
    int MinimumUsersThreshold,
    int MaxUniqueUsers,
    List<ConfusionBucketDto> Buckets,
    List<ConfusionBucketDto> TopHotspots
);

public sealed record CourseHotspotDto(
    Guid LessonId,
    string LessonTitle,
    int BucketStartSec,
    int NormalizedScore,
    int RewindCount,
    int PauseCount,
    int AiAskCount,
    int UniqueUsersCount
);

public interface IVideoConfusionService
{
    Task RecordBatchAsync(Guid userId, Guid lessonId, VideoConfusionBatchRequest request);
    Task<LessonConfusionHeatmapDto> GetLessonHeatmapAsync(Guid lessonId, bool includeRawForInstructor = false);
    Task<List<CourseHotspotDto>> GetCourseHotspotsAsync(Guid courseId);
}

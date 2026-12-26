namespace Elearning.Application.Interfaces;

public sealed record PlaybackHeartbeatRequest(
    string SessionId,
    string? MountId = null,
    Guid? CourseId = null,
    Guid? LessonId = null,
    bool ForceTakeover = false
);

public sealed record PlaybackReleaseRequest(
    string SessionId,
    string? MountId = null
);

public sealed record PlaybackSessionResult(
    bool Allowed,
    string? Code = null,
    string? Message = null,
    int HeartbeatIntervalSeconds = 8,
    int LeaseSeconds = 25
);

public sealed record PlaybackSyncUpdateRequest(
    string SessionId,
    string? DeviceType = "web",
    string? DeviceLabel = null,
    Guid? CourseId = null,
    string? CourseTitle = null,
    Guid? LessonId = null,
    string? LessonTitle = null,
    int PositionSeconds = 0,
    int DurationSeconds = 0,
    bool IsPlaying = false,
    double PlaybackRate = 1.0,
    double Volume = 1.0,
    bool IsMuted = false,
    bool IsFullscreen = false
);

public sealed record PlaybackSyncStateDto(
    bool IsActive,
    string? SessionId,
    string? DeviceType,
    string? DeviceLabel,
    Guid? CourseId,
    string? CourseTitle,
    Guid? LessonId,
    string? LessonTitle,
    int PositionSeconds,
    int DurationSeconds,
    bool IsPlaying,
    DateTime UpdatedAtUtc,
    double PlaybackRate = 1.0,
    double Volume = 1.0,
    bool IsMuted = false,
    bool IsFullscreen = false
);

public sealed record PlaybackRemoteCommandDto(
    string Command, // play | pause | toggle | seek | seekBy | speed | volume | mute | fullscreen | prevLesson | nextLesson
    int? PositionSeconds = null,
    int? DeltaSeconds = null,
    double? Value = null,
    bool? Flag = null,
    string? TargetSessionId = null,
    string? SenderSessionId = null,
    string? SenderDeviceType = null
);

public sealed record PlaybackSnippetDto(
    string Text,
    string? Title = null,
    string? SenderSessionId = null,
    string? SenderDeviceType = null,
    DateTime? SentAtUtc = null
);

public sealed record PlaybackHandoffRequestDto(
    string TargetSessionId,
    string TargetDeviceType, // web | mobile
    string? TargetDeviceLabel = null,
    Guid? CourseId = null,
    Guid? LessonId = null,
    int? PositionSeconds = null
);

public sealed record PlaybackHandoffEventDto(
    string FromSessionId,
    string TargetSessionId,
    string TargetDeviceType,
    string? TargetDeviceLabel,
    Guid? CourseId,
    string? CourseTitle,
    Guid? LessonId,
    string? LessonTitle,
    int PositionSeconds,
    DateTime TimestampUtc
);

/// <summary>
/// Tracks active video playback leases and live Second Screen sync state per user account.
/// Enforces a single concurrent video stream while enabling Spotify Connect-style remote control and handoff.
/// </summary>
public interface IPlaybackSessionService
{
    PlaybackSessionResult Heartbeat(Guid userId, PlaybackHeartbeatRequest request);
    void Release(Guid userId, PlaybackReleaseRequest request);
    PlaybackSyncStateDto GetActiveState(Guid userId);
    PlaybackSyncStateDto UpdateSyncState(Guid userId, PlaybackSyncUpdateRequest request);
    PlaybackHandoffEventDto? RequestHandoff(Guid userId, PlaybackHandoffRequestDto request);
}

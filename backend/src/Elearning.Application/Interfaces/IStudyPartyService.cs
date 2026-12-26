namespace Elearning.Application.Interfaces;

public sealed record CreateStudyPartyRequest(Guid CourseId, Guid LessonId);

public sealed record StudyPartyMemberDto(
    Guid UserId,
    string DisplayName,
    string? AvatarUrl,
    string Role,
    bool UsedFreeGuestPass,
    DateTime JoinedAt
);

public sealed record StudyPartyMessageDto(
    Guid Id,
    Guid? UserId,
    string SenderName,
    string MessageType,
    string Content,
    int? VideoTimestampSeconds,
    DateTime SentAtUtc
);

public sealed record StudyPartyGuestQuotaDto(
    int UsedThisMonth,
    int LimitPerMonth,
    int RemainingThisMonth,
    bool HasProAccess
);

public sealed record StudyPartyRoomDto(
    Guid Id,
    string Code,
    Guid HostUserId,
    string HostName,
    Guid CourseId,
    string CourseTitle,
    Guid LessonId,
    string LessonTitle,
    int MaxParticipants,
    bool IsActive,
    DateTime ExpiresAt,
    int LastPositionSeconds,
    bool LastIsPlaying,
    double LastPlaybackRate,
    DateTime? LastSyncAtUtc,
    bool IsCurrentUserHost,
    int GuestPassesUsedThisMonth,
    int GuestPassesLimitPerMonth,
    bool CurrentUserHasFullAccess,
    List<StudyPartyMemberDto> Members,
    List<StudyPartyMessageDto> Messages
);

public sealed record StudyPartySyncUpdateRequest(
    int PositionSeconds,
    bool IsPlaying,
    double PlaybackRate = 1.0,
    string EventType = "heartbeat" // play | pause | seek | rate | heartbeat
);

public sealed record StudyPartySyncStateDto(
    string Code,
    int PositionSeconds,
    bool IsPlaying,
    double PlaybackRate,
    Guid ActorUserId,
    string ActorName,
    string EventType,
    DateTime ServerTimestampUtc
);

public sealed record StudyPartyChatRequest(string Content, int? VideoTimestampSeconds = null);

public sealed record StudyPartyAiRequest(string Prompt, int? VideoTimestampSeconds = null);

public sealed record StudyPartyReactionRequest(string Emoji);

public sealed record StudyPartyReactionDto(
    string Code,
    Guid UserId,
    string SenderName,
    string Emoji,
    DateTime SentAtUtc
);

public sealed record StudyPartyAiExchangeDto(
    StudyPartyMessageDto Question,
    StudyPartyMessageDto Answer
);

public sealed class StudyPartyException : Exception
{
    public string Code { get; }
    public int StatusCode { get; }

    public StudyPartyException(string code, string message, int statusCode = 400) : base(message)
    {
        Code = code;
        StatusCode = statusCode;
    }
}

public interface IStudyPartyService
{
    Task<StudyPartyRoomDto> CreateRoomAsync(Guid userId, CreateStudyPartyRequest request);
    Task<StudyPartyRoomDto> JoinOrGetRoomAsync(Guid userId, string code);
    Task<StudyPartyGuestQuotaDto> GetGuestQuotaAsync(Guid userId);
    Task<SignedVideoPlaybackDto> GetRoomSignedPlaybackAsync(Guid userId, string code);
    Task<StudyPartySyncStateDto> UpdateSyncStateAsync(Guid userId, string code, StudyPartySyncUpdateRequest request);
    Task<StudyPartyMessageDto> AddChatMessageAsync(Guid userId, string code, StudyPartyChatRequest request);
    Task<StudyPartyAiExchangeDto> AskSharedAiAsync(Guid userId, string code, StudyPartyAiRequest request);
    Task<StudyPartyMemberDto?> GetMemberAsync(Guid userId, string code);
    Task CloseRoomAsync(Guid userId, string code);
}

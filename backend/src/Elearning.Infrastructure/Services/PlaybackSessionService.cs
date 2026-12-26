using Elearning.Application.Interfaces;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// In-memory single-stream concurrency guard per user account.
/// Allows seamless lesson switching within the same browser tab (same SessionId)
/// while blocking simultaneous video playback from a second device or browser tab.
/// </summary>
public class PlaybackSessionService : IPlaybackSessionService
{
    private const int DefaultHeartbeatIntervalSeconds = 8;
    private const int DefaultLeaseSeconds = 25;
    private static readonly TimeSpan LeaseDuration = TimeSpan.FromSeconds(DefaultLeaseSeconds);

    private sealed record ActiveLease(
        string SessionId,
        string? MountId,
        Guid? CourseId,
        Guid? LessonId,
        DateTime LastSeenUtc
    );

    private sealed record ActiveSyncState(
        string SessionId,
        string DeviceType,
        string DeviceLabel,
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

    private readonly object _sync = new();
    private readonly Dictionary<Guid, ActiveLease> _leases = new();
    private readonly Dictionary<Guid, ActiveSyncState> _syncStates = new();
    private readonly Func<DateTime> _utcNow;

    public PlaybackSessionService() : this(() => DateTime.UtcNow)
    {
    }

    public PlaybackSessionService(Func<DateTime> utcNow)
    {
        _utcNow = utcNow;
    }

    public PlaybackSessionResult Heartbeat(Guid userId, PlaybackHeartbeatRequest request)
    {
        var sessionId = (request.SessionId ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new PlaybackSessionResult(
                Allowed: false,
                Code: "INVALID_SESSION",
                Message: "სესიის იდენტიფიკატორი ვერ მოიძებნა.",
                HeartbeatIntervalSeconds: DefaultHeartbeatIntervalSeconds,
                LeaseSeconds: DefaultLeaseSeconds);
        }

        var now = _utcNow();
        lock (_sync)
        {
            PruneExpiredLocked(now);

            if (_leases.TryGetValue(userId, out var existing))
            {
                var isActive = (now - existing.LastSeenUtc) <= LeaseDuration;
                var isDifferentSession = !string.Equals(existing.SessionId, sessionId, StringComparison.Ordinal);

                if (isActive && isDifferentSession && !request.ForceTakeover)
                {
                    return new PlaybackSessionResult(
                        Allowed: false,
                        Code: "CONCURRENT_PLAYBACK",
                        Message: "ერთდროულად ვიდეოს ყურება დაშვებულია მხოლოდ 1 მოწყობილობიდან.",
                        HeartbeatIntervalSeconds: DefaultHeartbeatIntervalSeconds,
                        LeaseSeconds: DefaultLeaseSeconds);
                }
            }

            _leases[userId] = new ActiveLease(
                SessionId: sessionId,
                MountId: string.IsNullOrWhiteSpace(request.MountId) ? null : request.MountId.Trim(),
                CourseId: request.CourseId,
                LessonId: request.LessonId,
                LastSeenUtc: now);

            return new PlaybackSessionResult(
                Allowed: true,
                Code: null,
                Message: null,
                HeartbeatIntervalSeconds: DefaultHeartbeatIntervalSeconds,
                LeaseSeconds: DefaultLeaseSeconds);
        }
    }

    public void Release(Guid userId, PlaybackReleaseRequest request)
    {
        var sessionId = (request.SessionId ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(sessionId)) return;

        var mountId = string.IsNullOrWhiteSpace(request.MountId) ? null : request.MountId.Trim();

        lock (_sync)
        {
            if (!_leases.TryGetValue(userId, out var existing)) return;
            if (!string.Equals(existing.SessionId, sessionId, StringComparison.Ordinal)) return;

            // If MountId is specified and a newer mount on the same tab has already taken over,
            // do not accidentally release the newer mount's lease.
            if (mountId != null &&
                existing.MountId != null &&
                !string.Equals(existing.MountId, mountId, StringComparison.Ordinal))
            {
                return;
            }

            _leases.Remove(userId);
            if (_syncStates.TryGetValue(userId, out var syncState) &&
                string.Equals(syncState.SessionId, sessionId, StringComparison.Ordinal))
            {
                _syncStates.Remove(userId);
            }
        }
    }

    public PlaybackSyncStateDto GetActiveState(Guid userId)
    {
        var now = _utcNow();
        lock (_sync)
        {
            if (_syncStates.TryGetValue(userId, out var state) &&
                (now - state.UpdatedAtUtc) <= LeaseDuration)
            {
                return ToDto(state, isActive: true);
            }

            if (_leases.TryGetValue(userId, out var lease) &&
                (now - lease.LastSeenUtc) <= LeaseDuration)
            {
                var isMobile = lease.SessionId.StartsWith("mobile_", StringComparison.OrdinalIgnoreCase);
                return new PlaybackSyncStateDto(
                    IsActive: true,
                    SessionId: lease.SessionId,
                    DeviceType: isMobile ? "mobile" : "web",
                    DeviceLabel: isMobile ? "მობილური აპი" : "კომპიუტერი / ბრაუზერი",
                    CourseId: lease.CourseId,
                    CourseTitle: null,
                    LessonId: lease.LessonId,
                    LessonTitle: null,
                    PositionSeconds: 0,
                    DurationSeconds: 0,
                    IsPlaying: true,
                    UpdatedAtUtc: lease.LastSeenUtc);
            }

            return new PlaybackSyncStateDto(
                IsActive: false,
                SessionId: null,
                DeviceType: null,
                DeviceLabel: null,
                CourseId: null,
                CourseTitle: null,
                LessonId: null,
                LessonTitle: null,
                PositionSeconds: 0,
                DurationSeconds: 0,
                IsPlaying: false,
                UpdatedAtUtc: now);
        }
    }

    public PlaybackSyncStateDto UpdateSyncState(Guid userId, PlaybackSyncUpdateRequest request)
    {
        var sessionId = (request.SessionId ?? string.Empty).Trim();
        var now = _utcNow();
        if (string.IsNullOrEmpty(sessionId))
        {
            return GetActiveState(userId);
        }

        var normalizedDevice = string.Equals(request.DeviceType, "mobile", StringComparison.OrdinalIgnoreCase)
            ? "mobile"
            : "web";
        var label = !string.IsNullOrWhiteSpace(request.DeviceLabel)
            ? request.DeviceLabel.Trim()
            : normalizedDevice == "mobile" ? "მობილური აპი" : "კომპიუტერი / ბრაუზერი";

        lock (_sync)
        {
            PruneExpiredLocked(now);

            // Preserve metadata if a partial sync update arrives from the same active session
            _syncStates.TryGetValue(userId, out var prev);
            var sameSession = prev != null && string.Equals(prev.SessionId, sessionId, StringComparison.Ordinal);

            var next = new ActiveSyncState(
                SessionId: sessionId,
                DeviceType: normalizedDevice,
                DeviceLabel: label,
                CourseId: request.CourseId ?? (sameSession ? prev!.CourseId : null),
                CourseTitle: !string.IsNullOrWhiteSpace(request.CourseTitle) ? request.CourseTitle.Trim() : (sameSession ? prev!.CourseTitle : null),
                LessonId: request.LessonId ?? (sameSession ? prev!.LessonId : null),
                LessonTitle: !string.IsNullOrWhiteSpace(request.LessonTitle) ? request.LessonTitle.Trim() : (sameSession ? prev!.LessonTitle : null),
                PositionSeconds: Math.Max(0, request.PositionSeconds),
                DurationSeconds: Math.Max(0, request.DurationSeconds),
                IsPlaying: request.IsPlaying,
                UpdatedAtUtc: now,
                PlaybackRate: Math.Clamp(request.PlaybackRate <= 0 ? 1.0 : request.PlaybackRate, 0.5, 3.0),
                Volume: Math.Clamp(request.Volume, 0.0, 1.0),
                IsMuted: request.IsMuted,
                IsFullscreen: request.IsFullscreen);

            _syncStates[userId] = next;
            return ToDto(next, isActive: true);
        }
    }

    public PlaybackHandoffEventDto? RequestHandoff(Guid userId, PlaybackHandoffRequestDto request)
    {
        var targetSessionId = (request.TargetSessionId ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(targetSessionId)) return null;

        var now = _utcNow();
        lock (_sync)
        {
            _syncStates.TryGetValue(userId, out var prev);
            _leases.TryGetValue(userId, out var lease);

            var fromSessionId = prev?.SessionId ?? lease?.SessionId ?? string.Empty;
            var courseId = request.CourseId ?? prev?.CourseId ?? lease?.CourseId;
            var lessonId = request.LessonId ?? prev?.LessonId ?? lease?.LessonId;
            var pos = Math.Max(0, request.PositionSeconds ?? prev?.PositionSeconds ?? 0);
            var targetType = string.Equals(request.TargetDeviceType, "mobile", StringComparison.OrdinalIgnoreCase)
                ? "mobile"
                : "web";
            var targetLabel = !string.IsNullOrWhiteSpace(request.TargetDeviceLabel)
                ? request.TargetDeviceLabel.Trim()
                : targetType == "mobile" ? "მობილური აპი" : "კომპიუტერი / ბრაუზერი";

            // Immediately transfer lease ownership to the target session so it starts smoothly without a block
            _leases[userId] = new ActiveLease(
                SessionId: targetSessionId,
                MountId: null,
                CourseId: courseId,
                LessonId: lessonId,
                LastSeenUtc: now);

            _syncStates[userId] = new ActiveSyncState(
                SessionId: targetSessionId,
                DeviceType: targetType,
                DeviceLabel: targetLabel,
                CourseId: courseId,
                CourseTitle: prev?.CourseTitle,
                LessonId: lessonId,
                LessonTitle: prev?.LessonTitle,
                PositionSeconds: pos,
                DurationSeconds: prev?.DurationSeconds ?? 0,
                IsPlaying: true,
                UpdatedAtUtc: now,
                PlaybackRate: prev?.PlaybackRate ?? 1.0,
                Volume: prev?.Volume ?? 1.0,
                IsMuted: prev?.IsMuted ?? false,
                IsFullscreen: false);

            return new PlaybackHandoffEventDto(
                FromSessionId: fromSessionId,
                TargetSessionId: targetSessionId,
                TargetDeviceType: targetType,
                TargetDeviceLabel: targetLabel,
                CourseId: courseId,
                CourseTitle: prev?.CourseTitle,
                LessonId: lessonId,
                LessonTitle: prev?.LessonTitle,
                PositionSeconds: pos,
                TimestampUtc: now);
        }
    }

    private static PlaybackSyncStateDto ToDto(ActiveSyncState state, bool isActive) =>
        new(
            IsActive: isActive,
            SessionId: state.SessionId,
            DeviceType: state.DeviceType,
            DeviceLabel: state.DeviceLabel,
            CourseId: state.CourseId,
            CourseTitle: state.CourseTitle,
            LessonId: state.LessonId,
            LessonTitle: state.LessonTitle,
            PositionSeconds: state.PositionSeconds,
            DurationSeconds: state.DurationSeconds,
            IsPlaying: state.IsPlaying,
            UpdatedAtUtc: state.UpdatedAtUtc,
            PlaybackRate: state.PlaybackRate,
            Volume: state.Volume,
            IsMuted: state.IsMuted,
            IsFullscreen: state.IsFullscreen);

    private void PruneExpiredLocked(DateTime now)
    {
        if (_leases.Count < 100 && _syncStates.Count < 100) return;

        var expiredLeases = new List<Guid>();
        foreach (var kvp in _leases)
        {
            if ((now - kvp.Value.LastSeenUtc) > LeaseDuration)
            {
                expiredLeases.Add(kvp.Key);
            }
        }
        foreach (var key in expiredLeases)
        {
            _leases.Remove(key);
        }

        var expiredSync = new List<Guid>();
        foreach (var kvp in _syncStates)
        {
            if ((now - kvp.Value.UpdatedAtUtc) > LeaseDuration)
            {
                expiredSync.Add(kvp.Key);
            }
        }
        foreach (var key in expiredSync)
        {
            _syncStates.Remove(key);
        }
    }
}

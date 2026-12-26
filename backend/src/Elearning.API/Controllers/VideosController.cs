using Elearning.API.Hubs;
using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;

namespace Elearning.API.Controllers;

/// <summary>
/// Endpoints for delivering DRM tokenized video playback URLs.
/// Generates short-lived SHA-256 signed HLS, MP4, and iframe embed streams.
/// </summary>
[Authorize]
[ApiController]
[Route("api/videos")]
public class VideosController : BaseApiController
{
    private readonly IVideoService _videoService;
    private readonly IPlaybackSessionService _playbackSessionService;
    private readonly IDeviceSecurityService? _deviceSecurityService;
    private readonly IHubContext<PlaybackSyncHub>? _hubContext;

    public VideosController(
        IVideoService videoService,
        IPlaybackSessionService playbackSessionService,
        IDeviceSecurityService? deviceSecurityService = null,
        IHubContext<PlaybackSyncHub>? hubContext = null)
    {
        _videoService = videoService;
        _playbackSessionService = playbackSessionService;
        _deviceSecurityService = deviceSecurityService;
        _hubContext = hubContext;
    }

    /// <summary>
    /// Retrieve a time-limited (2-hour TTL) SHA-256 signed DRM playback token for a course lesson video.
    /// Access is strictly validated against course enrollment, active subscription, course authorship, or free preview.
    /// </summary>
    [HttpGet("{videoGuid}/signed-playback")]
    [ProducesResponseType(typeof(SignedVideoPlaybackDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetSignedPlayback(string videoGuid, [FromQuery] Guid? courseId = null)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();

        try
        {
            var signedPlayback = await _videoService.GetAuthorizedPlaybackAsync(CurrentUserId.Value, videoGuid, courseId);
            return Ok(signedPlayback);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                error = "Forbidden",
                message = ex.Message
            });
        }
    }

    /// <summary>
    /// Acquires or renews the single active video playback lease for the authenticated user.
    /// Returns Allowed=false when another device or browser tab is already watching.
    /// </summary>
    [HttpPost("playback-session/heartbeat")]
    [ProducesResponseType(typeof(PlaybackSessionResult), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> HeartbeatPlaybackSession([FromBody] PlaybackHeartbeatRequest request)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        if (request == null) return BadRequest(new { message = "Invalid playback session request." });

        var result = _playbackSessionService.Heartbeat(CurrentUserId.Value, request);

        if (_deviceSecurityService != null)
        {
            var (deviceId, userAgent, ipAddress) = Elearning.API.Security.HttpRequestContextHelper.Extract(HttpContext);
            if (!result.Allowed && string.Equals(result.Code, "CONCURRENT_PLAYBACK", StringComparison.Ordinal))
            {
                await _deviceSecurityService.LogSecurityEventAsync(
                    CurrentUserId.Value,
                    "CONCURRENT_PLAYBACK_BLOCKED",
                    deviceId,
                    userAgent,
                    ipAddress,
                    $"CourseId={request.CourseId}, LessonId={request.LessonId}",
                    TimeSpan.FromMinutes(2));
            }
            else if (result.Allowed && request.ForceTakeover)
            {
                await _deviceSecurityService.LogSecurityEventAsync(
                    CurrentUserId.Value,
                    "PLAYBACK_TAKEOVER",
                    deviceId,
                    userAgent,
                    ipAddress,
                    $"CourseId={request.CourseId}, LessonId={request.LessonId}",
                    TimeSpan.FromSeconds(15));
            }
        }

        return Ok(result);
    }

    /// <summary>
    /// Releases the active video playback lease when the player closes or unmounts.
    /// </summary>
    [HttpPost("playback-session/release")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ReleasePlaybackSession([FromBody] PlaybackReleaseRequest request)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        if (request != null)
        {
            _playbackSessionService.Release(CurrentUserId.Value, request);
            if (_hubContext != null)
            {
                var state = _playbackSessionService.GetActiveState(CurrentUserId.Value);
                await _hubContext.Clients.Group(PlaybackSyncHub.UserGroupName(CurrentUserId.Value))
                    .SendAsync("PlaybackStateUpdated", state);
            }
        }

        return NoContent();
    }

    /// <summary>
    /// Returns the authenticated user's currently active video playback state for Second Screen companion mode.
    /// </summary>
    [HttpGet("playback-session/state")]
    [ProducesResponseType(typeof(PlaybackSyncStateDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public IActionResult GetPlaybackSyncState()
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        return Ok(_playbackSessionService.GetActiveState(CurrentUserId.Value));
    }

    /// <summary>
    /// Updates live playback position/metadata and broadcasts it to connected Second Screen devices via SignalR.
    /// </summary>
    [HttpPost("playback-session/sync")]
    [ProducesResponseType(typeof(PlaybackSyncStateDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> UpdatePlaybackSyncState([FromBody] PlaybackSyncUpdateRequest request)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        if (request == null) return BadRequest(new { message = "Invalid sync request." });

        var updated = _playbackSessionService.UpdateSyncState(CurrentUserId.Value, request);
        if (_hubContext != null)
        {
            await _hubContext.Clients.Group(PlaybackSyncHub.UserGroupName(CurrentUserId.Value))
                .SendAsync("PlaybackStateUpdated", updated);
        }
        return Ok(updated);
    }

    /// <summary>
    /// Sends a remote playback command (play, pause, toggle, seek, seekBy) to the user's active player via SignalR.
    /// </summary>
    [HttpPost("playback-session/command")]
    [ProducesResponseType(StatusCodes.Status202Accepted)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> SendRemotePlaybackCommand([FromBody] PlaybackRemoteCommandDto command)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        if (command == null || string.IsNullOrWhiteSpace(command.Command))
            return BadRequest(new { message = "Invalid command." });

        if (_hubContext != null)
        {
            await _hubContext.Clients.Group(PlaybackSyncHub.UserGroupName(CurrentUserId.Value))
                .SendAsync("RemoteCommandReceived", command);
        }
        return Accepted();
    }

    /// <summary>
    /// Transfers active playback ownership from one device to another at the exact timestamp (Spotify Connect handoff).
    /// </summary>
    [HttpPost("playback-session/handoff")]
    [ProducesResponseType(typeof(PlaybackHandoffEventDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> RequestPlaybackHandoff([FromBody] PlaybackHandoffRequestDto request)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        if (request == null || string.IsNullOrWhiteSpace(request.TargetSessionId))
            return BadRequest(new { message = "Invalid handoff request." });

        var handoff = _playbackSessionService.RequestHandoff(CurrentUserId.Value, request);
        if (handoff == null) return BadRequest(new { message = "Could not initiate handoff." });

        if (_hubContext != null)
        {
            var group = PlaybackSyncHub.UserGroupName(CurrentUserId.Value);
            await _hubContext.Clients.Group(group).SendAsync("HandoffRequested", handoff);
            var updated = _playbackSessionService.GetActiveState(CurrentUserId.Value);
            await _hubContext.Clients.Group(group).SendAsync("PlaybackStateUpdated", updated);
        }
        return Ok(handoff);
    }

    /// <summary>
    /// Sends a code snippet, command, or AI Mentor note from mobile Second Screen to the PC browser via SignalR.
    /// </summary>
    [HttpPost("playback-session/snippet")]
    [ProducesResponseType(StatusCodes.Status202Accepted)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> SendSnippetToPc([FromBody] PlaybackSnippetDto snippet)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        if (snippet == null || string.IsNullOrWhiteSpace(snippet.Text))
            return BadRequest(new { message = "Snippet text is required." });

        var trimmedText = snippet.Text.Length > 8000 ? snippet.Text[..8000] : snippet.Text;
        var payload = snippet with
        {
            Text = trimmedText,
            SentAtUtc = snippet.SentAtUtc ?? DateTime.UtcNow,
        };

        if (_hubContext != null)
        {
            await _hubContext.Clients.Group(PlaybackSyncHub.UserGroupName(CurrentUserId.Value))
                .SendAsync("SnippetReceived", payload);
        }
        return Accepted(payload);
    }
}

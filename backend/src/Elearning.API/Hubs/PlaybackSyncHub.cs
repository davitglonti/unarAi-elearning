using System.Security.Claims;
using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Elearning.API.Hubs;

/// <summary>
/// Real-time Spotify Connect / Second Screen SignalR hub.
/// Synchronizes active playback state, remote controls (play/pause/seek), and 1-click handoff
/// across Web, TV browser, Desktop, and Mobile devices signed into the same user account.
/// </summary>
[Authorize]
public class PlaybackSyncHub : Hub
{
    private readonly IPlaybackSessionService _playbackSessionService;

    public PlaybackSyncHub(IPlaybackSessionService playbackSessionService)
    {
        _playbackSessionService = playbackSessionService;
    }

    public static string UserGroupName(Guid userId) => $"user:{userId:D}";

    private Guid? GetUserId()
    {
        var raw = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? Context.User?.FindFirstValue("sub");
        return Guid.TryParse(raw, out var id) ? id : null;
    }

    public override async Task OnConnectedAsync()
    {
        var userId = GetUserId();
        if (userId.HasValue)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, UserGroupName(userId.Value));
            var currentState = _playbackSessionService.GetActiveState(userId.Value);
            await Clients.Caller.SendAsync("PlaybackStateUpdated", currentState);
        }

        await base.OnConnectedAsync();
    }

    public async Task UpdatePlaybackState(PlaybackSyncUpdateRequest request)
    {
        var userId = GetUserId();
        if (!userId.HasValue || request == null) return;

        var updated = _playbackSessionService.UpdateSyncState(userId.Value, request);
        await Clients.OthersInGroup(UserGroupName(userId.Value))
            .SendAsync("PlaybackStateUpdated", updated);
    }

    public async Task SendRemoteCommand(PlaybackRemoteCommandDto command)
    {
        var userId = GetUserId();
        if (!userId.HasValue || command == null || string.IsNullOrWhiteSpace(command.Command)) return;

        await Clients.OthersInGroup(UserGroupName(userId.Value))
            .SendAsync("RemoteCommandReceived", command);
    }

    public async Task RequestHandoff(PlaybackHandoffRequestDto request)
    {
        var userId = GetUserId();
        if (!userId.HasValue || request == null) return;

        var handoffEvent = _playbackSessionService.RequestHandoff(userId.Value, request);
        if (handoffEvent == null) return;

        var group = UserGroupName(userId.Value);
        await Clients.Group(group).SendAsync("HandoffRequested", handoffEvent);

        var updatedState = _playbackSessionService.GetActiveState(userId.Value);
        await Clients.Group(group).SendAsync("PlaybackStateUpdated", updatedState);
    }

    public async Task SendSnippetToPc(PlaybackSnippetDto snippet)
    {
        var userId = GetUserId();
        if (!userId.HasValue || snippet == null || string.IsNullOrWhiteSpace(snippet.Text)) return;

        var trimmedText = snippet.Text.Length > 8000 ? snippet.Text[..8000] : snippet.Text;
        var payload = snippet with
        {
            Text = trimmedText,
            SentAtUtc = snippet.SentAtUtc ?? DateTime.UtcNow,
        };

        await Clients.OthersInGroup(UserGroupName(userId.Value))
            .SendAsync("SnippetReceived", payload);
    }
}

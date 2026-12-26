using System.Security.Claims;
using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Elearning.API.Hubs;

/// <summary>
/// Real-time Study Party ("უყურე მეგობართან ერთად") SignalR hub.
/// Synchronizes video playback, shared chat, emoji reactions, and shared AI Mentor responses
/// across up to 4 authenticated participants in the same room.
/// </summary>
[Authorize]
public class StudyPartyHub : Hub
{
    private readonly IStudyPartyService _studyPartyService;

    public StudyPartyHub(IStudyPartyService studyPartyService)
    {
        _studyPartyService = studyPartyService;
    }

    public static string RoomGroupName(string code) => $"party:{(code ?? string.Empty).Trim().ToUpperInvariant()}";

    private Guid? GetUserId()
    {
        var raw = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? Context.User?.FindFirstValue("sub");
        return Guid.TryParse(raw, out var id) ? id : null;
    }

    public async Task JoinRoom(string code)
    {
        var userId = GetUserId();
        if (!userId.HasValue || string.IsNullOrWhiteSpace(code)) return;

        var member = await _studyPartyService.GetMemberAsync(userId.Value, code);
        if (member == null) return;

        var group = RoomGroupName(code);
        await Groups.AddToGroupAsync(Context.ConnectionId, group);
        await Clients.OthersInGroup(group).SendAsync("MemberJoined", member);
    }

    public async Task LeaveRoom(string code)
    {
        var userId = GetUserId();
        if (string.IsNullOrWhiteSpace(code)) return;

        var group = RoomGroupName(code);
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, group);
        if (userId.HasValue)
        {
            await Clients.OthersInGroup(group).SendAsync("MemberLeft", userId.Value);
        }
    }

    public async Task SyncPlayback(StudyPartySyncHubPayload payload)
    {
        var userId = GetUserId();
        if (!userId.HasValue || payload == null || string.IsNullOrWhiteSpace(payload.Code)) return;

        try
        {
            var synced = await _studyPartyService.UpdateSyncStateAsync(
                userId.Value,
                payload.Code,
                new StudyPartySyncUpdateRequest(
                    payload.PositionSeconds,
                    payload.IsPlaying,
                    payload.PlaybackRate,
                    payload.EventType ?? "heartbeat"));

            await Clients.OthersInGroup(RoomGroupName(payload.Code))
                .SendAsync("RoomStateSynced", synced);
        }
        catch (StudyPartyException)
        {
            // Ignore unauthorized / closed room hub events silently
        }
    }

    public async Task SendChat(StudyPartyChatHubPayload payload)
    {
        var userId = GetUserId();
        if (!userId.HasValue || payload == null || string.IsNullOrWhiteSpace(payload.Code) || string.IsNullOrWhiteSpace(payload.Content))
            return;

        try
        {
            var msg = await _studyPartyService.AddChatMessageAsync(
                userId.Value,
                payload.Code,
                new StudyPartyChatRequest(payload.Content, payload.VideoTimestampSeconds));

            await Clients.Group(RoomGroupName(payload.Code))
                .SendAsync("ChatMessageReceived", msg);
        }
        catch (StudyPartyException)
        {
            // Ignore invalid / unauthorized chat hub events silently
        }
    }

    public async Task SendReaction(StudyPartyReactionHubPayload payload)
    {
        var userId = GetUserId();
        if (!userId.HasValue || payload == null || string.IsNullOrWhiteSpace(payload.Code) || string.IsNullOrWhiteSpace(payload.Emoji))
            return;

        var member = await _studyPartyService.GetMemberAsync(userId.Value, payload.Code);
        if (member == null) return;

        var emoji = payload.Emoji.Trim();
        if (emoji.Length > 12) emoji = emoji[..12];

        var dto = new StudyPartyReactionDto(
            Code: payload.Code.Trim().ToUpperInvariant(),
            UserId: userId.Value,
            SenderName: member.DisplayName,
            Emoji: emoji,
            SentAtUtc: DateTime.UtcNow
        );

        await Clients.Group(RoomGroupName(payload.Code))
            .SendAsync("ReactionReceived", dto);
    }
}

public sealed record StudyPartySyncHubPayload(
    string Code,
    int PositionSeconds,
    bool IsPlaying,
    double PlaybackRate = 1.0,
    string? EventType = "heartbeat"
);

public sealed record StudyPartyChatHubPayload(
    string Code,
    string Content,
    int? VideoTimestampSeconds = null
);

public sealed record StudyPartyReactionHubPayload(
    string Code,
    string Emoji
);

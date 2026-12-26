using Elearning.API.Hubs;
using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.SignalR;

namespace Elearning.API.Controllers;

/// <summary>
/// Study Party ("უყურე მეგობართან ერთად") REST API endpoints.
/// Authentication is strictly required for creating and joining rooms.
/// </summary>
[Authorize]
[ApiController]
[Route("api/study-party")]
public class StudyPartyController : BaseApiController
{
    private readonly IStudyPartyService _studyPartyService;
    private readonly IHubContext<StudyPartyHub> _hubContext;

    public StudyPartyController(
        IStudyPartyService studyPartyService,
        IHubContext<StudyPartyHub> hubContext)
    {
        _studyPartyService = studyPartyService;
        _hubContext = hubContext;
    }

    [HttpGet("quota")]
    [ProducesResponseType(typeof(StudyPartyGuestQuotaDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetQuota()
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        return Ok(await _studyPartyService.GetGuestQuotaAsync(CurrentUserId.Value));
    }

    [HttpPost("rooms")]
    [ProducesResponseType(typeof(StudyPartyRoomDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> CreateRoom([FromBody] CreateStudyPartyRequest request)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            var room = await _studyPartyService.CreateRoomAsync(CurrentUserId.Value, request);
            return Ok(room);
        }
        catch (StudyPartyException ex)
        {
            return StatusCode(ex.StatusCode, new { code = ex.Code, message = ex.Message });
        }
    }

    [HttpGet("rooms/{code}")]
    [ProducesResponseType(typeof(StudyPartyRoomDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> JoinOrGetRoom(string code)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            var room = await _studyPartyService.JoinOrGetRoomAsync(CurrentUserId.Value, code);
            var me = room.Members.FirstOrDefault(m => m.UserId == CurrentUserId.Value);
            if (me != null)
            {
                await _hubContext.Clients.Group(StudyPartyHub.RoomGroupName(room.Code))
                    .SendAsync("MemberJoined", me);
            }
            return Ok(room);
        }
        catch (StudyPartyException ex)
        {
            return StatusCode(ex.StatusCode, new { code = ex.Code, message = ex.Message });
        }
    }

    [HttpGet("rooms/{code}/playback")]
    [ProducesResponseType(typeof(SignedVideoPlaybackDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRoomPlayback(string code)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            var playback = await _studyPartyService.GetRoomSignedPlaybackAsync(CurrentUserId.Value, code);
            return Ok(playback);
        }
        catch (StudyPartyException ex)
        {
            return StatusCode(ex.StatusCode, new { code = ex.Code, message = ex.Message });
        }
    }

    [HttpPost("rooms/{code}/sync")]
    [ProducesResponseType(typeof(StudyPartySyncStateDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> SyncPlayback(string code, [FromBody] StudyPartySyncUpdateRequest request)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            var synced = await _studyPartyService.UpdateSyncStateAsync(CurrentUserId.Value, code, request);
            await _hubContext.Clients.Group(StudyPartyHub.RoomGroupName(synced.Code))
                .SendAsync("RoomStateSynced", synced);
            return Ok(synced);
        }
        catch (StudyPartyException ex)
        {
            return StatusCode(ex.StatusCode, new { code = ex.Code, message = ex.Message });
        }
    }

    [HttpPost("rooms/{code}/chat")]
    [ProducesResponseType(typeof(StudyPartyMessageDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> SendChatMessage(string code, [FromBody] StudyPartyChatRequest request)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            var msg = await _studyPartyService.AddChatMessageAsync(CurrentUserId.Value, code, request);
            await _hubContext.Clients.Group(StudyPartyHub.RoomGroupName(code))
                .SendAsync("ChatMessageReceived", msg);
            return Ok(msg);
        }
        catch (StudyPartyException ex)
        {
            return StatusCode(ex.StatusCode, new { code = ex.Code, message = ex.Message });
        }
    }

    [EnableRateLimiting("ai-policy")]
    [HttpPost("rooms/{code}/ai")]
    [ProducesResponseType(typeof(StudyPartyAiExchangeDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> AskSharedAi(string code, [FromBody] StudyPartyAiRequest request)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            var exchange = await _studyPartyService.AskSharedAiAsync(CurrentUserId.Value, code, request);
            var group = StudyPartyHub.RoomGroupName(code);
            await _hubContext.Clients.Group(group).SendAsync("ChatMessageReceived", exchange.Question);
            await _hubContext.Clients.Group(group).SendAsync("ChatMessageReceived", exchange.Answer);
            return Ok(exchange);
        }
        catch (StudyPartyException ex)
        {
            return StatusCode(ex.StatusCode, new { code = ex.Code, message = ex.Message });
        }
    }

    [HttpPost("rooms/{code}/reaction")]
    [ProducesResponseType(typeof(StudyPartyReactionDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> SendReaction(string code, [FromBody] StudyPartyReactionRequest request)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        if (request == null || string.IsNullOrWhiteSpace(request.Emoji))
            return BadRequest(new { message = "Emoji is required." });

        var member = await _studyPartyService.GetMemberAsync(CurrentUserId.Value, code);
        if (member == null)
            return StatusCode(StatusCodes.Status403Forbidden, new { code = "NOT_A_MEMBER", message = "ოთახის წევრი არ ხარ." });

        var emoji = request.Emoji.Trim();
        if (emoji.Length > 12) emoji = emoji[..12];

        var dto = new StudyPartyReactionDto(
            Code: code.Trim().ToUpperInvariant(),
            UserId: CurrentUserId.Value,
            SenderName: member.DisplayName,
            Emoji: emoji,
            SentAtUtc: DateTime.UtcNow
        );

        await _hubContext.Clients.Group(StudyPartyHub.RoomGroupName(code))
            .SendAsync("ReactionReceived", dto);
        return Ok(dto);
    }

    [HttpPost("rooms/{code}/close")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> CloseRoom(string code)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            await _studyPartyService.CloseRoomAsync(CurrentUserId.Value, code);
            await _hubContext.Clients.Group(StudyPartyHub.RoomGroupName(code))
                .SendAsync("RoomClosed", new { code = code.Trim().ToUpperInvariant() });
            return NoContent();
        }
        catch (StudyPartyException ex)
        {
            return StatusCode(ex.StatusCode, new { code = ex.Code, message = ex.Message });
        }
    }
}

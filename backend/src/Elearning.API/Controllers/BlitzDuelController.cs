using System.Security.Claims;
using Elearning.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Elearning.API.Controllers;

public sealed record CreateDuelRequestDto(int DurationMinutes = 3, string? Category = null);
public sealed record SubmitDuelAnswerRequestDto(Guid QuestionId, int SelectedIndex);

/// <summary>
/// Endpoints for 1v1 Blitz Duel (3-minute &amp; 5-minute competitive rounds with shared questions).
/// </summary>
[Authorize]
[Route("api/games/duel")]
public class BlitzDuelController : BaseApiController
{
    private readonly BlitzDuelService _duelService;

    public BlitzDuelController(BlitzDuelService duelService)
    {
        _duelService = duelService;
    }

    private string CurrentDisplayName =>
        User.FindFirstValue(ClaimTypes.Name)
        ?? User.FindFirstValue("name")
        ?? User.FindFirstValue(ClaimTypes.Email)?.Split('@')[0]
        ?? "მოთამაშე";

    [HttpPost]
    [ProducesResponseType(typeof(DuelRoomDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Create([FromBody] CreateDuelRequestDto? req)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            var duel = await _duelService.CreateDuelAsync(
                CurrentUserId.Value,
                CurrentDisplayName,
                req?.DurationMinutes ?? 3,
                req?.Category);
            return Ok(duel);
        }
        catch (BlitzDuelException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
    }

    [HttpGet("{code}")]
    [ProducesResponseType(typeof(DuelRoomDto), StatusCodes.Status200OK)]
    public IActionResult Get(string code)
    {
        try
        {
            return Ok(_duelService.GetDuel(code));
        }
        catch (BlitzDuelException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
    }

    [HttpPost("{code}/join")]
    [ProducesResponseType(typeof(DuelRoomDto), StatusCodes.Status200OK)]
    public IActionResult Join(string code)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            return Ok(_duelService.JoinDuel(code, CurrentUserId.Value, CurrentDisplayName));
        }
        catch (BlitzDuelException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
    }

    [HttpPost("{code}/answer")]
    [ProducesResponseType(typeof(DuelAnswerResultDto), StatusCodes.Status200OK)]
    public IActionResult Answer(string code, [FromBody] SubmitDuelAnswerRequestDto req)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            return Ok(_duelService.SubmitAnswer(code, CurrentUserId.Value, req.QuestionId, req.SelectedIndex));
        }
        catch (BlitzDuelException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
    }
}

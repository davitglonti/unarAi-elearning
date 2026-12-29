using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Elearning.API.Controllers;

/// <summary>
/// Thin HTTP controller serving mini-game question pools, attempt limits, scores, and leaderboards.
/// All business logic resides in <see cref="IGamesService"/>.
/// </summary>
public class GamesController : BaseApiController
{
    private readonly IGamesService _gamesService;

    public GamesController(IGamesService gamesService)
    {
        _gamesService = gamesService;
    }

    [AllowAnonymous]
    [HttpGet("blitz/questions")]
    [ProducesResponseType(typeof(BlitzQuestionsResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBlitzQuestions(
        [FromQuery] int count = 15,
        [FromQuery] string? category = null,
        [FromQuery] string? difficulty = null,
        [FromQuery] string? excludeIds = null)
    {
        var result = await _gamesService.GetBlitzQuestionsAsync(count, category, difficulty, excludeIds);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpGet("blitz/stats")]
    [ProducesResponseType(typeof(BlitzStatsResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBlitzStats()
    {
        var stats = await _gamesService.GetBlitzStatsAsync();
        return Ok(stats);
    }

    [AllowAnonymous]
    [HttpGet("match/pairs")]
    [ProducesResponseType(typeof(MatchPairsResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMatchPairs(
        [FromQuery] int count = 5,
        [FromQuery] string? category = null,
        [FromQuery] string? difficulty = null,
        [FromQuery] string? excludeIds = null)
    {
        var result = await _gamesService.GetMatchPairsAsync(count, category, difficulty, excludeIds);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpGet("order/challenges")]
    [ProducesResponseType(typeof(OrderChallengesResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOrderChallenges(
        [FromQuery] int count = 5,
        [FromQuery] string? category = null,
        [FromQuery] string? difficulty = null,
        [FromQuery] string? excludeIds = null)
    {
        var result = await _gamesService.GetOrderChallengesAsync(count, category, difficulty, excludeIds);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpGet("{gameType}/summary")]
    [ProducesResponseType(typeof(GameSummaryResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetGameSummary(string gameType)
    {
        var summary = await _gamesService.GetGameSummaryAsync(gameType, CurrentUserId);
        if (summary == null)
            return BadRequest(new { message = "უცნობი თამაშის ტიპი." });
        return Ok(summary);
    }

    [Authorize]
    [HttpPost("{gameType}/attempts/start")]
    [ProducesResponseType(typeof(StartGameAttemptResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> StartGameAttempt(string gameType)
    {
        if (!CurrentUserId.HasValue)
            return Unauthorized();

        var (invalidGameType, result) = await _gamesService.StartGameAttemptAsync(gameType, CurrentUserId.Value);
        if (invalidGameType || result == null)
            return BadRequest(new { message = "უცნობი თამაშის ტიპი." });

        if (result.LimitReached)
        {
            return StatusCode(StatusCodes.Status429TooManyRequests, new
            {
                code = "DAILY_LIMIT_REACHED",
                message = result.ErrorMessage,
                attemptsUsedToday = result.AttemptsUsedToday,
                attemptsRemainingToday = 0,
                dailyLimit = result.DailyLimit,
                isPro = false,
                dayKey = result.DayKey,
            });
        }

        return Ok(result.Attempt);
    }

    [Authorize]
    [HttpPost("{gameType}/scores")]
    [ProducesResponseType(typeof(GameSummaryResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> SubmitGameScore(string gameType, [FromBody] SubmitGameScoreRequestDto req)
    {
        if (!CurrentUserId.HasValue)
            return Unauthorized();

        var updated = await _gamesService.SubmitGameScoreAsync(gameType, CurrentUserId.Value, req);
        if (updated == null)
            return BadRequest(new { message = "უცნობი თამაშის ტიპი." });
        return Ok(updated);
    }

    [HttpGet("{gameType}/leaderboard")]
    [ProducesResponseType(typeof(GameLeaderboardResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLeaderboard(
        string gameType,
        [FromQuery] string? period = "week",
        [FromQuery] int limit = 10)
    {
        var board = await _gamesService.GetLeaderboardAsync(gameType, period, limit, CurrentUserId);
        if (board == null)
            return BadRequest(new { message = "Unsupported game type." });
        return Ok(board);
    }

    [HttpGet("champions")]
    [ProducesResponseType(typeof(List<GameChampionEntryDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetChampions([FromQuery] string? period = "week")
    {
        var champions = await _gamesService.GetChampionsAsync(period, CurrentUserId);
        return Ok(champions);
    }
}

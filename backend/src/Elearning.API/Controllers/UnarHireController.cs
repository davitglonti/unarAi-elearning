using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Elearning.API.Controllers;

/// <summary>
/// UnarHire AI technical voice interviews, anti-cheat Gemini Live WebSocket relay,
/// Readiness Scorecards, AI CV, and opt-in UnarPass endpoints.
/// </summary>
[Route("api/hire")]
[Authorize]
public class UnarHireController : BaseApiController
{
    private readonly IUnarHireService _hireService;

    public UnarHireController(IUnarHireService hireService)
    {
        _hireService = hireService;
    }

    /// <summary>
    /// Returns public UnarHire configuration (enabled flag, pricing/free-trial status, attempt limits).
    /// </summary>
    [HttpGet("config")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(UnarHireConfigDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetConfig()
    {
        var config = await _hireService.GetConfigAsync();
        return Ok(config);
    }

    /// <summary>
    /// Admin endpoint to toggle UnarHire availability or switch between Free Trial (0 GEL) and Paid Pass mode.
    /// </summary>
    [HttpPut("admin/config")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(UnarHireConfigDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateAdminConfig([FromBody] UpdateUnarHireAdminConfigDto dto)
    {
        var updated = await _hireService.UpdateAdminConfigAsync(dto);
        return Ok(updated);
    }

    /// <summary>
    /// Admin endpoint returning completed UnarHire candidates sorted by highest score,
    /// with experience evaluation, transcript, and UnarPass sharing metadata.
    /// </summary>
    [HttpGet("admin/candidates")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(List<UnarHireAdminCandidateDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAdminCandidates(
        [FromQuery] Guid? courseId = null,
        [FromQuery] int? minScore = null,
        [FromQuery] string? level = null,
        [FromQuery] bool? onlyOptIn = null,
        [FromQuery] string? search = null)
    {
        var candidates = await _hireService.GetAdminCandidatesAsync(courseId, minScore, level, onlyOptIn, search);
        return Ok(candidates);
    }

    /// <summary>
    /// Returns the authenticated student's UnarHire Hub: eligible/completed courses,
    /// past interviews, Readiness Scorecards, AI CV, and opt-in UnarPass profile.
    /// </summary>
    [HttpGet("hub")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(UnarHireHubDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetHub()
    {
        if (!CurrentUserId.HasValue || CurrentUserId.Value == Guid.Empty) return Unauthorized();
        var hub = await _hireService.GetHubAsync(CurrentUserId.Value);
        return Ok(hub);
    }

    /// <summary>
    /// Creates an UnarHire voice interview session and returns a short-lived one-time WebSocket ticket.
    /// </summary>
    [HttpPost("interviews/start")]
    [Authorize(Roles = "Admin")]
    [EnableRateLimiting("hire-policy")]
    [ProducesResponseType(typeof(StartUnarHireInterviewResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> StartInterview([FromBody] StartUnarHireInterviewDto dto)
    {
        if (!CurrentUserId.HasValue || CurrentUserId.Value == Guid.Empty) return Unauthorized();
        var result = await _hireService.StartInterviewAsync(CurrentUserId.Value, dto);
        return Ok(result);
    }

    /// <summary>
    /// Server-side WebSocket relay between the student's browser and Gemini Live API (gemini-3.8-live).
    /// Allows anonymous MVC entry so one-time wsTicket authentication also works across proxied origins,
    /// while strictly enforcing either valid single-use ticket or authenticated owner cookie inside the service.
    /// </summary>
    [HttpGet("ws/{interviewId:guid}")]
    [AllowAnonymous]
    [EnableRateLimiting("hire-policy")]
    public async Task ConnectLiveWebSocket(Guid interviewId, [FromQuery] string? ticket = null)
    {
        if (!HttpContext.WebSockets.IsWebSocketRequest)
        {
            HttpContext.Response.StatusCode = StatusCodes.Status400BadRequest;
            await HttpContext.Response.WriteAsync("WebSocket connection expected.");
            return;
        }

        using var webSocket = await HttpContext.WebSockets.AcceptWebSocketAsync();
        await _hireService.HandleLiveWebSocketAsync(
            interviewId,
            ticket,
            CurrentUserId,
            webSocket,
            HttpContext.RequestAborted);
    }

    /// <summary>
    /// Evaluates the server-recorded interview transcript and generates the Readiness Scorecard,
    /// weak-lesson remediation links, and updated AI CV / UnarPass summary.
    /// </summary>
    [HttpPost("interviews/{interviewId:guid}/complete")]
    [Authorize(Roles = "Admin")]
    [EnableRateLimiting("hire-policy")]
    [ProducesResponseType(typeof(UnarHireInterviewDetailDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> CompleteInterview(Guid interviewId)
    {
        if (!CurrentUserId.HasValue || CurrentUserId.Value == Guid.Empty) return Unauthorized();
        var detail = await _hireService.CompleteInterviewAsync(CurrentUserId.Value, interviewId);
        return Ok(detail);
    }

    /// <summary>
    /// Returns full details, Readiness Scorecard, weak topics, and server transcript for a single interview.
    /// </summary>
    [HttpGet("interviews/{interviewId:guid}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(UnarHireInterviewDetailDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetInterviewDetail(Guid interviewId)
    {
        if (!CurrentUserId.HasValue || CurrentUserId.Value == Guid.Empty) return Unauthorized();
        var detail = await _hireService.GetInterviewDetailAsync(CurrentUserId.Value, interviewId);
        return Ok(detail);
    }

    /// <summary>
    /// Updates the student's UnarPass headline, bio, employer visibility Opt-in, and shareable link toggle.
    /// </summary>
    [HttpPut("pass/opt-in")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(UnarPassProfileDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdatePassOptIn([FromBody] UpdateUnarPassOptInDto dto)
    {
        if (!CurrentUserId.HasValue || CurrentUserId.Value == Guid.Empty) return Unauthorized();
        var profile = await _hireService.UpdatePassOptInAsync(CurrentUserId.Value, dto);
        return Ok(profile);
    }

    /// <summary>
    /// Returns a public UnarPass verified portfolio when opted in (or when viewed by the owner / Admin).
    /// </summary>
    [HttpGet("pass/{slug}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(UnarPassProfileDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPublicPass(string slug)
    {
        var profile = await _hireService.GetPublicPassAsync(slug, CurrentUserId, IsAdmin);
        return Ok(profile);
    }
}

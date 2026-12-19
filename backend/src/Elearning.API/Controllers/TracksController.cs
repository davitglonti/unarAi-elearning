using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Elearning.API.Controllers;

/// <summary>
/// Endpoints for curated Career Tracks / Learning Roadmaps, unified progress,
/// final capstone project submissions, and Track accreditation certificates.
/// </summary>
[Route("api/tracks")]
public class TracksController : BaseApiController
{
    private readonly ICareerTrackService _trackService;

    public TracksController(ICareerTrackService trackService)
    {
        _trackService = trackService;
    }

    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(List<CareerTrackSummaryDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPublishedTracks()
    {
        var tracks = await _trackService.GetPublishedTracksAsync(CurrentUserId);
        return Ok(tracks);
    }

    [HttpGet("my")]
    [Authorize]
    [ProducesResponseType(typeof(List<CareerTrackSummaryDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMyTracks()
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        var tracks = await _trackService.GetMyTracksAsync(CurrentUserId.Value);
        return Ok(tracks);
    }

    [HttpGet("{slug}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(CareerTrackDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetTrackBySlug(string slug)
    {
        var track = await _trackService.GetTrackBySlugAsync(slug, CurrentUserId, allowUnpublished: IsAdmin);
        if (track == null) return NotFound(new { message = "სასწავლო ბილიკი ვერ მოიძებნა." });
        return Ok(track);
    }

    [HttpPost("{trackId:guid}/start")]
    [Authorize]
    [ProducesResponseType(typeof(CareerTrackDetailDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> StartTrack(Guid trackId)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        var detail = await _trackService.StartTrackAsync(CurrentUserId.Value, trackId);
        return Ok(detail);
    }

    [HttpPost("{trackId:guid}/capstone")]
    [Authorize]
    [ProducesResponseType(typeof(TrackCapstoneSubmissionDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> SubmitCapstone(Guid trackId, [FromBody] SubmitTrackCapstoneDto dto)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        var submission = await _trackService.SubmitCapstoneAsync(CurrentUserId.Value, trackId, dto);
        return Ok(submission);
    }

    [HttpPost("{trackId:guid}/claim-certificate")]
    [Authorize]
    [ProducesResponseType(typeof(TrackCertificateDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> ClaimTrackCertificate(Guid trackId)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        var cert = await _trackService.ClaimTrackCertificateAsync(CurrentUserId.Value, trackId);
        return Ok(cert);
    }

    [HttpGet("certificates/verify/{identifier}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(TrackCertificateDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> VerifyTrackCertificate(string identifier)
    {
        var cert = await _trackService.VerifyTrackCertificateAsync(identifier);
        if (cert == null) return NotFound(new { message = "Track სერტიფიკატი ვერ მოიძებნა." });
        return Ok(cert);
    }

    [HttpGet("admin")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(List<CareerTrackDetailDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAdminTracks()
    {
        return Ok(await _trackService.GetAdminTracksAsync());
    }

    [HttpPost("admin")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(CareerTrackDetailDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateAdminTrack([FromBody] UpsertCareerTrackDto dto)
    {
        var created = await _trackService.CreateTrackAsync(dto);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("admin/{trackId:guid}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(CareerTrackDetailDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateAdminTrack(Guid trackId, [FromBody] UpsertCareerTrackDto dto)
    {
        var updated = await _trackService.UpdateTrackAsync(trackId, dto);
        return Ok(updated);
    }

    [HttpDelete("admin/{trackId:guid}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> DeleteAdminTrack(Guid trackId)
    {
        await _trackService.DeleteTrackAsync(trackId);
        return NoContent();
    }

    [HttpGet("admin/capstones")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(List<TrackCapstoneSubmissionDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAdminCapstones()
    {
        return Ok(await _trackService.GetAdminCapstoneSubmissionsAsync());
    }

    [HttpPost("admin/capstones/{submissionId:guid}/review")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(TrackCapstoneSubmissionDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> ReviewCapstone(Guid submissionId, [FromBody] ReviewTrackCapstoneDto dto)
    {
        var reviewed = await _trackService.ReviewCapstoneSubmissionAsync(submissionId, dto);
        return Ok(reviewed);
    }
}

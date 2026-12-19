using System.Security.Claims;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Elearning.API.Controllers;

/// <summary>
/// Instructor media library, fingerprint deduplication, Bunny Stream TUS resumable upload init,
/// and background AI analysis status polling.
/// </summary>
[Authorize(Roles = "Instructor,Admin")]
[Route("api/instructor/media")]
public class InstructorMediaController : BaseApiController
{
    private readonly IInstructorMediaService _mediaService;

    public InstructorMediaController(IInstructorMediaService mediaService)
    {
        _mediaService = mediaService;
    }

    private bool IsAdmin => string.Equals(User.FindFirstValue(ClaimTypes.Role), "Admin", StringComparison.OrdinalIgnoreCase);

    [HttpPost("check-hash")]
    public async Task<IActionResult> CheckHash([FromBody] CheckMediaHashRequestDto dto)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        var res = await _mediaService.CheckHashAsync(CurrentUserId.Value, dto);
        return Ok(res);
    }

    [HttpPost("init-tus")]
    public async Task<IActionResult> InitTusUpload([FromBody] InitTusUploadRequestDto dto)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        var res = await _mediaService.InitTusUploadAsync(CurrentUserId.Value, dto);
        return Ok(res);
    }

    [HttpPost("{id:guid}/complete")]
    public async Task<IActionResult> CompleteUpload(Guid id, [FromBody] CompleteMediaUploadRequestDto dto)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            var res = await _mediaService.CompleteUploadAsync(CurrentUserId.Value, id, dto);
            return Ok(res);
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("register-uploaded")]
    public async Task<IActionResult> RegisterUploaded([FromBody] RegisterUploadedMediaRequestDto dto)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            var res = await _mediaService.RegisterUploadedAsync(CurrentUserId.Value, dto);
            return Ok(res);
        }
        catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet]
    public async Task<IActionResult> GetMyAssets([FromQuery] int limit = 50)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        var items = await _mediaService.GetMyAssetsAsync(CurrentUserId.Value, limit);
        return Ok(items);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetAssetById(Guid id)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        var item = await _mediaService.GetAssetByIdAsync(CurrentUserId.Value, id, IsAdmin);
        if (item == null) return NotFound(new { message = "ვიდეო ჩანაწერი ვერ მოიძებნა." });
        return Ok(item);
    }

    [HttpPost("{id:guid}/retry-analysis")]
    public async Task<IActionResult> RetryAnalysis(Guid id, [FromBody] RetryMediaAnalysisRequestDto dto)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            var item = await _mediaService.RetryAnalysisAsync(CurrentUserId.Value, id, dto, IsAdmin);
            return Ok(item);
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }
}

using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Elearning.API.Controllers;

/// <summary>
/// Video Confusion Heatmap endpoints for 10-second rewind, smart pause, and AI Mentor telemetry.
/// </summary>
[Authorize]
[ApiController]
public class VideoConfusionController : BaseApiController
{
    private readonly IVideoConfusionService _confusionService;

    public VideoConfusionController(IVideoConfusionService confusionService)
    {
        _confusionService = confusionService;
    }

    [HttpPost("api/lessons/{lessonId:guid}/confusion/events")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> RecordEvents(Guid lessonId, [FromBody] VideoConfusionBatchRequest request)
    {
        if (!CurrentUserId.HasValue || CurrentUserId.Value == Guid.Empty) return Unauthorized();
        if (request?.Events != null && request.Events.Count > 0)
        {
            await _confusionService.RecordBatchAsync(CurrentUserId.Value, lessonId, request);
        }
        return NoContent();
    }

    [HttpGet("api/lessons/{lessonId:guid}/confusion")]
    [ProducesResponseType(typeof(LessonConfusionHeatmapDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLessonHeatmap(Guid lessonId)
    {
        if (!CurrentUserId.HasValue || CurrentUserId.Value == Guid.Empty) return Unauthorized();
        var isInstructorOrAdmin = User.IsInRole("Instructor") || User.IsInRole("Admin");
        var data = await _confusionService.GetLessonHeatmapAsync(lessonId, includeRawForInstructor: isInstructorOrAdmin);
        return Ok(data);
    }

    [Authorize(Roles = "Instructor,Admin")]
    [HttpGet("api/courses/{courseId:guid}/confusion")]
    [ProducesResponseType(typeof(List<CourseHotspotDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetCourseHotspots(Guid courseId)
    {
        var data = await _confusionService.GetCourseHotspotsAsync(courseId);
        return Ok(data);
    }
}

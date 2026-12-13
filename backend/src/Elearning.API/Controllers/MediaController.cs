using System.Security.Claims;
using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Elearning.API.Controllers;

/// <summary>
/// Endpoints for delivering protected curriculum media (PDFs, ZIPs, lesson attachments, videos).
/// Enforces enrollment, active Pro subscription, or course instructor/admin authorization
/// via Authorization Bearer header or HttpOnly session cookie (never URL query tokens).
/// </summary>
public class MediaController : BaseApiController
{
    private readonly IMediaService _mediaService;
    private readonly IRefundService? _refundService;

    public MediaController(
        IMediaService mediaService,
        IRefundService? refundService = null)
    {
        _mediaService = mediaService;
        _refundService = refundService;
    }

    /// <summary>
    /// Stream or download protected course media files with authorization verification.
    /// Authenticates via Authorization Bearer header or HttpOnly session cookie.
    /// </summary>
    [HttpGet("secure/{fileName}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status206PartialContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetSecureMedia(string fileName)
    {
        var isAuthenticated = User.Identity?.IsAuthenticated == true;
        var userId = CurrentUserId;
        var isAdmin = User.IsInRole("Admin") || User.FindFirst(ClaimTypes.Role)?.Value == "Admin";

        var hasAccess = await _mediaService.CanAccessProtectedMediaAsync(fileName, userId, isAdmin);
        if (!hasAccess)
        {
            if (!isAuthenticated)
            {
                return Unauthorized(new { message = "Authentication required to access this course media." });
            }
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "You do not have permission to access this protected course media." });
        }

        var filePath = _mediaService.GetProtectedFilePath(fileName);
        if (string.IsNullOrWhiteSpace(filePath) || !System.IO.File.Exists(filePath))
        {
            return NotFound(new { message = "Requested media file was not found." });
        }

        if (userId.HasValue && !isAdmin && _refundService != null)
        {
            try
            {
                await _refundService.MarkCourseResourceDownloadedAsync(userId.Value, fileName);
            }
            catch
            {
                // Resource download tracking must never block protected media delivery.
            }
        }

        var contentType = _mediaService.GetContentType(fileName);
        var downloadName = System.IO.Path.GetFileName(filePath);

        return PhysicalFile(filePath, contentType, downloadName, enableRangeProcessing: true);
    }
}

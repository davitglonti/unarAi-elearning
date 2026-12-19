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
    /// Returns the authenticated user's own UnarPass / CV profile (if any).
    /// </summary>
    [HttpGet("pass/me")]
    public async Task<IActionResult> GetMyPass()
    {
        if (!CurrentUserId.HasValue || CurrentUserId.Value == Guid.Empty) return Unauthorized();
        var profile = await _hireService.GetMyPassProfileAsync(CurrentUserId.Value);
        return Ok(new { profile });
    }

    /// <summary>
    /// Returns active vacancies ranked by Match Score against the authenticated user's saved CV.
    /// </summary>
    [HttpGet("pass/matching-vacancies")]
    public async Task<IActionResult> GetMyMatchingVacancies()
    {
        if (!CurrentUserId.HasValue || CurrentUserId.Value == Guid.Empty) return Unauthorized();
        return Ok(await _hireService.GetMatchingVacanciesForUserAsync(CurrentUserId.Value));
    }

    /// <summary>
    /// Updates the student's UnarPass headline, bio, employer visibility Opt-in, and shareable link toggle.
    /// </summary>
    [HttpPut("pass/opt-in")]
    [ProducesResponseType(typeof(UnarPassProfileDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdatePassOptIn([FromBody] UpdateUnarPassOptInDto dto)
    {
        if (!CurrentUserId.HasValue || CurrentUserId.Value == Guid.Empty) return Unauthorized();
        if (!await _hireService.CanUserManageCvAsync(CurrentUserId.Value))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "ფუნქციონალი ხელმისაწვდომია Pro და B2B წევრებისთვის." });
        var profile = await _hireService.UpdatePassOptInAsync(CurrentUserId.Value, dto);
        return Ok(profile);
    }

    /// <summary>
    /// Saves or uploads a candidate's CV file (PDF/DOC/DOCX) and structured CV notes/skills onto their UnarPass profile.
    /// </summary>
    [HttpPost("pass/cv")]
    [RequestSizeLimit(12 * 1024 * 1024)]
    [ProducesResponseType(typeof(UnarPassProfileDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> SavePassCv(
        [FromForm] IFormFile? file,
        [FromForm] string? customCvNotes = null,
        [FromForm] string? headline = null,
        [FromForm] string? skillsCsv = null,
        [FromForm] bool? isDiscoverableByEmployers = null)
    {
        if (!CurrentUserId.HasValue || CurrentUserId.Value == Guid.Empty) return Unauthorized();
        if (!await _hireService.CanUserManageCvAsync(CurrentUserId.Value))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "CV-ის ატვირთვა ხელმისაწვდომია Pro და B2B წევრებისთვის." });

        string? uploadedUrl = null;
        string? uploadedFileName = null;
        byte[]? uploadedPdfBytes = null;

        if (file != null && file.Length > 0)
        {
            if (file.Length > 10 * 1024 * 1024)
                return BadRequest(new { message = "CV ფაილი არ უნდა აღემატებოდეს 10MB-ს." });

            var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
            if (ext is not (".pdf" or ".docx" or ".doc"))
                return BadRequest(new { message = "დაშვებულია მხოლოდ PDF, DOC ან DOCX ფორმატი." });

            using var ms = new MemoryStream();
            await file.CopyToAsync(ms);
            var rawBytes = ms.ToArray();

            var validHeader =
                (ext == ".pdf" && rawBytes.Length >= 4 && rawBytes[0] == 0x25 && rawBytes[1] == 0x50 && rawBytes[2] == 0x44 && rawBytes[3] == 0x46) ||
                (ext == ".docx" && rawBytes.Length >= 2 && rawBytes[0] == 0x50 && rawBytes[1] == 0x4B) ||
                (ext == ".doc" && rawBytes.Length >= 2 && rawBytes[0] == 0xD0 && rawBytes[1] == 0xCF);

            if (!validHeader)
                return BadRequest(new { message = "ფაილის შიგთავსი არ ემთხვევა არჩეულ ფორმატს." });

            var uploadsDir = Path.Combine(Directory.GetCurrentDirectory(), "protected_uploads", "cv");
            Directory.CreateDirectory(uploadsDir);
            var safeFileName = $"{Guid.NewGuid():N}{ext}";
            var fullPath = Path.Combine(uploadsDir, safeFileName);

            await System.IO.File.WriteAllBytesAsync(fullPath, rawBytes);

            uploadedUrl = $"/api/hire/pass/cv/{safeFileName}";
            uploadedFileName = Path.GetFileName(file.FileName);
            if (ext == ".pdf")
                uploadedPdfBytes = rawBytes;
        }

        var skills = string.IsNullOrWhiteSpace(skillsCsv)
            ? null
            : skillsCsv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

        var profile = await _hireService.SavePassCvAsync(CurrentUserId.Value, new SaveUnarPassCvDto
        {
            UploadedCvUrl = uploadedUrl,
            UploadedCvFileName = uploadedFileName,
            CustomCvNotes = customCvNotes,
            Headline = headline,
            Skills = skills,
            IsDiscoverableByEmployers = isDiscoverableByEmployers,
            FileBytes = uploadedPdfBytes,
            FileContentType = uploadedPdfBytes != null ? "application/pdf" : null
        });

        return Ok(profile);
    }

    /// <summary>
    /// Serves a protected candidate CV file only to the owner, an Admin, or when the candidate opted in for employers.
    /// </summary>
    [HttpGet("pass/cv/{fileName}")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadPassCv(string fileName)
    {
        var cleanFileName = Path.GetFileName((fileName ?? string.Empty).Trim());
        if (string.IsNullOrWhiteSpace(cleanFileName))
            return NotFound();

        var (found, allowed, downloadFileName) = await _hireService.ResolveAuthorizedCvFileAsync(
            cleanFileName,
            CurrentUserId,
            IsAdmin);

        if (!found)
            return NotFound(new { message = "CV ფაილი ვერ მოიძებნა." });

        if (!allowed)
        {
            if (User.Identity?.IsAuthenticated != true)
                return Unauthorized(new { message = "ამ CV ფაილის სანახავად საჭიროა ავტორიზაცია." });
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "ეს CV ფაილი პირადია." });
        }

        var protectedPath = Path.Combine(Directory.GetCurrentDirectory(), "protected_uploads", "cv", cleanFileName);
        var legacyPath = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads", "cv", cleanFileName);
        var fullPath = System.IO.File.Exists(protectedPath)
            ? protectedPath
            : (System.IO.File.Exists(legacyPath) ? legacyPath : null);

        if (string.IsNullOrWhiteSpace(fullPath))
            return NotFound(new { message = "CV ფაილი სერვერზე ვერ მოიძებნა." });

        var ext = Path.GetExtension(cleanFileName).ToLowerInvariant();
        var contentType = ext switch
        {
            ".pdf" => "application/pdf",
            ".docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            ".doc" => "application/msword",
            _ => "application/octet-stream"
        };

        return PhysicalFile(fullPath, contentType, downloadFileName ?? cleanFileName);
    }

    [HttpGet("admin/vacancies")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(List<UnarHireVacancyDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAdminVacancies()
    {
        return Ok(await _hireService.GetAdminVacanciesAsync());
    }

    [HttpPost("admin/vacancies")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(UnarHireVacancyDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> CreateAdminVacancy([FromBody] UpsertUnarHireVacancyDto dto)
    {
        return Ok(await _hireService.CreateAdminVacancyAsync(dto));
    }

    [HttpPut("admin/vacancies/{vacancyId:guid}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(UnarHireVacancyDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateAdminVacancy(Guid vacancyId, [FromBody] UpsertUnarHireVacancyDto dto)
    {
        return Ok(await _hireService.UpdateAdminVacancyAsync(vacancyId, dto));
    }

    [HttpDelete("admin/vacancies/{vacancyId:guid}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteAdminVacancy(Guid vacancyId)
    {
        await _hireService.DeleteAdminVacancyAsync(vacancyId);
        return NoContent();
    }

    [HttpGet("admin/vacancies/{vacancyId:guid}/ranked-candidates")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(List<UnarHireRankedCandidateDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRankedCandidatesForVacancy(
        Guid vacancyId,
        [FromQuery] bool onlyWithCv = false,
        [FromQuery] bool onlyOptIn = false)
    {
        return Ok(await _hireService.GetRankedCandidatesForVacancyAsync(vacancyId, onlyWithCv, onlyOptIn));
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

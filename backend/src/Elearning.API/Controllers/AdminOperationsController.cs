using System.Security.Claims;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Elearning.API.Controllers;

/// <summary>
/// Advanced administrator operational controls: manual grants, instructor payouts,
/// AI usage telemetry, audit logs, and live system health.
/// </summary>
[Authorize(Roles = "Admin")]
[Route("api/admin/ops")]
public class AdminOperationsController : BaseApiController
{
    private readonly IAdminOperationsService _opsService;

    public AdminOperationsController(IAdminOperationsService opsService)
    {
        _opsService = opsService;
    }

    private string CurrentAdminEmail =>
        User.FindFirstValue(ClaimTypes.Email) ?? User.Identity?.Name ?? "admin";

    private string? ClientIp =>
        HttpContext.Connection.RemoteIpAddress?.ToString();

    [HttpGet("audit-logs")]
    public async Task<IActionResult> GetAuditLogs(
        [FromQuery] string? search = null,
        [FromQuery] string? action = null,
        [FromQuery] int limit = 100)
    {
        var logs = await _opsService.GetAuditLogsAsync(search, action, limit);
        return Ok(logs);
    }

    [HttpPost("users/{id:guid}/grant-subscription")]
    public async Task<IActionResult> GrantSubscription(Guid id, [FromBody] AdminGrantSubscriptionDto dto)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            await _opsService.GrantSubscriptionAsync(id, dto, CurrentUserId.Value, CurrentAdminEmail, ClientIp);
            return Ok(new { message = "მომხმარებლის გამოწერა წარმატებით განახლდა." });
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("users/{id:guid}/enrollments")]
    public async Task<IActionResult> GetUserEnrollments(Guid id)
    {
        var items = await _opsService.GetUserEnrollmentsAsync(id);
        return Ok(items);
    }

    [HttpPost("users/{id:guid}/enroll")]
    public async Task<IActionResult> ManualEnroll(Guid id, [FromBody] AdminManualEnrollDto dto)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            await _opsService.ManualEnrollAsync(id, dto, CurrentUserId.Value, CurrentAdminEmail, ClientIp);
            return Ok(new { message = "მომხმარებელი წარმატებით ჩაირიცხა კურსზე." });
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("users/{id:guid}/enroll/{courseId:guid}")]
    public async Task<IActionResult> ManualUnenroll(Guid id, Guid courseId)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            await _opsService.ManualUnenrollAsync(id, courseId, CurrentUserId.Value, CurrentAdminEmail, ClientIp);
            return Ok(new { message = "კურსზე წვდომა მოიხსნა." });
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpPost("users/{id:guid}/verify-email")]
    public async Task<IActionResult> VerifyUserEmail(Guid id)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            await _opsService.VerifyUserEmailAsync(id, CurrentUserId.Value, CurrentAdminEmail, ClientIp);
            return Ok(new { message = "ელ-ფოსტა დადასტურდა." });
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpPost("users/{id:guid}/send-password-reset")]
    public async Task<IActionResult> SendPasswordReset(Guid id)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            await _opsService.SendPasswordResetForUserAsync(id, CurrentUserId.Value, CurrentAdminEmail, ClientIp);
            return Ok(new { message = "პაროლის აღდგენის ბმული გაიგზავნა." });
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("payouts")]
    public async Task<IActionResult> GetMonthlyPayouts([FromQuery] string? month = null)
    {
        var summary = await _opsService.GetMonthlyPayoutsAsync(month);
        return Ok(summary);
    }

    [HttpPost("payouts/mark-paid")]
    public async Task<IActionResult> MarkPayoutPaid([FromBody] MarkInstructorPayoutPaidDto dto)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            var row = await _opsService.MarkPayoutPaidAsync(dto, CurrentUserId.Value, CurrentAdminEmail, ClientIp);
            return Ok(row);
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("ai-usage")]
    public async Task<IActionResult> GetAiUsage([FromQuery] int days = 30)
    {
        var data = await _opsService.GetAiUsageOverviewAsync(days);
        return Ok(data);
    }

    [HttpGet("system/health")]
    public async Task<IActionResult> GetSystemHealth()
    {
        var health = await _opsService.GetSystemHealthAsync();
        return Ok(health);
    }

    [HttpPost("system/test-email")]
    public async Task<IActionResult> SendTestEmail([FromBody] AdminTestEmailDto dto)
    {
        if (!CurrentUserId.HasValue) return Unauthorized();
        try
        {
            await _opsService.SendTestEmailAsync(dto.ToEmail, CurrentUserId.Value, CurrentAdminEmail, ClientIp);
            return Ok(new { message = $"სატესტო შეტყობინება გაიგზავნა მისამართზე {dto.ToEmail}." });
        }
        catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }
}

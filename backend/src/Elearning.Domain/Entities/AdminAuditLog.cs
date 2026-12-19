using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Immutable audit trail of sensitive administrator actions on the platform.
/// </summary>
public class AdminAuditLog : BaseEntity
{
    public Guid AdminUserId { get; set; }
    public string AdminEmail { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string TargetType { get; set; } = string.Empty;
    public string? TargetId { get; set; }
    public string? TargetLabel { get; set; }
    public string? Details { get; set; }
    public string? IpAddress { get; set; }
}

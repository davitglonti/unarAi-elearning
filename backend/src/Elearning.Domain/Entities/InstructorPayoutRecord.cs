using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Monthly instructor payout settlement record managed from the Admin Panel.
/// </summary>
public class InstructorPayoutRecord : BaseEntity
{
    public Guid InstructorId { get; set; }
    public User? Instructor { get; set; }

    /// <summary>
    /// Settlement period in YYYY-MM format (e.g., "2026-12").
    /// </summary>
    public string PeriodMonth { get; set; } = string.Empty;

    public decimal AmountGel { get; set; }
    public double WatchTimeMinutes { get; set; }
    public double SharePercent { get; set; }

    /// <summary>
    /// "Pending" or "Paid".
    /// </summary>
    public string Status { get; set; } = "Pending";

    public string? BankIban { get; set; }
    public string? TransferReference { get; set; }
    public string? AdminNote { get; set; }
    public DateTime? PaidAt { get; set; }
    public Guid? PaidByAdminId { get; set; }
}

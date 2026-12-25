using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Persisted mini-game attempt and score record used for all-time/weekly/monthly best scores
/// and server-enforced daily attempt limits (3/day for non-Pro, unlimited for Pro).
/// </summary>
public class GameScoreRecord : BaseEntity
{
    public Guid UserId { get; set; }
    public User? User { get; set; }
    public string GameType { get; set; } = "blitz"; // blitz | match | order
    public string Category { get; set; } = "all";
    public int Score { get; set; }
    public int BestStreak { get; set; }
    public int CorrectCount { get; set; }
    public int AnsweredCount { get; set; }
    public int DurationSeconds { get; set; }
    public bool IsCompleted { get; set; }
    public DateTime PlayedAt { get; set; } = DateTime.UtcNow;
    /// <summary>
    /// Calendar day key (yyyy-MM-dd) in Georgia Standard Time (UTC+4) for consistent daily limits.
    /// </summary>
    public string DayKey { get; set; } = string.Empty;
}

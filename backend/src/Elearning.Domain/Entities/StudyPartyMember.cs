using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Participant membership inside a Study Party room.
/// Tracks whether a non-Pro user consumed one of their 2 monthly free guest-pass lessons.
/// </summary>
public class StudyPartyMember : BaseEntity
{
    public Guid RoomId { get; set; }
    public StudyPartyRoom? Room { get; set; }
    public Guid UserId { get; set; }
    public User? User { get; set; }
    public string Role { get; set; } = "Guest"; // Host | Guest
    public bool UsedFreeGuestPass { get; set; }
    /// <summary>
    /// Calendar month key (yyyy-MM) in Georgia Standard Time (UTC+4) for monthly 2-lecture guest limit.
    /// </summary>
    public string MonthKey { get; set; } = string.Empty;
    public Guid LessonId { get; set; }
    public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
    public DateTime LastSeenAt { get; set; } = DateTime.UtcNow;
}

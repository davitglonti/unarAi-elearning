using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Shared watch-together (Study Party) room synchronized in real time via SignalR.
/// Supports up to 4 participants (host + up to 3 friends).
/// </summary>
public class StudyPartyRoom : BaseEntity
{
    public string Code { get; set; } = string.Empty;
    public Guid HostUserId { get; set; }
    public User? HostUser { get; set; }
    public Guid CourseId { get; set; }
    public Course? Course { get; set; }
    public Guid LessonId { get; set; }
    public Lesson? Lesson { get; set; }
    public int MaxParticipants { get; set; } = 4;
    public bool IsActive { get; set; } = true;
    public DateTime ExpiresAt { get; set; } = DateTime.UtcNow.AddHours(12);
    public int LastPositionSeconds { get; set; }
    public bool LastIsPlaying { get; set; }
    public double LastPlaybackRate { get; set; } = 1.0;
    public DateTime? LastSyncAtUtc { get; set; }

    public ICollection<StudyPartyMember> Members { get; set; } = new List<StudyPartyMember>();
    public ICollection<StudyPartyMessage> Messages { get; set; } = new List<StudyPartyMessage>();
}

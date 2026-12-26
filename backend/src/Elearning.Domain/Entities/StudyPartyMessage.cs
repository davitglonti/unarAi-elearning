using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Persisted chat message or shared AI Mentor Q&amp;A entry inside a Study Party room.
/// </summary>
public class StudyPartyMessage : BaseEntity
{
    public Guid RoomId { get; set; }
    public StudyPartyRoom? Room { get; set; }
    public Guid? UserId { get; set; }
    public User? User { get; set; }
    public string SenderName { get; set; } = string.Empty;
    public string MessageType { get; set; } = "chat"; // chat | ai_question | ai_answer | system
    public string Content { get; set; } = string.Empty;
    public int? VideoTimestampSeconds { get; set; }
    public DateTime SentAtUtc { get; set; } = DateTime.UtcNow;
}

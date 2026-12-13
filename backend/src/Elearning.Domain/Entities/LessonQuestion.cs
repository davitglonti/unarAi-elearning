using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Stores a lesson Q&A question or reply posted by a student or instructor.
/// </summary>
public class LessonQuestion : BaseEntity
{
    public Guid UserId { get; set; }
    public User? User { get; set; }

    public Guid LessonId { get; set; }
    public Lesson? Lesson { get; set; }

    public Guid? ParentQuestionId { get; set; }
    public LessonQuestion? ParentQuestion { get; set; }

    public int? VideoTimestampSeconds { get; set; }
    public string Content { get; set; } = string.Empty;
    public bool IsEdited { get; set; }
}

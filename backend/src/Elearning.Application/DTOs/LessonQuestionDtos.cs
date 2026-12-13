namespace Elearning.Application.DTOs;

public class LessonQuestionReplyDto
{
    public Guid Id { get; set; }
    public Guid AuthorId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
    public string? AuthorAvatarUrl { get; set; }
    public string AuthorRole { get; set; } = "Student";
    public bool AuthorIsPro { get; set; }
    public bool AuthorIsB2B { get; set; }
    public string Content { get; set; } = string.Empty;
    public bool IsEdited { get; set; }
    public bool IsMine { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class LessonQuestionDto
{
    public Guid Id { get; set; }
    public Guid LessonId { get; set; }
    public Guid AuthorId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
    public string? AuthorAvatarUrl { get; set; }
    public string AuthorRole { get; set; } = "Student";
    public bool AuthorIsPro { get; set; }
    public bool AuthorIsB2B { get; set; }
    public int? VideoTimestampSeconds { get; set; }
    public string Content { get; set; } = string.Empty;
    public bool IsEdited { get; set; }
    public bool IsMine { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<LessonQuestionReplyDto> Replies { get; set; } = new();
}

public class CreateLessonQuestionDto
{
    public int? VideoTimestampSeconds { get; set; }
    public string Content { get; set; } = string.Empty;
}

public class UpdateLessonQuestionDto
{
    public string Content { get; set; } = string.Empty;
}

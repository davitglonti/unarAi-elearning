using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Tracks an adaptive live AI voice technical interview session (UnarHire)
/// tied to a specific course completion, recording server-verified transcripts and scorecard metrics.
/// </summary>
public class UnarHireInterview : BaseEntity
{
    public Guid UserId { get; set; }
    public User? User { get; set; }

    public Guid CourseId { get; set; }
    public Course? Course { get; set; }

    public string Language { get; set; } = "ka"; // "ka" or "en"
    public string Status { get; set; } = "Pending"; // Pending, Active, Completed, Incomplete, Failed
    public bool IsPracticeMode { get; set; }

    /// <summary>
    /// Objectively calibrated level determined by the AI from the student's experience and answers:
    /// Starter | Junior | Strong Junior | Middle
    /// </summary>
    public string? AssessedLevel { get; set; }

    public string? ExperienceLevel { get; set; }
    public string? ExperienceSummary { get; set; }
    public bool ExperienceVerified { get; set; }

    public int OverallScore { get; set; }
    public int TechnicalDepthScore { get; set; }
    public int PracticalThinkingScore { get; set; }
    public int CommunicationScore { get; set; }

    public int DurationSeconds { get; set; }
    public int StudentWordCount { get; set; }
    public int TabSwitchCount { get; set; }
    public int LongPauseCount { get; set; }

    public string? TranscriptJson { get; set; }
    public string? StrengthsJson { get; set; }
    public string? WeakTopicsJson { get; set; }
    public string? QuestionReviewsJson { get; set; }
    public string? Summary { get; set; }

    public DateTime? StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}

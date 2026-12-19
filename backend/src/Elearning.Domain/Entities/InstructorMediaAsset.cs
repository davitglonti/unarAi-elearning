using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Tracks instructor-uploaded video assets with content fingerprint deduplication,
/// Bunny Stream TUS identifiers, and persistent background AI analysis results.
/// Prevents duplicate uploads and duplicate AI token spend across interrupted sessions.
/// </summary>
public class InstructorMediaAsset : BaseEntity
{
    public Guid InstructorId { get; set; }
    public User? Instructor { get; set; }

    /// <summary>
    /// Fast deterministic fingerprint: v1:{fileSize}:{first1MbSha256}:{last1MbSha256}
    /// </summary>
    public string FileHash { get; set; } = string.Empty;

    public string OriginalFileName { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public int DurationMinutes { get; set; }

    public string? BunnyVideoId { get; set; }
    public string VideoUrl { get; set; } = string.Empty;

    /// <summary>
    /// "Uploading" | "Queued" | "Analyzing" | "Ready" | "Failed"
    /// </summary>
    public string AnalysisStatus { get; set; } = "Uploading";

    /// <summary>
    /// Whether background AI analysis should also generate a 20-30 question quiz bank.
    /// Set to false when instructor prefers writing quizzes manually (saves AI output tokens).
    /// </summary>
    public bool GenerateAiQuiz { get; set; } = true;

    public string? SuggestedTitle { get; set; }
    public string? SuggestedDescription { get; set; }
    public string? AiAnalysisJson { get; set; }
    public string? ErrorMessage { get; set; }
    public DateTime? AnalyzedAt { get; set; }
}

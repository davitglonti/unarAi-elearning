using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Verified student career profile & auto-generated AI CV (UnarPass),
/// strictly hidden from partner employers unless the student opts in.
/// </summary>
public class UnarPassProfile : BaseEntity
{
    public Guid UserId { get; set; }
    public User? User { get; set; }

    public string PublicSlug { get; set; } = string.Empty;
    public Guid? LatestInterviewId { get; set; }
    public UnarHireInterview? LatestInterview { get; set; }

    public string? Headline { get; set; }
    public string? SkillsJson { get; set; }
    public string? AiCvJson { get; set; }
    public string? UploadedCvUrl { get; set; }
    public string? UploadedCvFileName { get; set; }
    public string? CustomCvNotes { get; set; }
    public DateTime? CvUpdatedAt { get; set; }

    /// <summary>
    /// Strict opt-in consent: must be explicitly enabled by the student before appearing to partner employers.
    /// </summary>
    public bool IsDiscoverableByEmployers { get; set; } = false;
}

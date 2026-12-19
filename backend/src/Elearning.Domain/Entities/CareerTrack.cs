using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Curated multi-course Career Track / Learning Roadmap with unified progression,
/// optional final capstone project, and track-level accreditation certificate.
/// </summary>
public class CareerTrack : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Subtitle { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? ThumbnailUrl { get; set; }
    public string Level { get; set; } = "Beginner"; // Beginner, Intermediate, Advanced
    public string? TargetRole { get; set; }
    public int EstimatedHours { get; set; }
    public string? CapstoneTitle { get; set; }
    public string? CapstonePrompt { get; set; }
    public bool IsPublished { get; set; } = true;
    public int OrderIndex { get; set; }

    public ICollection<CareerTrackCourse> Courses { get; set; } = new List<CareerTrackCourse>();
    public ICollection<CareerTrackEnrollment> Enrollments { get; set; } = new List<CareerTrackEnrollment>();
    public ICollection<TrackCapstoneSubmission> CapstoneSubmissions { get; set; } = new List<TrackCapstoneSubmission>();
    public ICollection<TrackCertificate> Certificates { get; set; } = new List<TrackCertificate>();
}

public class CareerTrackCourse : BaseEntity
{
    public Guid TrackId { get; set; }
    public CareerTrack? Track { get; set; }

    public Guid CourseId { get; set; }
    public Course? Course { get; set; }

    public int StepOrder { get; set; }
    public bool IsRequired { get; set; } = true;
}

public class CareerTrackEnrollment : BaseEntity
{
    public Guid UserId { get; set; }
    public User? User { get; set; }

    public Guid TrackId { get; set; }
    public CareerTrack? Track { get; set; }

    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }
}

public class TrackCapstoneSubmission : BaseEntity
{
    public Guid UserId { get; set; }
    public User? User { get; set; }

    public Guid TrackId { get; set; }
    public CareerTrack? Track { get; set; }

    public string ProjectUrl { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public string Status { get; set; } = "Pending"; // Pending, Approved, NeedsRevision
    public int? Score { get; set; }
    public string? Feedback { get; set; }
    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ReviewedAt { get; set; }
}

public class TrackCertificate : BaseEntity
{
    public Guid UserId { get; set; }
    public User? User { get; set; }

    public Guid TrackId { get; set; }
    public CareerTrack? Track { get; set; }

    public string CertificateNumber { get; set; } = string.Empty;
    public string VerificationHash { get; set; } = string.Empty;
    public DateTime IssuedAt { get; set; } = DateTime.UtcNow;
    public bool IsPublic { get; set; } = true;
}

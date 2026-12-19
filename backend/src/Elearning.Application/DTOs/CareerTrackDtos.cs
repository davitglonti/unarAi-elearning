namespace Elearning.Application.DTOs;

public class CareerTrackSummaryDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Subtitle { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? ThumbnailUrl { get; set; }
    public string Level { get; set; } = "Beginner";
    public string? TargetRole { get; set; }
    public int EstimatedHours { get; set; }
    public bool HasCapstone { get; set; }
    public bool IsPublished { get; set; }
    public int OrderIndex { get; set; }
    public int CoursesCount { get; set; }
    public int EnrolledCount { get; set; }

    // Student-specific progress (hydrated when authenticated)
    public bool IsEnrolled { get; set; }
    public int CompletedCoursesCount { get; set; }
    public int ProgressPercentage { get; set; }
    public bool HasCertificate { get; set; }
    public string? CapstoneStatus { get; set; }
    public Guid? NextCourseId { get; set; }
    public string? NextCourseSlug { get; set; }
    public string? NextCourseTitle { get; set; }
    public int? NextStepOrder { get; set; }
    public List<string> CourseTitles { get; set; } = new();
}

public class CareerTrackStepDto
{
    public Guid CourseId { get; set; }
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? ThumbnailUrl { get; set; }
    public string InstructorName { get; set; } = string.Empty;
    public string Level { get; set; } = "Beginner";
    public int TotalDurationMinutes { get; set; }
    public int LessonsCount { get; set; }
    public int CompletedLessonsCount { get; set; }
    public int ProgressPercentage { get; set; }
    public int StepOrder { get; set; }
    public bool IsRequired { get; set; }
    public bool HasAccess { get; set; }
    public bool IsCompleted { get; set; }
    public string Status { get; set; } = "Upcoming"; // Completed, Current, Upcoming
}

public class TrackCapstoneSubmissionDto
{
    public Guid Id { get; set; }
    public Guid TrackId { get; set; }
    public string TrackTitle { get; set; } = string.Empty;
    public Guid UserId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public string StudentEmail { get; set; } = string.Empty;
    public string ProjectUrl { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public string Status { get; set; } = "Pending";
    public int? Score { get; set; }
    public string? Feedback { get; set; }
    public DateTime SubmittedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }
}

public class TrackCertificateDto
{
    public Guid Id { get; set; }
    public Guid TrackId { get; set; }
    public string TrackTitle { get; set; } = string.Empty;
    public string TrackSlug { get; set; } = string.Empty;
    public string? TargetRole { get; set; }
    public Guid UserId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public string CertificateNumber { get; set; } = string.Empty;
    public string VerificationHash { get; set; } = string.Empty;
    public DateTime IssuedAt { get; set; }
    public bool IsPublic { get; set; }
    public int CoursesCount { get; set; }
}

public class CareerTrackDetailDto : CareerTrackSummaryDto
{
    public string? CapstoneTitle { get; set; }
    public string? CapstonePrompt { get; set; }
    public bool AllRequiredCoursesCompleted { get; set; }
    public bool CapstoneUnlocked { get; set; }
    public bool CanClaimCertificate { get; set; }
    public List<CareerTrackStepDto> Steps { get; set; } = new();
    public TrackCapstoneSubmissionDto? MyCapstone { get; set; }
    public TrackCertificateDto? MyCertificate { get; set; }
}

public class UpsertCareerTrackCourseItemDto
{
    public Guid CourseId { get; set; }
    public int StepOrder { get; set; }
    public bool IsRequired { get; set; } = true;
}

public class UpsertCareerTrackDto
{
    public string Title { get; set; } = string.Empty;
    public string? Slug { get; set; }
    public string? Subtitle { get; set; }
    public string? Description { get; set; }
    public string? ThumbnailUrl { get; set; }
    public string? Level { get; set; }
    public string? TargetRole { get; set; }
    public int EstimatedHours { get; set; }
    public string? CapstoneTitle { get; set; }
    public string? CapstonePrompt { get; set; }
    public bool IsPublished { get; set; } = true;
    public int OrderIndex { get; set; }
    public List<UpsertCareerTrackCourseItemDto> Courses { get; set; } = new();
}

public class SubmitTrackCapstoneDto
{
    public string ProjectUrl { get; set; } = string.Empty;
    public string? Notes { get; set; }
}

public class ReviewTrackCapstoneDto
{
    public string Status { get; set; } = "Approved"; // Approved or NeedsRevision
    public int? Score { get; set; }
    public string? Feedback { get; set; }
}

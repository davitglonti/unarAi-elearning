namespace Elearning.Application.DTOs;

public class UnarHireConfigDto
{
    public decimal PriceGel { get; set; } = 0m;
    public int AttemptsPerCourse { get; set; } = 2;
    public bool IsFreeTrial => PriceGel <= 0m;
}

public class UnarHireEligibleCourseDto
{
    public Guid CourseId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Slug { get; set; }
    public string? ThumbnailUrl { get; set; }
    public string? CategoryName { get; set; }
    public int ProgressPercentage { get; set; }
    public bool HasCertificate { get; set; }
    public bool HasCompletedInterview { get; set; }
    public int? BestScore { get; set; }
    public string? BestAssessedLevel { get; set; }
    public int AttemptsUsed { get; set; }
    public int AttemptsRemaining { get; set; }
}

public class UnarHireWeakTopicDto
{
    public string Topic { get; set; } = string.Empty;
    public string Feedback { get; set; } = string.Empty;
    public Guid? LessonId { get; set; }
    public string? LessonTitle { get; set; }
}

public class UnarHireQuestionReviewDto
{
    public string Question { get; set; } = string.Empty;
    public string YourAnswer { get; set; } = string.Empty;
    public string Feedback { get; set; } = string.Empty;
    public string SeniorAnswer { get; set; } = string.Empty;
}

public class UnarHireTranscriptTurnDto
{
    public string Speaker { get; set; } = string.Empty; // "interviewer" | "candidate"
    public string Text { get; set; } = string.Empty;
}

public class UnarHireInterviewDetailDto
{
    public Guid Id { get; set; }
    public Guid CourseId { get; set; }
    public string CourseTitle { get; set; } = string.Empty;
    public string Language { get; set; } = "ka";
    public string Status { get; set; } = "Pending";
    public bool IsPracticeMode { get; set; }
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
    public string? Summary { get; set; }
    public List<string> Strengths { get; set; } = new();
    public List<UnarHireWeakTopicDto> WeakTopics { get; set; } = new();
    public List<UnarHireQuestionReviewDto> QuestionReviews { get; set; } = new();
    public List<UnarHireTranscriptTurnDto> Transcript { get; set; } = new();
    public DateTime CreatedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}

public class UnarHireCvDto
{
    public string FullName { get; set; } = string.Empty;
    public string Headline { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public List<string> Skills { get; set; } = new();
    public List<string> TargetRoles { get; set; } = new();
    public List<string> VerifiedCourses { get; set; } = new();
    public List<string> PracticalProjects { get; set; } = new();
    public string? AssessedLevel { get; set; }
    public int? VerifiedScore { get; set; }
    public int? TechnicalDepthScore { get; set; }
    public int? PracticalThinkingScore { get; set; }
    public int? CommunicationScore { get; set; }
    public string? ExperienceLevel { get; set; }
    public string? ExperienceSummary { get; set; }
    public bool ExperienceVerified { get; set; }
}

public class UnarPassProfileDto
{
    public Guid Id { get; set; }
    public string PublicSlug { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public string? AvatarUrl { get; set; }
    public string? Headline { get; set; }
    public bool IsDiscoverableByEmployers { get; set; }
    public string? AssessedLevel { get; set; }
    public int? VerifiedScore { get; set; }
    public int? TechnicalDepthScore { get; set; }
    public int? PracticalThinkingScore { get; set; }
    public int? CommunicationScore { get; set; }
    public string? ExperienceLevel { get; set; }
    public string? ExperienceSummary { get; set; }
    public bool ExperienceVerified { get; set; }
    public string? VerifiedCourseTitle { get; set; }
    public List<string> Skills { get; set; } = new();
    public List<UnarPassVerifiedInterviewDto> VerifiedInterviews { get; set; } = new();
    public UnarHireCvDto? AiCv { get; set; }
    public string? UploadedCvUrl { get; set; }
    public string? UploadedCvFileName { get; set; }
    public string? CustomCvNotes { get; set; }
    public DateTime? CvUpdatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class UnarPassVerifiedInterviewDto
{
    public Guid InterviewId { get; set; }
    public Guid CourseId { get; set; }
    public string CourseTitle { get; set; } = string.Empty;
    public string AssessedLevel { get; set; } = string.Empty;
    public int OverallScore { get; set; }
    public int TechnicalDepthScore { get; set; }
    public int PracticalThinkingScore { get; set; }
    public int CommunicationScore { get; set; }
    public string? ExperienceLevel { get; set; }
    public DateTime CompletedAt { get; set; }
}

public class UnarHireHubDto
{
    public UnarHireConfigDto Config { get; set; } = new();
    public List<UnarHireEligibleCourseDto> EligibleCourses { get; set; } = new();
    public List<UnarHireInterviewDetailDto> Interviews { get; set; } = new();
    public UnarPassProfileDto? PassProfile { get; set; }
}

public class StartUnarHireInterviewDto
{
    public Guid CourseId { get; set; }
    public string Language { get; set; } = "ka";
    public bool IsPracticeMode { get; set; } = false;
    public string InterviewerStyle { get; set; } = "mentor"; // "mentor" | "strict"
}

public class StartUnarHireInterviewResponseDto
{
    public Guid InterviewId { get; set; }
    public string CourseTitle { get; set; } = string.Empty;
    public string Language { get; set; } = "ka";
    public string WsPath { get; set; } = string.Empty;
    public string WsTicket { get; set; } = string.Empty;
    public int MaxDurationSeconds { get; set; } = 600;
}

public class UpdateUnarPassOptInDto
{
    public bool IsDiscoverableByEmployers { get; set; }
    public string? Headline { get; set; }
}

public class UpdateUnarHireAdminConfigDto
{
    public decimal PriceGel { get; set; }
    public int AttemptsPerCourse { get; set; } = 2;
}

public class UnarHireAdminCandidateDto
{
    public Guid InterviewId { get; set; }
    public Guid UserId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public string StudentEmail { get; set; } = string.Empty;
    public string? AvatarUrl { get; set; }
    public Guid CourseId { get; set; }
    public string CourseTitle { get; set; } = string.Empty;
    public string Language { get; set; } = "ka";
    public string? AssessedLevel { get; set; }
    public int OverallScore { get; set; }
    public int TechnicalDepthScore { get; set; }
    public int PracticalThinkingScore { get; set; }
    public int CommunicationScore { get; set; }
    public string? ExperienceLevel { get; set; }
    public string? ExperienceSummary { get; set; }
    public bool ExperienceVerified { get; set; }
    public int DurationSeconds { get; set; }
    public int TabSwitchCount { get; set; }
    public int LongPauseCount { get; set; }
    public string? Summary { get; set; }
    public List<string> Skills { get; set; } = new();
    public List<UnarHireTranscriptTurnDto> Transcript { get; set; } = new();
    public string? PublicSlug { get; set; }
    public bool IsDiscoverableByEmployers { get; set; }
    public string? Headline { get; set; }
    public string? UploadedCvUrl { get; set; }
    public string? UploadedCvFileName { get; set; }
    public string? CustomCvNotes { get; set; }
    public DateTime? CompletedAt { get; set; }
}

public class SaveUnarPassCvDto
{
    public string? UploadedCvUrl { get; set; }
    public string? UploadedCvFileName { get; set; }
    public string? CustomCvNotes { get; set; }
    public string? Headline { get; set; }
    public List<string>? Skills { get; set; }
    public bool? IsDiscoverableByEmployers { get; set; }
    [System.Text.Json.Serialization.JsonIgnore]
    public byte[]? FileBytes { get; set; }
    [System.Text.Json.Serialization.JsonIgnore]
    public string? FileContentType { get; set; }
}

public class UnarHireVacancyDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? CompanyName { get; set; }
    public string? Description { get; set; }
    public List<string> RequiredSkills { get; set; } = new();
    public string MinLevel { get; set; } = "Starter";
    public int MinScore { get; set; }
    public Guid? PreferredCourseId { get; set; }
    public string? PreferredCourseTitle { get; set; }
    public bool RequireUploadedCv { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class UpsertUnarHireVacancyDto
{
    public string Title { get; set; } = string.Empty;
    public string? CompanyName { get; set; }
    public string? Description { get; set; }
    public List<string> RequiredSkills { get; set; } = new();
    public string MinLevel { get; set; } = "Starter";
    public int MinScore { get; set; }
    public Guid? PreferredCourseId { get; set; }
    public bool RequireUploadedCv { get; set; }
    public bool IsActive { get; set; } = true;
}

public class UnarHireRankedCandidateDto
{
    public int Rank { get; set; }
    public int StrengthScore { get; set; }
    public Guid UserId { get; set; }
    public Guid? InterviewId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public string StudentEmail { get; set; } = string.Empty;
    public string? AvatarUrl { get; set; }
    public string? Headline { get; set; }
    public string? AssessedLevel { get; set; }
    public int? OverallScore { get; set; }
    public int? TechnicalDepthScore { get; set; }
    public int? PracticalThinkingScore { get; set; }
    public int? CommunicationScore { get; set; }
    public string? ExperienceLevel { get; set; }
    public bool ExperienceVerified { get; set; }
    public string? CourseTitle { get; set; }
    public string? PublicSlug { get; set; }
    public bool IsDiscoverableByEmployers { get; set; }
    public string? UploadedCvUrl { get; set; }
    public string? UploadedCvFileName { get; set; }
    public string? CustomCvNotes { get; set; }
    public List<string> Skills { get; set; } = new();
    public List<string> MatchedSkills { get; set; } = new();
    public List<string> MissingSkills { get; set; } = new();
    public DateTime? CvUpdatedAt { get; set; }
}

public class UnarHireMatchedVacancyDto
{
    public Guid VacancyId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? CompanyName { get; set; }
    public string MinLevel { get; set; } = "Starter";
    public string? Description { get; set; }
    public string? PreferredCourseTitle { get; set; }
    public int MatchScore { get; set; }
    public List<string> MatchedSkills { get; set; } = new();
    public List<string> MissingSkills { get; set; } = new();
}

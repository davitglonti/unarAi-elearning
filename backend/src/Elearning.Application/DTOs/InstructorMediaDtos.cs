using Elearning.Application.Interfaces;

namespace Elearning.Application.DTOs;

public class CheckMediaHashRequestDto
{
    public string FileHash { get; set; } = string.Empty;
    public string? OriginalFileName { get; set; }
    public long FileSizeBytes { get; set; }
}

public class CheckMediaHashResponseDto
{
    public bool Found { get; set; }
    public InstructorMediaAssetDto? Asset { get; set; }
}

public class InitTusUploadRequestDto
{
    public string FileHash { get; set; } = string.Empty;
    public string OriginalFileName { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public int DurationMinutes { get; set; }
    public bool GenerateAiQuiz { get; set; } = true;
}

public class InitTusUploadResponseDto
{
    public bool Deduplicated { get; set; }
    public InstructorMediaAssetDto Asset { get; set; } = new();
    public BunnyTusUploadSessionDto? Tus { get; set; }
}

public class CompleteMediaUploadRequestDto
{
    public string? VideoUrl { get; set; }
    public int DurationMinutes { get; set; }
    public bool? GenerateAiQuiz { get; set; }
}

public class RegisterUploadedMediaRequestDto
{
    public string FileHash { get; set; } = string.Empty;
    public string OriginalFileName { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public int DurationMinutes { get; set; }
    public string VideoUrl { get; set; } = string.Empty;
    public string? BunnyVideoId { get; set; }
    public bool GenerateAiQuiz { get; set; } = true;
}

public class RetryMediaAnalysisRequestDto
{
    public bool GenerateAiQuiz { get; set; } = true;
}

public class InstructorMediaAssetDto
{
    public Guid Id { get; set; }
    public string FileHash { get; set; } = string.Empty;
    public string OriginalFileName { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public int DurationMinutes { get; set; }
    public string? BunnyVideoId { get; set; }
    public string VideoUrl { get; set; } = string.Empty;
    public string AnalysisStatus { get; set; } = "Uploading";
    public bool GenerateAiQuiz { get; set; } = true;
    public string? SuggestedTitle { get; set; }
    public string? SuggestedDescription { get; set; }
    public LessonAiAnalysisDto? Analysis { get; set; }
    public string? ErrorMessage { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? AnalyzedAt { get; set; }
}

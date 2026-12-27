namespace Elearning.Application.Interfaces;

public sealed record GalaxyRescueQuestionDto(
    string Id,
    string QuestionText,
    List<string> Options,
    int CorrectIndex
);

public sealed record GalaxyStarDto(
    Guid SectionId,
    Guid CourseId,
    string CourseTitle,
    Guid? FirstLessonId,
    string Title,
    int OrderIndex,
    int TotalLessons,
    int CompletedLessons,
    int StrengthPercent,
    /// <summary>unstarted | solid | fading | dimmed</summary>
    string Status,
    int? DaysSinceReview,
    List<GalaxyRescueQuestionDto> RescueQuestions
);

public sealed record GalaxyConstellationDto(
    Guid CourseId,
    string Title,
    string? Slug,
    int CompletedStars,
    int TotalStars,
    int AverageStrengthPercent,
    List<GalaxyStarDto> Stars
);

public sealed record KnowledgeGalaxyDto(
    string UserDisplayName,
    string? UserAvatarUrl,
    int LevelNumber,
    int TotalXp,
    int LitStarsCount,
    int SolidStarsCount,
    int FadingStarsCount,
    int DimmedStarsCount,
    int TotalStarsCount,
    List<GalaxyConstellationDto> Constellations
);

public sealed record GalaxyRescueSubmitRequest(
    Guid CourseId,
    Guid SectionId,
    int CorrectCount,
    int TotalCount
);

public sealed record GalaxyRescueSubmitResponse(
    bool Rescued,
    int NewStrengthPercent,
    string NewStatus,
    int XpAwarded,
    string Message
);

public interface IKnowledgeGalaxyService
{
    Task<KnowledgeGalaxyDto> GetGalaxyAsync(Guid userId);
    Task<GalaxyRescueSubmitResponse> SubmitRescueAsync(Guid userId, GalaxyRescueSubmitRequest request);
}

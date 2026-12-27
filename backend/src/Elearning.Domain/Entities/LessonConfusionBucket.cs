using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Aggregated 10-second video confusion bucket for a lesson.
/// Tracks smart (foreground, non-idle) pauses, rewinds, and AI Mentor opens.
/// </summary>
public class LessonConfusionBucket : BaseEntity
{
    public Guid LessonId { get; set; }
    public Lesson? Lesson { get; set; }
    /// <summary>Start of the 10-second bucket in seconds (0, 10, 20, ...).</summary>
    public int BucketStartSec { get; set; }
    public int RewindCount { get; set; }
    public int PauseCount { get; set; }
    public int AiAskCount { get; set; }
    public int UniqueUsersCount { get; set; }
    /// <summary>Compact JSON array of distinct user GUIDs (capped) for unique viewer counts without extra joins.</summary>
    public string SeenUserIdsJson { get; set; } = "[]";
}

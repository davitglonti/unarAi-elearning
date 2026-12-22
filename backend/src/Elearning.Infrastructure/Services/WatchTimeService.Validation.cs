using Elearning.Domain.Entities;
using Elearning.Domain.Enums;

namespace Elearning.Infrastructure.Services;

public partial class WatchTimeService
{
    private static readonly string[] GeorgianDayLabels =
    {
        "ორშ", "სამ", "ოთხ", "ხუთ", "პარ", "შაბ", "კვი"
    };

    private static int NormalizeTimezoneOffset(int offsetMinutes) =>
        Math.Clamp(offsetMinutes, -720, 840);

    private static DateTime EnsureUtc(DateTime value) =>
        value.Kind switch
        {
            DateTimeKind.Utc => value,
            DateTimeKind.Local => value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
        };

    private const int MaxVideoHeartbeatSeconds = 30;
    private const int MaxBackgroundAudioFlushSeconds = 1800; // 30 minutes max single background-audio resume flush

    private static void ValidateRecordWatchTimeInput(
        Guid userId,
        Guid courseId,
        Guid lessonId,
        int watchedSeconds,
        int? currentPositionSeconds,
        bool isBackgroundAudio = false)
    {
        if (watchedSeconds <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(watchedSeconds), "Watched seconds must be greater than 0.");
        }

        var maxAllowed = isBackgroundAudio ? MaxBackgroundAudioFlushSeconds : MaxVideoHeartbeatSeconds;
        if (watchedSeconds > maxAllowed)
        {
            throw new ArgumentOutOfRangeException(
                nameof(watchedSeconds),
                isBackgroundAudio
                    ? $"Background audio flush cannot exceed {MaxBackgroundAudioFlushSeconds} seconds per request."
                    : "Watched seconds cannot exceed 30 seconds per heartbeat.");
        }

        if (currentPositionSeconds.HasValue && currentPositionSeconds.Value < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(currentPositionSeconds), "Playback position cannot be negative.");
        }

        if (currentPositionSeconds.HasValue && currentPositionSeconds.Value > 86400)
        {
            throw new ArgumentOutOfRangeException(nameof(currentPositionSeconds), "Playback position exceeds maximum allowed duration.");
        }

        if (userId == Guid.Empty)
        {
            throw new UnauthorizedAccessException("Authenticated user context is required.");
        }

        if (courseId == Guid.Empty)
        {
            throw new ArgumentException("Valid CourseId is required.", nameof(courseId));
        }

        if (lessonId == Guid.Empty)
        {
            throw new ArgumentException("Valid LessonId is required.", nameof(lessonId));
        }
    }

    private static bool IsCoursePublished(Course course) =>
        !course.IsDeleted
        && course.IsPublished
        && string.Equals(course.ApprovalStatus, "Approved", StringComparison.OrdinalIgnoreCase);

    private static bool IsInstructorOrAdmin(User user, Course course) =>
        user.Role == UserRole.Admin
        || course.InstructorId == user.Id
        || (!string.IsNullOrWhiteSpace(user.Email)
            && course.Instructor != null
            && string.Equals(course.Instructor.Email, user.Email, StringComparison.OrdinalIgnoreCase));
}

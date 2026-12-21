using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Manages curated multi-course Career Tracks / Learning Roadmaps,
/// unified student progress, final capstone submissions, and track accreditation certificates.
/// </summary>
public class CareerTrackService : ICareerTrackService
{
    private readonly ElearningDbContext _context;
    private readonly ICourseAccessService _courseAccessService;
    private readonly INotificationService? _notificationService;

    public CareerTrackService(
        ElearningDbContext context,
        ICourseAccessService? courseAccessService = null,
        INotificationService? notificationService = null)
    {
        _context = context;
        _courseAccessService = courseAccessService ?? new CourseAccessService(_context);
        _notificationService = notificationService;
    }

    public async Task<List<CareerTrackSummaryDto>> GetPublishedTracksAsync(Guid? userId = null)
    {
        var tracks = await LoadTracksQuery(includeUnpublished: false)
            .OrderBy(t => t.OrderIndex)
            .ThenByDescending(t => t.CreatedAt)
            .ToListAsync();

        var details = await BuildTrackDetailsBatchAsync(tracks, userId);
        return details.Cast<CareerTrackSummaryDto>().ToList();
    }

    public async Task<List<CareerTrackSummaryDto>> GetMyTracksAsync(Guid userId)
    {
        var enrolledTrackIds = await _context.CareerTrackEnrollments
            .AsNoTracking()
            .Where(e => e.UserId == userId)
            .OrderByDescending(e => e.StartedAt)
            .Select(e => e.TrackId)
            .ToListAsync();

        if (enrolledTrackIds.Count == 0)
            return new List<CareerTrackSummaryDto>();

        var tracks = await LoadTracksQuery(includeUnpublished: false)
            .Where(t => enrolledTrackIds.Contains(t.Id))
            .ToListAsync();

        var details = await BuildTrackDetailsBatchAsync(tracks, userId);
        var orderMap = enrolledTrackIds
            .Select((id, idx) => (id, idx))
            .ToDictionary(x => x.id, x => x.idx);

        return details
            .OrderBy(d => orderMap.TryGetValue(d.Id, out var i) ? i : int.MaxValue)
            .Cast<CareerTrackSummaryDto>()
            .ToList();
    }

    public async Task<CareerTrackDetailDto?> GetTrackBySlugAsync(string slug, Guid? userId = null, bool allowUnpublished = false)
    {
        var cleanSlug = (slug ?? string.Empty).Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(cleanSlug))
            return null;

        var query = LoadTracksQuery(includeUnpublished: allowUnpublished);
        CareerTrack? track = null;

        if (Guid.TryParse(cleanSlug, out var trackGuid))
        {
            track = await query.FirstOrDefaultAsync(t => t.Id == trackGuid);
        }
        track ??= await query.FirstOrDefaultAsync(t => t.Slug.ToLower() == cleanSlug);

        if (track == null)
            return null;

        var list = await BuildTrackDetailsBatchAsync(new List<CareerTrack> { track }, userId);
        return list.FirstOrDefault();
    }

    public async Task<CareerTrackDetailDto> StartTrackAsync(Guid userId, Guid trackId)
    {
        var track = await LoadTracksQuery(includeUnpublished: false)
            .FirstOrDefaultAsync(t => t.Id == trackId)
            ?? throw new KeyNotFoundException("სასწავლო ბილიკი ვერ მოიძებნა.");

        var existing = await _context.CareerTrackEnrollments
            .FirstOrDefaultAsync(e => e.UserId == userId && e.TrackId == trackId);

        if (existing == null)
        {
            _context.CareerTrackEnrollments.Add(new CareerTrackEnrollment
            {
                UserId = userId,
                TrackId = trackId,
                StartedAt = DateTime.UtcNow
            });
            await _context.SaveChangesAsync();
        }

        var detail = (await BuildTrackDetailsBatchAsync(new List<CareerTrack> { track }, userId)).First();
        return detail;
    }

    public async Task<TrackCapstoneSubmissionDto> SubmitCapstoneAsync(Guid userId, Guid trackId, SubmitTrackCapstoneDto dto)
    {
        var track = await LoadTracksQuery(includeUnpublished: false)
            .FirstOrDefaultAsync(t => t.Id == trackId)
            ?? throw new KeyNotFoundException("სასწავლო ბილიკი ვერ მოიძებნა.");

        if (string.IsNullOrWhiteSpace(track.CapstonePrompt))
            throw new InvalidOperationException("ამ ბილიკს საფინალო პროექტი არ აქვს განსაზღვრული.");

        var cleanUrl = NormalizeSafeProjectUrl(dto.ProjectUrl);
        var cleanNotes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim();

        var detail = (await BuildTrackDetailsBatchAsync(new List<CareerTrack> { track }, userId)).First();
        if (!detail.AllRequiredCoursesCompleted)
            throw new InvalidOperationException("საფინალო პროექტის ჩასაბარებლად ჯერ ბილიკის ყველა სავალდებულო კურსი უნდა დაასრულოთ.");

        // Ensure enrollment exists
        var enrollment = await _context.CareerTrackEnrollments
            .FirstOrDefaultAsync(e => e.UserId == userId && e.TrackId == trackId);
        if (enrollment == null)
        {
            enrollment = new CareerTrackEnrollment
            {
                UserId = userId,
                TrackId = trackId,
                StartedAt = DateTime.UtcNow
            };
            _context.CareerTrackEnrollments.Add(enrollment);
        }

        var existing = await _context.TrackCapstoneSubmissions
            .OrderByDescending(s => s.SubmittedAt)
            .FirstOrDefaultAsync(s => s.UserId == userId && s.TrackId == trackId);

        if (existing != null && string.Equals(existing.Status, "Approved", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("თქვენი საფინალო პროექტი უკვე დადასტურებულია.");

        var now = DateTime.UtcNow;
        TrackCapstoneSubmission submission;
        if (existing != null)
        {
            existing.ProjectUrl = cleanUrl;
            existing.Notes = cleanNotes;
            existing.Status = "Pending";
            existing.SubmittedAt = now;
            existing.ReviewedAt = null;
            submission = existing;
        }
        else
        {
            submission = new TrackCapstoneSubmission
            {
                UserId = userId,
                TrackId = trackId,
                ProjectUrl = cleanUrl,
                Notes = cleanNotes,
                Status = "Pending",
                SubmittedAt = now
            };
            _context.TrackCapstoneSubmissions.Add(submission);
        }

        await _context.SaveChangesAsync();

        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        return MapCapstoneDto(submission, track.Title, user);
    }

    public async Task<TrackCertificateDto> ClaimTrackCertificateAsync(Guid userId, Guid trackId)
    {
        var track = await LoadTracksQuery(includeUnpublished: false)
            .FirstOrDefaultAsync(t => t.Id == trackId)
            ?? throw new KeyNotFoundException("სასწავლო ბილიკი ვერ მოიძებნა.");

        var existingCert = await _context.TrackCertificates
            .AsNoTracking()
            .Include(c => c.User)
            .FirstOrDefaultAsync(c => c.UserId == userId && c.TrackId == trackId);

        if (existingCert != null)
        {
            return MapCertificateDto(existingCert, track, existingCert.User);
        }

        var detail = (await BuildTrackDetailsBatchAsync(new List<CareerTrack> { track }, userId)).First();
        if (!detail.AllRequiredCoursesCompleted)
            throw new InvalidOperationException("Track სერტიფიკატის მისაღებად ბილიკის ყველა სავალდებულო კურსი უნდა დაასრულოთ.");

        if (detail.HasCapstone && !string.Equals(detail.CapstoneStatus, "Approved", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Track სერტიფიკატის მისაღებად საფინალო პროექტი უნდა იყოს დადასტურებული.");

        return await IssueTrackCertificateInternalAsync(userId, track);
    }

    public async Task<TrackCertificateDto?> VerifyTrackCertificateAsync(string identifier)
    {
        var clean = (identifier ?? string.Empty).Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(clean))
            return null;

        var cert = await _context.TrackCertificates
            .AsNoTracking()
            .Include(c => c.User)
            .Include(c => c.Track)
                .ThenInclude(t => t!.Courses)
            .FirstOrDefaultAsync(c =>
                c.CertificateNumber.ToLower() == clean ||
                c.VerificationHash.ToLower() == clean);

        if (cert == null || !cert.IsPublic || cert.Track == null)
            return null;

        return MapCertificateDto(cert, cert.Track, cert.User);
    }

    public async Task<List<CareerTrackDetailDto>> GetAdminTracksAsync()
    {
        var tracks = await LoadTracksQuery(includeUnpublished: true)
            .OrderBy(t => t.OrderIndex)
            .ThenByDescending(t => t.CreatedAt)
            .ToListAsync();

        return await BuildTrackDetailsBatchAsync(tracks, userId: null);
    }

    public async Task<CareerTrackDetailDto> CreateTrackAsync(UpsertCareerTrackDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
            throw new ArgumentException("ბილიკის სათაური სავალდებულოა.");

        var slug = await EnsureUniqueSlugAsync(string.IsNullOrWhiteSpace(dto.Slug) ? dto.Title : dto.Slug!, excludeId: null);

        var track = new CareerTrack
        {
            Id = Guid.NewGuid(),
            Title = dto.Title.Trim(),
            Slug = slug,
            Subtitle = (dto.Subtitle ?? string.Empty).Trim(),
            Description = (dto.Description ?? string.Empty).Trim(),
            ThumbnailUrl = string.IsNullOrWhiteSpace(dto.ThumbnailUrl) ? null : dto.ThumbnailUrl.Trim(),
            Level = string.IsNullOrWhiteSpace(dto.Level) ? "Beginner" : dto.Level.Trim(),
            TargetRole = string.IsNullOrWhiteSpace(dto.TargetRole) ? null : dto.TargetRole.Trim(),
            EstimatedHours = Math.Max(0, dto.EstimatedHours),
            CapstoneTitle = string.IsNullOrWhiteSpace(dto.CapstoneTitle) ? null : dto.CapstoneTitle.Trim(),
            CapstonePrompt = string.IsNullOrWhiteSpace(dto.CapstonePrompt) ? null : dto.CapstonePrompt.Trim(),
            IsPublished = dto.IsPublished,
            OrderIndex = dto.OrderIndex
        };

        _context.CareerTracks.Add(track);
        SyncTrackCourses(track.Id, dto.Courses);
        await _context.SaveChangesAsync();

        var reloaded = await LoadTracksQuery(includeUnpublished: true).FirstAsync(t => t.Id == track.Id);
        return (await BuildTrackDetailsBatchAsync(new List<CareerTrack> { reloaded }, userId: null)).First();
    }

    public async Task<CareerTrackDetailDto> UpdateTrackAsync(Guid trackId, UpsertCareerTrackDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
            throw new ArgumentException("ბილიკის სათაური სავალდებულოა.");

        var track = await _context.CareerTracks
            .FirstOrDefaultAsync(t => t.Id == trackId)
            ?? throw new KeyNotFoundException("სასწავლო ბილიკი ვერ მოიძებნა.");

        track.Title = dto.Title.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Slug))
        {
            track.Slug = await EnsureUniqueSlugAsync(dto.Slug!, excludeId: trackId);
        }
        track.Subtitle = (dto.Subtitle ?? string.Empty).Trim();
        track.Description = (dto.Description ?? string.Empty).Trim();
        track.ThumbnailUrl = string.IsNullOrWhiteSpace(dto.ThumbnailUrl) ? null : dto.ThumbnailUrl.Trim();
        track.Level = string.IsNullOrWhiteSpace(dto.Level) ? "Beginner" : dto.Level.Trim();
        track.TargetRole = string.IsNullOrWhiteSpace(dto.TargetRole) ? null : dto.TargetRole.Trim();
        track.EstimatedHours = Math.Max(0, dto.EstimatedHours);
        track.CapstoneTitle = string.IsNullOrWhiteSpace(dto.CapstoneTitle) ? null : dto.CapstoneTitle.Trim();
        track.CapstonePrompt = string.IsNullOrWhiteSpace(dto.CapstonePrompt) ? null : dto.CapstonePrompt.Trim();
        track.IsPublished = dto.IsPublished;
        track.OrderIndex = dto.OrderIndex;

        // Replace course mapping cleanly (hard delete old join rows via IgnoreQueryFilters or update existing)
        var existingLinks = await _context.CareerTrackCourses
            .IgnoreQueryFilters()
            .Where(tc => tc.TrackId == trackId)
            .ToListAsync();

        var desired = (dto.Courses ?? new List<UpsertCareerTrackCourseItemDto>())
            .Where(c => c.CourseId != Guid.Empty)
            .GroupBy(c => c.CourseId)
            .Select((g, idx) => new
            {
                CourseId = g.Key,
                StepOrder = g.First().StepOrder > 0 ? g.First().StepOrder : idx + 1,
                IsRequired = g.First().IsRequired
            })
            .OrderBy(x => x.StepOrder)
            .ToList();

        var desiredMap = desired.ToDictionary(x => x.CourseId);

        foreach (var link in existingLinks)
        {
            if (desiredMap.TryGetValue(link.CourseId, out var target))
            {
                link.IsDeleted = false;
                link.DeletedAt = null;
                link.StepOrder = target.StepOrder;
                link.IsRequired = target.IsRequired;
            }
            else if (!link.IsDeleted)
            {
                link.IsDeleted = true;
                link.DeletedAt = DateTime.UtcNow;
            }
        }

        var existingCourseIds = existingLinks.Select(l => l.CourseId).ToHashSet();
        foreach (var item in desired.Where(d => !existingCourseIds.Contains(d.CourseId)))
        {
            _context.CareerTrackCourses.Add(new CareerTrackCourse
            {
                TrackId = trackId,
                CourseId = item.CourseId,
                StepOrder = item.StepOrder,
                IsRequired = item.IsRequired
            });
        }

        await _context.SaveChangesAsync();

        var reloaded = await LoadTracksQuery(includeUnpublished: true).FirstAsync(t => t.Id == track.Id);
        return (await BuildTrackDetailsBatchAsync(new List<CareerTrack> { reloaded }, userId: null)).First();
    }

    public async Task DeleteTrackAsync(Guid trackId)
    {
        var track = await _context.CareerTracks.FirstOrDefaultAsync(t => t.Id == trackId)
            ?? throw new KeyNotFoundException("სასწავლო ბილიკი ვერ მოიძებნა.");

        _context.CareerTracks.Remove(track);
        await _context.SaveChangesAsync();
    }

    public async Task<List<TrackCapstoneSubmissionDto>> GetAdminCapstoneSubmissionsAsync()
    {
        var submissions = await _context.TrackCapstoneSubmissions
            .AsNoTracking()
            .Include(s => s.Track)
            .Include(s => s.User)
            .OrderByDescending(s => s.Status == "Pending")
            .ThenByDescending(s => s.SubmittedAt)
            .ToListAsync();

        return submissions
            .Select(s => MapCapstoneDto(s, s.Track?.Title ?? "ბილიკი", s.User))
            .ToList();
    }

    public async Task<TrackCapstoneSubmissionDto> ReviewCapstoneSubmissionAsync(Guid submissionId, ReviewTrackCapstoneDto dto)
    {
        var submission = await _context.TrackCapstoneSubmissions
            .Include(s => s.Track)
                .ThenInclude(t => t!.Courses)
            .Include(s => s.User)
            .FirstOrDefaultAsync(s => s.Id == submissionId)
            ?? throw new KeyNotFoundException("ჩაბარებული პროექტი ვერ მოიძებნა.");

        var normalizedStatus = string.Equals(dto.Status, "NeedsRevision", StringComparison.OrdinalIgnoreCase)
            ? "NeedsRevision"
            : "Approved";

        submission.Status = normalizedStatus;
        submission.Score = dto.Score.HasValue ? Math.Clamp(dto.Score.Value, 0, 100) : (normalizedStatus == "Approved" ? 90 : 50);
        submission.Feedback = string.IsNullOrWhiteSpace(dto.Feedback) ? null : dto.Feedback.Trim();
        submission.ReviewedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        if (normalizedStatus == "Approved" && submission.Track != null)
        {
            await IssueTrackCertificateInternalAsync(submission.UserId, submission.Track);
            if (_notificationService != null)
            {
                try
                {
                    await _notificationService.NotifyUserAsync(
                        submission.UserId,
                        NotificationType.CertificateIssued,
                        "🎉 სასწავლო ბილიკის საფინალო პროექტი დადასტურდა!",
                        $"გილოცავთ! „{submission.Track.Title}“-ის საფინალო პროექტი წარმატებით შეფასდა და Track სერტიფიკატი გაცემულია.",
                        targetPage: "tracks");
                }
                catch { }
            }
        }

        return MapCapstoneDto(submission, submission.Track?.Title ?? "ბილიკი", submission.User);
    }

    private IQueryable<CareerTrack> LoadTracksQuery(bool includeUnpublished)
    {
        var query = _context.CareerTracks
            .AsNoTracking()
            .Include(t => t.Courses.OrderBy(tc => tc.StepOrder))
                .ThenInclude(tc => tc.Course!)
                    .ThenInclude(c => c.Instructor)
            .Include(t => t.Courses)
                .ThenInclude(tc => tc.Course!)
                    .ThenInclude(c => c.Sections)
                        .ThenInclude(s => s.Lessons)
            .AsQueryable();

        if (!includeUnpublished)
        {
            query = query.Where(t => t.IsPublished);
        }

        return query;
    }

    private async Task<List<CareerTrackDetailDto>> BuildTrackDetailsBatchAsync(List<CareerTrack> tracks, Guid? userId)
    {
        if (tracks.Count == 0)
            return new List<CareerTrackDetailDto>();

        var trackIds = tracks.Select(t => t.Id).ToList();
        var allCourseIds = tracks
            .SelectMany(t => t.Courses)
            .Select(tc => tc.CourseId)
            .Distinct()
            .ToList();

        var enrolledCountsByTrack = await _context.CareerTrackEnrollments
            .AsNoTracking()
            .Where(e => trackIds.Contains(e.TrackId))
            .GroupBy(e => e.TrackId)
            .Select(g => new { TrackId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.TrackId, x => x.Count);

        var userEnrolledTracks = new HashSet<Guid>();
        var completedLessonIds = new HashSet<Guid>();
        var requiredQuizIdsByCourse = new Dictionary<Guid, HashSet<Guid>>();
        var passedQuizIds = new HashSet<Guid>();
        var accessibleCourseIds = new HashSet<Guid>();
        var userCapstonesByTrack = new Dictionary<Guid, TrackCapstoneSubmission>();
        var userCertsByTrack = new Dictionary<Guid, TrackCertificate>();
        User? currentUser = null;

        if (userId.HasValue && userId.Value != Guid.Empty)
        {
            currentUser = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId.Value);

            userEnrolledTracks = (await _context.CareerTrackEnrollments
                .AsNoTracking()
                .Where(e => e.UserId == userId.Value && trackIds.Contains(e.TrackId))
                .Select(e => e.TrackId)
                .ToListAsync()).ToHashSet();

            var allLessonIds = tracks
                .SelectMany(t => t.Courses)
                .Where(tc => tc.Course != null)
                .SelectMany(tc => tc.Course!.Sections)
                .SelectMany(s => s.Lessons)
                .Select(l => l.Id)
                .Distinct()
                .ToList();

            var allSectionIds = tracks
                .SelectMany(t => t.Courses)
                .Where(tc => tc.Course != null)
                .SelectMany(tc => tc.Course!.Sections)
                .Select(s => s.Id)
                .Distinct()
                .ToList();

            if (allLessonIds.Count > 0 || allSectionIds.Count > 0)
            {
                var trackQuizzes = await _context.Quizzes
                    .AsNoTracking()
                    .Where(q =>
                        (q.LessonId.HasValue && allLessonIds.Contains(q.LessonId.Value)) ||
                        (q.SectionId.HasValue && allSectionIds.Contains(q.SectionId.Value)))
                    .Select(q => new
                    {
                        q.Id,
                        CourseId = q.Lesson != null && q.Lesson.Section != null
                            ? q.Lesson.Section.CourseId
                            : (q.Section != null ? q.Section.CourseId : Guid.Empty)
                    })
                    .ToListAsync();

                var quizIdList = new List<Guid>(trackQuizzes.Count);
                foreach (var tq in trackQuizzes)
                {
                    if (tq.CourseId == Guid.Empty) continue;
                    quizIdList.Add(tq.Id);
                    if (!requiredQuizIdsByCourse.TryGetValue(tq.CourseId, out var set))
                    {
                        set = new HashSet<Guid>();
                        requiredQuizIdsByCourse[tq.CourseId] = set;
                    }
                    set.Add(tq.Id);
                }

                if (quizIdList.Count > 0)
                {
                    passedQuizIds = (await _context.QuizAttempts
                        .AsNoTracking()
                        .Where(qa => qa.UserId == userId.Value && qa.Passed && quizIdList.Contains(qa.QuizId))
                        .Select(qa => qa.QuizId)
                        .Distinct()
                        .ToListAsync()).ToHashSet();
                }
            }

            if (allLessonIds.Count > 0)
            {
                completedLessonIds = (await _context.LessonProgresses
                    .AsNoTracking()
                    .Where(lp => lp.UserId == userId.Value && lp.IsCompleted && allLessonIds.Contains(lp.LessonId))
                    .Select(lp => lp.LessonId)
                    .ToListAsync()).ToHashSet();
            }

            if (allCourseIds.Count > 0)
            {
                accessibleCourseIds = await _courseAccessService.GetAccessibleCourseIdsAsync(userId.Value, allCourseIds);
            }

            var capstones = await _context.TrackCapstoneSubmissions
                .AsNoTracking()
                .Where(s => s.UserId == userId.Value && trackIds.Contains(s.TrackId))
                .OrderByDescending(s => s.SubmittedAt)
                .ToListAsync();
            foreach (var cap in capstones)
            {
                userCapstonesByTrack.TryAdd(cap.TrackId, cap);
            }

            var certs = await _context.TrackCertificates
                .AsNoTracking()
                .Where(c => c.UserId == userId.Value && trackIds.Contains(c.TrackId))
                .ToListAsync();
            foreach (var cert in certs)
            {
                userCertsByTrack.TryAdd(cert.TrackId, cert);
            }
        }

        var results = new List<CareerTrackDetailDto>(tracks.Count);

        foreach (var track in tracks)
        {
            var orderedLinks = track.Courses
                .Where(tc => tc.Course != null && !tc.Course.IsDeleted)
                .OrderBy(tc => tc.StepOrder)
                .ToList();

            var steps = new List<CareerTrackStepDto>(orderedLinks.Count);
            bool foundCurrent = false;
            int totalRequiredLessons = 0;
            int completedRequiredLessons = 0;
            int completedCoursesCount = 0;
            int requiredCoursesCount = 0;
            int completedRequiredCoursesCount = 0;
            int computedMinutes = 0;

            foreach (var link in orderedLinks)
            {
                var c = link.Course!;
                var lessons = c.Sections.SelectMany(s => s.Lessons).ToList();
                var totalLessons = lessons.Count;
                var doneLessons = lessons.Count(l => completedLessonIds.Contains(l.Id));
                var coursePct = totalLessons > 0 ? (int)Math.Round((double)doneLessons / totalLessons * 100.0) : 0;
                var requiredCourseQuizzes = requiredQuizIdsByCourse.TryGetValue(c.Id, out var reqQuizSet) ? reqQuizSet : null;
                var allCourseQuizzesPassed = requiredCourseQuizzes == null || requiredCourseQuizzes.All(qid => passedQuizIds.Contains(qid));
                var isCourseCompleted = totalLessons > 0 && doneLessons >= totalLessons && allCourseQuizzesPassed;
                var durationMinutes = lessons.Sum(l => Math.Max(0, l.DurationMinutes));
                computedMinutes += durationMinutes;

                if (isCourseCompleted) completedCoursesCount++;
                if (link.IsRequired)
                {
                    requiredCoursesCount++;
                    totalRequiredLessons += totalLessons;
                    completedRequiredLessons += doneLessons;
                    if (isCourseCompleted) completedRequiredCoursesCount++;
                }

                string status;
                if (isCourseCompleted)
                {
                    status = "Completed";
                }
                else if (!foundCurrent)
                {
                    status = "Current";
                    foundCurrent = true;
                }
                else
                {
                    status = "Upcoming";
                }

                steps.Add(new CareerTrackStepDto
                {
                    CourseId = c.Id,
                    Slug = c.Slug ?? string.Empty,
                    Title = c.Title,
                    Description = c.Description,
                    ThumbnailUrl = c.ThumbnailUrl,
                    InstructorName = c.Instructor?.FullName ?? string.Empty,
                    Level = c.Level.ToString(),
                    TotalDurationMinutes = durationMinutes,
                    LessonsCount = totalLessons,
                    CompletedLessonsCount = doneLessons,
                    ProgressPercentage = coursePct,
                    StepOrder = link.StepOrder,
                    IsRequired = link.IsRequired,
                    HasAccess = accessibleCourseIds.Contains(c.Id),
                    IsCompleted = isCourseCompleted,
                    Status = status
                });
            }

            var hasCapstone = !string.IsNullOrWhiteSpace(track.CapstonePrompt);
            var allRequiredCompleted = requiredCoursesCount > 0 && completedRequiredCoursesCount >= requiredCoursesCount;
            userCapstonesByTrack.TryGetValue(track.Id, out var myCap);
            userCertsByTrack.TryGetValue(track.Id, out var myCert);
            var capstoneApproved = string.Equals(myCap?.Status, "Approved", StringComparison.OrdinalIgnoreCase);

            int progressPct;
            if (totalRequiredLessons == 0)
            {
                progressPct = 0;
            }
            else if (hasCapstone)
            {
                var coursePart = (double)completedRequiredLessons / totalRequiredLessons * 80.0;
                var capstonePart = capstoneApproved ? 20.0 : (myCap != null ? 10.0 : 0.0);
                progressPct = Math.Clamp((int)Math.Round(coursePart + capstonePart), 0, 100);
            }
            else
            {
                progressPct = Math.Clamp((int)Math.Round((double)completedRequiredLessons / totalRequiredLessons * 100.0), 0, 100);
            }

            var nextStep = steps.FirstOrDefault(s => !s.IsCompleted);
            var estimatedHours = track.EstimatedHours > 0
                ? track.EstimatedHours
                : Math.Max(1, (int)Math.Ceiling(computedMinutes / 60.0));

            results.Add(new CareerTrackDetailDto
            {
                Id = track.Id,
                Title = track.Title,
                Slug = track.Slug,
                Subtitle = track.Subtitle,
                Description = track.Description,
                ThumbnailUrl = track.ThumbnailUrl,
                Level = track.Level,
                TargetRole = track.TargetRole,
                EstimatedHours = estimatedHours,
                HasCapstone = hasCapstone,
                CapstoneTitle = track.CapstoneTitle,
                CapstonePrompt = track.CapstonePrompt,
                IsPublished = track.IsPublished,
                OrderIndex = track.OrderIndex,
                CoursesCount = steps.Count,
                EnrolledCount = enrolledCountsByTrack.TryGetValue(track.Id, out var ec) ? ec : 0,
                IsEnrolled = userEnrolledTracks.Contains(track.Id),
                CompletedCoursesCount = completedCoursesCount,
                ProgressPercentage = progressPct,
                HasCertificate = myCert != null,
                CapstoneStatus = myCap?.Status,
                NextCourseId = nextStep?.CourseId,
                NextCourseSlug = nextStep?.Slug,
                NextCourseTitle = nextStep?.Title,
                NextStepOrder = nextStep?.StepOrder,
                CourseTitles = steps.Select(s => s.Title).ToList(),
                AllRequiredCoursesCompleted = allRequiredCompleted,
                CapstoneUnlocked = hasCapstone && allRequiredCompleted,
                CanClaimCertificate = allRequiredCompleted && (!hasCapstone || capstoneApproved),
                Steps = steps,
                MyCapstone = myCap != null ? MapCapstoneDto(myCap, track.Title, currentUser) : null,
                MyCertificate = myCert != null ? MapCertificateDto(myCert, track, currentUser) : null
            });
        }

        return results;
    }

    private void SyncTrackCourses(Guid trackId, List<UpsertCareerTrackCourseItemDto>? items)
    {
        if (items == null || items.Count == 0) return;

        var unique = items
            .Where(i => i.CourseId != Guid.Empty)
            .GroupBy(i => i.CourseId)
            .Select((g, idx) => new CareerTrackCourse
            {
                TrackId = trackId,
                CourseId = g.Key,
                StepOrder = g.First().StepOrder > 0 ? g.First().StepOrder : idx + 1,
                IsRequired = g.First().IsRequired
            })
            .ToList();

        _context.CareerTrackCourses.AddRange(unique);
    }

    private async Task<TrackCertificateDto> IssueTrackCertificateInternalAsync(Guid userId, CareerTrack track)
    {
        var existing = await _context.TrackCertificates
            .Include(c => c.User)
            .FirstOrDefaultAsync(c => c.UserId == userId && c.TrackId == track.Id);

        if (existing != null)
            return MapCertificateDto(existing, track, existing.User);

        var now = DateTime.UtcNow;
        var randSuffix = Convert.ToHexString(RandomNumberGenerator.GetBytes(3));
        var certNumber = $"UNAR-TRK-{now:yyyy}-{randSuffix}";
        var rawHash = SHA256.HashData(Encoding.UTF8.GetBytes($"{userId}:{track.Id}:{certNumber}:{now:O}"));
        var hash = Convert.ToHexString(rawHash).ToLowerInvariant()[..24];

        var cert = new TrackCertificate
        {
            UserId = userId,
            TrackId = track.Id,
            CertificateNumber = certNumber,
            VerificationHash = hash,
            IssuedAt = now,
            IsPublic = true
        };
        _context.TrackCertificates.Add(cert);

        var enrollment = await _context.CareerTrackEnrollments
            .FirstOrDefaultAsync(e => e.UserId == userId && e.TrackId == track.Id);
        if (enrollment != null && !enrollment.CompletedAt.HasValue)
        {
            enrollment.CompletedAt = now;
        }

        await _context.SaveChangesAsync();

        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        return MapCertificateDto(cert, track, user);
    }

    private async Task<string> EnsureUniqueSlugAsync(string raw, Guid? excludeId)
    {
        var baseSlug = Regex.Replace(raw.Trim().ToLowerInvariant(), @"[^\p{L}\p{N}\-]+", "-")
            .Trim('-');
        baseSlug = Regex.Replace(baseSlug, @"-+", "-");
        if (string.IsNullOrWhiteSpace(baseSlug))
            baseSlug = $"track-{Guid.NewGuid():N}"[..14];

        var candidate = baseSlug;
        int suffix = 2;
        while (await _context.CareerTracks.AnyAsync(t => t.Slug.ToLower() == candidate && (!excludeId.HasValue || t.Id != excludeId.Value)))
        {
            candidate = $"{baseSlug}-{suffix++}";
        }
        return candidate;
    }

    private static string NormalizeSafeProjectUrl(string? rawUrl)
    {
        if (string.IsNullOrWhiteSpace(rawUrl))
            throw new ArgumentException("პროექტის ბმული სავალდებულოა.");

        var trimmed = rawUrl.Trim();
        if (Uri.TryCreate(trimmed, UriKind.Absolute, out var uri)
            && (string.Equals(uri.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase)
                || string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase)))
        {
            return trimmed;
        }

        throw new ArgumentException("პროექტის ბმული უნდა იწყებოდეს http:// ან https://-ით (მაგ. GitHub ან Figma ლინკი).");
    }

    private static TrackCapstoneSubmissionDto MapCapstoneDto(TrackCapstoneSubmission s, string trackTitle, User? user) => new()
    {
        Id = s.Id,
        TrackId = s.TrackId,
        TrackTitle = trackTitle,
        UserId = s.UserId,
        StudentName = user?.FullName ?? "სტუდენტი",
        StudentEmail = user?.Email ?? string.Empty,
        ProjectUrl = s.ProjectUrl,
        Notes = s.Notes,
        Status = s.Status,
        Score = s.Score,
        Feedback = s.Feedback,
        SubmittedAt = s.SubmittedAt,
        ReviewedAt = s.ReviewedAt
    };

    private static TrackCertificateDto MapCertificateDto(TrackCertificate cert, CareerTrack track, User? user) => new()
    {
        Id = cert.Id,
        TrackId = cert.TrackId,
        TrackTitle = track.Title,
        TrackSlug = track.Slug,
        TargetRole = track.TargetRole,
        UserId = cert.UserId,
        StudentName = user?.FullName ?? "სტუდენტი",
        CertificateNumber = cert.CertificateNumber,
        VerificationHash = cert.VerificationHash,
        IssuedAt = cert.IssuedAt,
        IsPublic = cert.IsPublic,
        CoursesCount = track.Courses?.Count ?? 0
    };
}

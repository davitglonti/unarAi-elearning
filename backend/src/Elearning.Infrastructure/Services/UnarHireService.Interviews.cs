using System.Security.Cryptography;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace Elearning.Infrastructure.Services;

public partial class UnarHireService
{
    public async Task<UnarHireHubDto> GetHubAsync(Guid userId)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new UnauthorizedAccessException("მომხმარებელი ვერ მოიძებნა.");

        var config = await GetConfigAsync();
        var isPrivilegedTester = user.Role == UserRole.Admin || user.Role == UserRole.Instructor;

        var completedLessonIds = await _context.LessonProgresses.AsNoTracking()
            .Where(lp => lp.UserId == userId && lp.IsCompleted)
            .Select(lp => lp.LessonId)
            .ToHashSetAsync();

        var certificateCourseIds = await _context.Certificates.AsNoTracking()
            .Where(c => c.UserId == userId)
            .Select(c => c.CourseId)
            .ToHashSetAsync();

        var enrolledCourseIds = await _context.Enrollments.AsNoTracking()
            .Where(e => e.UserId == userId)
            .Select(e => e.CourseId)
            .ToListAsync();

        var startedCourseIds = await _context.UserCourseStarts.AsNoTracking()
            .Where(s => s.UserId == userId)
            .Select(s => s.CourseId)
            .ToListAsync();

        var candidateCourseIds = enrolledCourseIds
            .Concat(startedCourseIds)
            .Concat(certificateCourseIds)
            .Distinct()
            .ToHashSet();

        var coursesQuery = _context.Courses.AsNoTracking()
            .Include(c => c.Category)
            .Include(c => c.Sections)
                .ThenInclude(s => s.Lessons)
            .Where(c => !c.IsDeleted && c.IsPublished);

        if (!isPrivilegedTester)
        {
            coursesQuery = coursesQuery.Where(c => candidateCourseIds.Contains(c.Id));
        }

        var candidateCourses = await coursesQuery.ToListAsync();

        var userInterviews = await _context.UnarHireInterviews.AsNoTracking()
            .Include(i => i.Course)
            .Where(i => i.UserId == userId)
            .OrderByDescending(i => i.CreatedAt)
            .ToListAsync();

        var eligible = new List<UnarHireEligibleCourseDto>();
        foreach (var course in candidateCourses)
        {
            var lessonIds = course.Sections.SelectMany(s => s.Lessons).Select(l => l.Id).ToList();
            var totalLessons = lessonIds.Count;
            var completedCount = totalLessons > 0 ? lessonIds.Count(id => completedLessonIds.Contains(id)) : 0;
            var pct = totalLessons > 0 ? (int)Math.Round((double)completedCount / totalLessons * 100) : 0;
            var hasCert = certificateCourseIds.Contains(course.Id);

            if (!isPrivilegedTester && pct < 100 && !hasCert)
                continue;

            var completedForCourse = userInterviews
                .Where(i => i.CourseId == course.Id && i.Status == "Completed" && !i.IsPracticeMode)
                .ToList();
            var used = completedForCourse.Count;
            var best = completedForCourse.OrderByDescending(i => i.OverallScore).FirstOrDefault();

            eligible.Add(new UnarHireEligibleCourseDto
            {
                CourseId = course.Id,
                Title = course.Title,
                Slug = course.Slug,
                ThumbnailUrl = course.ThumbnailUrl,
                CategoryName = course.Category?.Name,
                ProgressPercentage = hasCert ? 100 : pct,
                HasCertificate = hasCert,
                HasCompletedInterview = best != null,
                BestScore = best?.OverallScore,
                BestAssessedLevel = best?.AssessedLevel,
                AttemptsUsed = used,
                AttemptsRemaining = Math.Max(0, config.AttemptsPerCourse - used)
            });
        }

        var passEntity = await _context.UnarPassProfiles.AsNoTracking()
            .Include(p => p.LatestInterview)
                .ThenInclude(i => i!.Course)
            .FirstOrDefaultAsync(p => p.UserId == userId);

        var verifiedInterviews = passEntity != null
            ? await LoadVerifiedInterviewsForUserAsync(userId)
            : new List<UnarPassVerifiedInterviewDto>();

        return new UnarHireHubDto
        {
            Config = config,
            EligibleCourses = eligible
                .OrderByDescending(e => e.HasCompletedInterview)
                .ThenBy(e => e.Title)
                .ToList(),
            Interviews = userInterviews.Select(MapInterviewDto).ToList(),
            PassProfile = passEntity != null ? MapPassProfileDto(user, passEntity, verifiedInterviews) : null
        };
    }

    public async Task<StartUnarHireInterviewResponseDto> StartInterviewAsync(Guid userId, StartUnarHireInterviewDto dto)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new UnauthorizedAccessException("მომხმარებელი ვერ მოიძებნა.");

        var course = await _context.Courses.AsNoTracking()
            .Include(c => c.Category)
            .Include(c => c.Sections)
                .ThenInclude(s => s.Lessons)
            .FirstOrDefaultAsync(c => c.Id == dto.CourseId && !c.IsDeleted)
            ?? throw new KeyNotFoundException("კურსი ვერ მოიძებნა.");

        var isPrivilegedTester = user.Role == UserRole.Admin || user.Role == UserRole.Instructor;
        if (!isPrivilegedTester)
        {
            var hasCert = await _context.Certificates.AsNoTracking()
                .AnyAsync(c => c.UserId == userId && c.CourseId == course.Id);
            if (!hasCert)
            {
                var lessonIds = course.Sections.SelectMany(s => s.Lessons).Select(l => l.Id).ToList();
                var completedCount = lessonIds.Count > 0
                    ? await _context.LessonProgresses.AsNoTracking()
                        .CountAsync(lp => lp.UserId == userId && lp.IsCompleted && lessonIds.Contains(lp.LessonId))
                    : 0;
                if (lessonIds.Count == 0 || completedCount < lessonIds.Count)
                {
                    throw new UnauthorizedAccessException("UnarHire ინტერვიუ იხსნება კურსის სრულად დასრულების შემდეგ.");
                }
            }
        }

        var config = await GetConfigAsync();
        if (config.PriceGel > 0m && !isPrivilegedTester)
        {
            var hasPaidPass = await _context.Orders.AsNoTracking()
                .AnyAsync(o =>
                    o.UserId == userId &&
                    o.CourseId == course.Id &&
                    o.OrderType == "UnarHirePass" &&
                    o.PaymentStatus == PaymentStatus.Paid &&
                    o.RefundStatus != RefundRequestStatus.Approved);

            if (!hasPaidPass)
            {
                throw new SubscriptionPaymentRequiredException(
                    $"UnarHire ინტერვიუს დასაწყებად საჭიროა UnarHire Pass ({config.PriceGel:0.##} ₾).",
                    Guid.Empty,
                    $"hire_{course.Id:N}",
                    config.PriceGel,
                    $"/hire?paywall={course.Id}");
            }
        }

        // Expire any stale pending/active interviews older than 15 minutes
        var cutoff = DateTime.UtcNow.AddMinutes(-15);
        var staleSessions = await _context.UnarHireInterviews
            .Where(i => i.UserId == userId && (i.Status == "Pending" || i.Status == "Active") && i.CreatedAt < cutoff)
            .ToListAsync();
        foreach (var stale in staleSessions)
        {
            stale.Status = "Incomplete";
        }

        var isPracticeMode = dto.IsPracticeMode;
        var interviewerStyle = string.Equals(dto.InterviewerStyle?.Trim(), "strict", StringComparison.OrdinalIgnoreCase)
            ? "strict"
            : "mentor";

        if (!isPracticeMode)
        {
            var completedCountForCourse = await _context.UnarHireInterviews.AsNoTracking()
                .CountAsync(i => i.UserId == userId && i.CourseId == course.Id && i.Status == "Completed" && !i.IsPracticeMode);
            if (!isPrivilegedTester && completedCountForCourse >= config.AttemptsPerCourse)
            {
                throw new InvalidOperationException(
                    $"ამ კურსზე UnarHire-ის მაქსიმალური ({config.AttemptsPerCourse}) ცდა უკვე გამოყენებულია.");
            }
        }

        var language = string.Equals(dto.Language?.Trim(), "en", StringComparison.OrdinalIgnoreCase) ? "en" : "ka";

        var (_, apiKey) = await ResolveGeminiTextConfigAsync();
        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("Gemini API გასაღები არ არის კონფიგურირებული.");

        var (systemPrompt, customVocabulary) = await BuildCompactInterviewContextAsync(user, course, language, interviewerStyle);

        var interview = new UnarHireInterview
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            CourseId = course.Id,
            Language = language,
            IsPracticeMode = isPracticeMode,
            Status = "Pending"
        };
        _context.UnarHireInterviews.Add(interview);
        await _context.SaveChangesAsync();

        var ticketBytes = new byte[24];
        RandomNumberGenerator.Fill(ticketBytes);
        var wsTicket = Convert.ToHexString(ticketBytes).ToLowerInvariant();

        var sessionPayload = new UnarHireLiveSessionInit(
            InterviewId: interview.Id,
            UserId: userId,
            CourseId: course.Id,
            CourseTitle: course.Title,
            Language: language,
            SystemPrompt: systemPrompt,
            CustomVocabulary: customVocabulary);

        _cache.Set(
            GetWsSessionCacheKey(interview.Id, wsTicket),
            sessionPayload,
            TimeSpan.FromMinutes(3));

        // Also store prompt payload keyed by interviewId briefly in case authenticated cookie connects without ticket
        _cache.Set(
            GetInterviewPromptCacheKey(interview.Id),
            sessionPayload,
            TimeSpan.FromMinutes(3));

        return new StartUnarHireInterviewResponseDto
        {
            InterviewId = interview.Id,
            CourseTitle = course.Title,
            Language = language,
            WsPath = $"/api/hire/ws/{interview.Id}?ticket={wsTicket}",
            WsTicket = wsTicket,
            MaxDurationSeconds = MaxInterviewSeconds
        };
    }

    public async Task<UnarHireInterviewDetailDto> GetInterviewDetailAsync(Guid userId, Guid interviewId)
    {
        var interview = await _context.UnarHireInterviews.AsNoTracking()
            .Include(i => i.Course)
            .FirstOrDefaultAsync(i => i.Id == interviewId)
            ?? throw new KeyNotFoundException("ინტერვიუ ვერ მოიძებნა.");

        if (interview.UserId != userId)
            throw new UnauthorizedAccessException("ამ ინტერვიუს ნახვის უფლება არ გაქვთ.");

        return MapInterviewDto(interview);
    }

    public async Task<UnarHireInterviewDetailDto> CompleteInterviewAsync(Guid userId, Guid interviewId)
    {
        // Wait for any active WebSocket relay finalization (transcript + Opus audio + DB persist)
        // before loading the interview row so we never read stale 0-word state.
        if (ActiveRelayLocks.TryGetValue(interviewId, out var relayLock))
        {
            var acquired = false;
            try
            {
                acquired = await relayLock.WaitAsync(TimeSpan.FromSeconds(18));
            }
            catch (ObjectDisposedException)
            {
                // Relay already cleaned up
            }
            finally
            {
                if (acquired)
                {
                    try { relayLock.Release(); } catch { }
                }
            }
        }

        var interview = await _context.UnarHireInterviews
            .Include(i => i.Course)
                .ThenInclude(c => c!.Sections)
                    .ThenInclude(s => s.Lessons)
            .FirstOrDefaultAsync(i => i.Id == interviewId)
            ?? throw new KeyNotFoundException("ინტერვიუ ვერ მოიძებნა.");

        if (interview.UserId != userId)
            throw new UnauthorizedAccessException("ამ ინტერვიუს დასრულების უფლება არ გაქვთ.");

        if (interview.Status is "Completed" or "Incomplete")
            return MapInterviewDto(interview);

        var transcript = DeserializeTranscript(interview.TranscriptJson);
        if (interview.DurationSeconds <= 0 && interview.StartedAt.HasValue)
        {
            var end = interview.CompletedAt ?? DateTime.UtcNow;
            interview.DurationSeconds = Math.Max(0, (int)Math.Round((end - interview.StartedAt.Value).TotalSeconds));
        }

        if (interview.StudentWordCount <= 0 && transcript.Count > 0)
        {
            interview.StudentWordCount = CountWords(
                string.Join(" ", transcript.Where(t => t.Speaker == "candidate").Select(t => t.Text)));
        }

        interview.CompletedAt ??= DateTime.UtcNow;

        if (interview.DurationSeconds < MinValidDurationSeconds || interview.StudentWordCount < MinValidCandidateWords)
        {
            interview.Status = "Incomplete";
            interview.Summary = interview.Language == "en"
                ? "The interview was too short to evaluate reliably. Please run a full 5-10 minute conversation."
                : "ინტერვიუ ძალიან მოკლე იყო ობიექტური შეფასებისთვის. სცადეთ თავიდან და ისაუბრეთ მინიმუმ რამდენიმე წუთი (ეს ცდა ლიმიტს არ აკლებს).";
            await _context.SaveChangesAsync();
            return MapInterviewDto(interview);
        }

        await ScoreAndPersistInterviewAsync(interview, transcript);
        return MapInterviewDto(interview);
    }
}

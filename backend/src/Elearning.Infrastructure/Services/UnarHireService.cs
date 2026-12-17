using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Manages UnarHire adaptive live AI voice technical interviews, Readiness Scorecards,
/// and opt-in UnarPass / AI CV career profiles.
/// </summary>
public partial class UnarHireService : IUnarHireService
{
    public const string UnarHireConfigKey = "UnarHireConfigJson";
    private const string AiSettingsKey = "AiSettingsJson";
    private const int MaxInterviewSeconds = 600; // 10 minutes max per session
    private const int MinValidDurationSeconds = 25;
    private const int MinValidCandidateWords = 10;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private static readonly Regex EnglishTechTokenRegex = new(
        @"\b[A-Za-z][A-Za-z0-9_.+#/-]{1,28}\b",
        RegexOptions.Compiled);

    private static readonly Regex InvalidSlugCharsRegex = new(
        @"[^a-z0-9\-]+",
        RegexOptions.Compiled);

    private static readonly HashSet<string> CommonEnglishStopWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "the", "and", "for", "with", "from", "into", "that", "this", "your", "you", "are",
        "was", "were", "will", "have", "has", "had", "not", "but", "can", "all", "new",
        "use", "using", "how", "why", "what", "when", "where", "lesson", "course", "module",
        "part", "step", "intro", "introduction", "overview", "summary", "project"
    };

    private readonly ElearningDbContext _context;
    private readonly IMemoryCache _cache;
    private readonly IConfiguration _configuration;
    private readonly HttpClient _httpClient;
    private readonly ILogger<UnarHireService> _logger;

    public UnarHireService(
        ElearningDbContext context,
        IMemoryCache cache,
        IConfiguration configuration,
        HttpClient httpClient,
        ILogger<UnarHireService> logger)
    {
        _context = context;
        _cache = cache;
        _configuration = configuration;
        _httpClient = httpClient;
        _logger = logger;
    }

    public async Task<UnarHireConfigDto> GetConfigAsync()
    {
        var setting = await _context.SiteSettings.AsNoTracking()
            .FirstOrDefaultAsync(s => s.Key == UnarHireConfigKey);

        if (setting != null && !string.IsNullOrWhiteSpace(setting.Value))
        {
            try
            {
                var parsed = JsonSerializer.Deserialize<UnarHireConfigDto>(setting.Value, JsonOptions);
                if (parsed != null)
                {
                    parsed.PriceGel = Math.Max(0m, parsed.PriceGel);
                    parsed.AttemptsPerCourse = Math.Clamp(parsed.AttemptsPerCourse, 1, 10);
                    return parsed;
                }
            }
            catch { }
        }

        // Trial mode: free (0 GEL) with 2 attempts per completed course by default
        return new UnarHireConfigDto
        {
            PriceGel = 0m,
            AttemptsPerCourse = 2
        };
    }

    public async Task<UnarHireConfigDto> UpdateAdminConfigAsync(UpdateUnarHireAdminConfigDto dto)
    {
        var clean = new UnarHireConfigDto
        {
            PriceGel = Math.Max(0m, dto.PriceGel),
            AttemptsPerCourse = Math.Clamp(dto.AttemptsPerCourse, 1, 10)
        };

        var json = JsonSerializer.Serialize(clean, JsonOptions);
        var setting = await _context.SiteSettings.FirstOrDefaultAsync(s => s.Key == UnarHireConfigKey);
        if (setting == null)
        {
            setting = new SiteSetting { Key = UnarHireConfigKey, Value = json };
            _context.SiteSettings.Add(setting);
        }
        else
        {
            setting.Value = json;
        }

        await _context.SaveChangesAsync();
        return clean;
    }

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
                .Where(i => i.CourseId == course.Id && i.Status == "Completed")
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

        var completedCountForCourse = await _context.UnarHireInterviews.AsNoTracking()
            .CountAsync(i => i.UserId == userId && i.CourseId == course.Id && i.Status == "Completed");
        if (!isPrivilegedTester && completedCountForCourse >= config.AttemptsPerCourse)
        {
            throw new InvalidOperationException(
                $"ამ კურსზე UnarHire-ის მაქსიმალური ({config.AttemptsPerCourse}) ცდა უკვე გამოყენებულია.");
        }

        var language = string.Equals(dto.Language?.Trim(), "en", StringComparison.OrdinalIgnoreCase) ? "en" : "ka";

        var (_, apiKey) = await ResolveGeminiTextConfigAsync();
        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("Gemini API გასაღები არ არის კონფიგურირებული.");

        var (systemPrompt, customVocabulary) = await BuildCompactInterviewContextAsync(user, course, language);

        var interview = new UnarHireInterview
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            CourseId = course.Id,
            Language = language,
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

    public async Task<UnarPassProfileDto> UpdatePassOptInAsync(Guid userId, UpdateUnarPassOptInDto dto)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new UnauthorizedAccessException("მომხმარებელი ვერ მოიძებნა.");

        var pass = await _context.UnarPassProfiles
            .Include(p => p.LatestInterview)
                .ThenInclude(i => i!.Course)
            .FirstOrDefaultAsync(p => p.UserId == userId);

        if (pass == null)
        {
            pass = new UnarPassProfile
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                PublicSlug = GeneratePublicSlug(user.FullName, user.Id),
                IsDiscoverableByEmployers = dto.IsDiscoverableByEmployers,
                Headline = dto.Headline?.Trim()
            };
            _context.UnarPassProfiles.Add(pass);
        }
        else
        {
            pass.IsDiscoverableByEmployers = dto.IsDiscoverableByEmployers;
            if (dto.Headline != null)
            {
                pass.Headline = string.IsNullOrWhiteSpace(dto.Headline) ? null : dto.Headline.Trim();
            }
        }

        await _context.SaveChangesAsync();
        return MapPassProfileDto(user, pass);
    }

    public async Task<UnarPassProfileDto> GetPublicPassAsync(string slug, Guid? viewerUserId = null, bool viewerIsAdmin = false)
    {
        var cleanSlug = (slug ?? string.Empty).Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(cleanSlug))
            throw new KeyNotFoundException("UnarPass პროფილი ვერ მოიძებნა.");

        var pass = await _context.UnarPassProfiles.AsNoTracking()
            .Include(p => p.User)
            .Include(p => p.LatestInterview)
                .ThenInclude(i => i!.Course)
            .FirstOrDefaultAsync(p => p.PublicSlug.ToLower() == cleanSlug)
            ?? throw new KeyNotFoundException("UnarPass პროფილი ვერ მოიძებნა.");

        var isOwner = viewerUserId.HasValue && pass.UserId == viewerUserId.Value;
        if (!pass.IsDiscoverableByEmployers && !isOwner && !viewerIsAdmin)
        {
            throw new KeyNotFoundException("ეს UnarPass პროფილი დახურულია და მხოლოდ მფლობელის თანხმობის შემდეგ გაიხსნება.");
        }

        var verifiedInterviews = await LoadVerifiedInterviewsForUserAsync(pass.UserId);
        return MapPassProfileDto(pass.User!, pass, verifiedInterviews);
    }

    private async Task<(string SystemPrompt, List<string> CustomVocabulary)> BuildCompactInterviewContextAsync(
        User user,
        Course course,
        string language)
    {
        var lessons = course.Sections
            .OrderBy(s => s.OrderIndex)
            .SelectMany(s => s.Lessons.OrderBy(l => l.OrderIndex))
            .Take(18)
            .ToList();

        var lessonIds = lessons.Select(l => l.Id).ToList();
        var analyses = await _context.LessonAiAnalyses.AsNoTracking()
            .Where(a => lessonIds.Contains(a.LessonId))
            .Select(a => new { a.LessonId, a.TopicsAndKeyPoints, a.PracticeConcept })
            .ToListAsync();
        var analysisByLesson = analyses.ToDictionary(a => a.LessonId);

        var syllabusLines = new StringBuilder();
        var vocabSet = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        void CollectEnglishTokens(string? text)
        {
            if (string.IsNullOrWhiteSpace(text)) return;
            foreach (Match m in EnglishTechTokenRegex.Matches(text))
            {
                var token = m.Value.Trim('.', ',', ':', ';', '-', '/');
                if (token.Length >= 2 && !CommonEnglishStopWords.Contains(token) && vocabSet.Count < 95)
                {
                    vocabSet.Add(token);
                }
            }
        }

        CollectEnglishTokens(course.Title);
        CollectEnglishTokens(course.Description);
        CollectEnglishTokens(course.Category?.Name);
        AddDomainGlossary(vocabSet, course);

        foreach (var l in lessons)
        {
            CollectEnglishTokens(l.Title);
            CollectEnglishTokens(l.ContentText);
            if (analysisByLesson.TryGetValue(l.Id, out var a))
            {
                var concept = Truncate(a.PracticeConcept ?? a.TopicsAndKeyPoints, 110);
                CollectEnglishTokens(concept);
                syllabusLines.AppendLine($"- {l.Title}: {concept}");
            }
            else
            {
                syllabusLines.AppendLine($"- {l.Title}");
            }
        }

        var project = await _context.StudentCourseProjects.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == user.Id && p.CourseId == course.Id);
        if (project != null)
        {
            CollectEnglishTokens(project.ProjectTitle);
            CollectEnglishTokens(project.ProjectDescription);
        }

        var recentMistakes = await _context.QuizAttempts.AsNoTracking()
            .Where(q => q.UserId == user.Id && q.Quiz != null && q.Quiz.Lesson != null && q.Quiz.Lesson.Section != null && q.Quiz.Lesson.Section.CourseId == course.Id)
            .OrderByDescending(q => q.AttemptedAt)
            .Take(5)
            .Select(q => new { Score = q.ScorePercentage, LessonTitle = q.Quiz!.Lesson!.Title })
            .ToListAsync();

        var weakHints = recentMistakes
            .Where(m => m.Score < 80)
            .Select(m => $"{m.LessonTitle} ({m.Score}%)")
            .Distinct()
            .Take(4)
            .ToList();

        var projectText = project != null
            ? $"{project.ProjectTitle} — {Truncate(project.ProjectDescription, 180)}"
            : "არ აურჩევია";

        var passProfile = await _context.UnarPassProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == user.Id);
        var cvContextBlock = string.Empty;
        if (passProfile != null)
        {
            var cvSkills = DeserializeList<string>(passProfile.SkillsJson);
            foreach (var s in cvSkills)
            {
                if (vocabSet.Count < 95) vocabSet.Add(s);
            }
            var aiCv = !string.IsNullOrWhiteSpace(passProfile.AiCvJson)
                ? ParseJsonPayload<UnarHireCvDto>(passProfile.AiCvJson)
                : null;
            var cvHeadline = passProfile.Headline ?? aiCv?.Headline;
            var cvExp = aiCv?.ExperienceLevel;
            var cvSummary = Truncate(passProfile.CustomCvNotes ?? aiCv?.Summary, 240);
            if (!string.IsNullOrWhiteSpace(cvHeadline) || cvSkills.Count > 0 || !string.IsNullOrWhiteSpace(cvSummary))
            {
                cvContextBlock = language == "en"
                    ? $"\nCANDIDATE CV CONTEXT (use to tailor questions): Headline={cvHeadline ?? "N/A"}; Experience={cvExp ?? "N/A"}; Skills={string.Join(", ", cvSkills.Take(12))}; Summary={cvSummary}"
                    : $"\nკანდიდატის ატვირთული CV-ის კონტექსტი (გამოიყენე კითხვების მოსარგებად): სათაური={cvHeadline ?? "—"}; გამოცდილება={cvExp ?? "—"}; უნარები={string.Join(", ", cvSkills.Take(12))}; შეჯამება={cvSummary}";
            }
        }

        var firstName = (user.FullName ?? "კანდიდატი").Split(' ', '@')[0];

        var prompt = language == "en"
            ? $"""
              You are a senior technical interviewer at UnarAi conducting a 6–9 minute live voice interview with {firstName} who just completed the course "{course.Title}".

              COURSE TOPICS & CONCEPTS:
              {syllabusLines}
              STUDENT PROJECT: {projectText}
              {(weakHints.Count > 0 ? $"QUIZ AREAS TO PROBE: {string.Join(", ", weakHints)}" : "")}{cvContextBlock}

              CONVERSATION RULES:
              - Keep each reply to 1–2 short sentences maximum. Never monologue.
              - Ask ONLY 1 question at a time.
              - Do NOT use excessive praise ("brilliant", "perfect", "amazing"). Use neutral, natural transitions ("Got it, thanks", "Understood").
              - Understand English technical terms naturally.
              - NEVER ask textbook memorization questions ("What is X?"). Test practical judgment ("When and why would you use X?").
              - NEVER reveal scoring criteria or give away the correct answer.
              - If an audio turn arrives slightly garbled or incomplete, briefly clarify in 1 short sentence before moving on.
              - Follow any `[SYSTEM: ...]` backend instructions immediately and naturally without reading or repeating them aloud.

              INTERVIEW STAGES (STRICT ORDER):
              1. Introduction: Greet {firstName}, briefly mention the interview format (short practical conversation), and ask them to introduce themselves and share their experience / work background in this field. Wait for their answer before moving on.
              2. Practical Course Check: Pick 2–3 core topics from "{course.Title}" and ask practical application questions (decisions, trade-offs, common pitfalls). If the candidate mentioned a practical project, tie your questions to their project. Ask at most 1–2 follow-up questions per topic.
              3. Real Scenario & Debugging: Create 1 concrete, realistic bug or workplace problem from the covered topics. Ask where they would start investigating the root cause and how they would fix it.
                 - If they get stuck, give at most 2 light hints without revealing the correct answer.
              4. Closing: After debugging, ease the tension, ask if they have any questions about the process, thank them warmly, say goodbye, and call the `complete_interview` tool.
              """
            : $"""
              შენ ხარ UnarAi-ს უფროსი ტექნიკური ინტერვიუერი. ატარებ 6–9 წუთიან ცოცხალ ხმოვან გასაუბრებას კანდიდატთან ({firstName}), რომელმაც ახლახან დაასრულა კურსი „{course.Title}“.

              კურსის მთავარი თემები და კონცეფციები:
              {syllabusLines}
              სტუდენტის პრაქტიკული პროექტი: {projectText}
              {(weakHints.Count > 0 ? $"ქვიზებში სუსტი თემები (ჩაეკითხე): {string.Join(", ", weakHints)}" : "")}{cvContextBlock}

              საუბრისა და ბუნებრივი ქართულის წესები:
              - ისაუბრე ცოცხალი, თბილი, ბუნებრივი სასაუბრო ქართულით — ზუსტად ისე, როგორც რეალური ქართველი მენტორი ან გუნდის ლიდი ესაუბრება კოლეგას ყავაზე ან ზუმ-ზარზე. მოერიდე მშრალ, წიგნურ ან ოფიციალურ ფორმულირებებს (მაგ. „როგორ განახორციელე რეალიზაცია?“ → „ეგ ნაწილი როგორ ააწყვე?“).
              - მუდმივად დაიცავი „შენ“-ობითი მიმართვა („გაგაცნო“, „მითხარი“, „მოდი, ვნახოთ“, „კარგი“). არასდროს აურიო „თქვენ“-ობითში („მოდით“, „გაგვაცანით“, „კარგით“, „შეგიძლიათ“).
              - კატეგორიულად მოერიდე ინგლისურ და რუსულ კალკებს („გაქვს თუ არა კითხვები?“ → „ხომ არ გაქვს რამე კითხვა?“; „მოდი ვისაუბროთ იმაზე, თუ...“ → „მოდი, განვიხილოთ...“).
              - ნუ გაიმეორებ ერთსა და იმავე შაბლონურ ფრაზას ყოველ კითხვაზე (არ თქვა ყოველ ჯერზე „გასაგებია, მადლობა“). ცვალე ბუნებრივი რეაქციები: „აჰა, მესმის“, „კარგი“, „საინტერესო მიდგომაა“, ან მოკლედ გამოეხმაურე მის ნათქვამ დეტალს და იქიდანვე გადადი კითხვაზე.
              - თითო პასუხი იყოს მაქსიმუმ 1–2 მოკლე, მარტივი სასაუბრო წინადადება, ფრჩხილებისა და სლაშების `/` გარეშე, რომ ხმამ ძალიან ბუნებრივად გააჟღეროს.
              - ერთ ჯერზე დასვი მხოლოდ 1 კითხვა.
              - ნუ იტყვი ხელოვნურ, გადაჭარბებულ ქებას („ბრწყინვალეა“, „იდეალურია“, „ფანტასტიკურია“).
              - ინგლისური ტექნიკური ტერმინები (API, React, Hook, Middleware, SQL, Figma, Auto Layout და სხვ.) გამოიყენე ბუნებრივად სწორი ქართული ბრუნვით (`API-სთან`, `React-ში`, `Figma-ზე`), ბრჭყალების გარეშე.
              - არ დასვა თეორიული საზეპირო კითხვები („რა არის X?“). შეამოწმე პრაქტიკული გააზრება („როდის და რატომ გამოიყენებდი X-ს?“).
              - თუ კანდიდატმა გითხრა, რომ ჯერ სამუშაო გამოცდილება არ აქვს — მშვიდად უთხარი „არაუშავს, სწორედ კურსის პრაქტიკით დავიწყოთ“ და კურსის თემაზე გადადი. თუ კითხვა შემოგიბრუნა ან დაზუსტება გთხოვა — ჯერ უბრალოდ უპასუხე ან სხვანაირად აუხსენი.
              - არასდროს გაამჟღავნო შეფასების კრიტერიუმები და არ უკარნახო სწორი პასუხი.
              - თუ ხმა გაწყდა ან ბუნდოვნად გაიგე, ადამიანურად გადაამოწმე („უკაცრავად, ეგ ნაწილი ცოტა გამომრჩა, შეგიძლია გამიმეორო?“).
              - ბექენდიდან შემოსული `[SYSTEM: ...]` ან `[სისტემა: ...]` ინსტრუქციები შეასრულე ჩუმად და ბუნებრივად, მათი ხმამაღლა გამეორების გარეშე.

              ეტაპები (სავალდებულო თანმიმდევრობა):
              1. გაცნობა: თბილად მიესალმე {firstName}-ს, 1 მოკლე წინადადებით უთხარი ფორმატი და სთხოვე მოკლედ მოგიყვეს თავის თავსა და გამოცდილებაზე, ჰქონია თუ არა მუშაობის პრაქტიკა ამ სფეროში. სანამ არ გიპასუხებს, ტექნიკურ კითხვებზე არ გადახვიდე.
              2. გავლილი მასალის პრაქტიკული შემოწმება: შეარჩიე 2–3 მთავარი თემა კურსიდან „{course.Title}“ და დასვი პრაქტიკული გამოყენების კითხვები (გადაწყვეტილებები, არჩევანის ლოგიკა, ხშირი შეცდომები). თუ კანდიდატმა ახსენა პრაქტიკული პროექტი, დააკავშირე კითხვები მის პროექტთან. თითო თემაზე დასვი მაქსიმუმ 1–2 დამაზუსტებელი კითხვა.
              3. რეალური სცენარი და დებაგინგი: გავლილი თემებიდან შექმენი 1 კონკრეტული, რეალისტური ბაგი ან სამუშაო პრობლემა. ჰკითხე, საიდან დაიწყებდა მიზეზის ძებნას და როგორ გამოასწორებდა.
                 - თუ გაიჭედა, მიეცი მაქსიმუმ 2 მსუბუქი მინიშნება სწორი პასუხის თქმის გარეშე.
              4. დახურვა: დებაგინგის შემდეგ მოხსენი დაძაბულობა, ჰკითხე ხომ არ აქვს რამე კითხვა პროცესზე. ბოლო გამოსამშვიდობებელ პასუხში გადაუხადე მადლობა, უთხარი რომ შედეგი ახლავე გამოუჩნდება ეკრანზე (არასდროს თქვა „უახლოეს დღეებში შეგატყობინებთ“), თბილად დაემშვიდობე და დაასრულე (`complete_interview` / `shouldComplete: true`).
              """;

        return (prompt, vocabSet.ToList());
    }

    private async Task ScoreAndPersistInterviewAsync(UnarHireInterview interview, List<UnarHireTranscriptTurnDto> transcript)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == interview.UserId);
        var course = interview.Course ?? await _context.Courses.AsNoTracking()
            .Include(c => c.Sections).ThenInclude(s => s.Lessons)
            .FirstAsync(c => c.Id == interview.CourseId);

        var lessons = course.Sections
            .OrderBy(s => s.OrderIndex)
            .SelectMany(s => s.Lessons.OrderBy(l => l.OrderIndex).Select(l => new LessonMatchItem(l.Id, l.Title, s.Title, l.ContentText)))
            .ToList();
        var validLessonIds = lessons.Select(l => l.Id).ToHashSet();

        var transcriptText = string.Join("\n", transcript.Select(t =>
            $"[{(t.Speaker == "interviewer" ? "Interviewer" : "Candidate")}]: {t.Text}"));
        var lessonsCatalogText = string.Join("\n", lessons.Select(l => $"- {l.Id} | {l.SectionTitle} / {l.Title}"));

        var (model, apiKey) = await ResolveGeminiTextConfigAsync();
        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("Gemini API გასაღები არ არის კონფიგურირებული.");

        var langLabel = interview.Language == "en" ? "English" : "Georgian (ქართული ენა)";
        var evalPrompt = $$"""
            Evaluate this completed technical voice interview objectively. Output text fields in {{langLabel}}.

            COURSE: {{course.Title}}
            DURATION: {{interview.DurationSeconds}}s
            CANDIDATE WORDS: {{interview.StudentWordCount}}
            ANTI-CHEAT TELEMETRY: TabSwitches={{interview.TabSwitchCount}}, LongSilences(>10s)={{interview.LongPauseCount}}

            COURSE LESSONS (use exact lessonId UUID when linking weak topics):
            {{lessonsCatalogText}}

            AUTHENTIC TRANSCRIPT:
            {{transcriptText}}

            SCORING RULES & CALIBRATION RUBRIC:
            - AUTHENTICITY & ANTI-CHEAT: If TabSwitches >= 2 or LongSilences >= 2 followed by overly textbook answers, lower PracticalThinking/OverallScore realistically and note that spontaneous reasoning needs improvement (do NOT accuse harshly unless extreme).
            - ASR TOLERANCE: Spoken Georgian with mixed English IT terminology can occasionally produce minor phonetic ASR typos or partial words. Always evaluate the candidate's ACTUAL technical intent, reasoning, and meaning in context — NEVER deduct points for minor speech-to-text spelling artifacts.
            - EVIDENCE-BASED SCORING RUBRIC (0-100):
              * 0-35: Missing foundational concepts, off-topic/non-technical answers, or contradictions without substance.
              * 36-55 (Starter): Understands basic definitions, struggles with real-world application or edge cases.
              * 56-74 (Junior): Solid foundational grasp, explains core workflows clearly with practical course examples.
              * 75-87 (Strong Junior): Confident practical reasoning, handles follow-ups and explains design/engineering trade-offs well.
              * 88-100 (Middle): Deep architectural thinking, edge cases, performance/scalability mastery, and substantiated real-world experience.
            - Calibrate `assessedLevel` strictly from experience + depth shown: "Starter", "Junior", "Strong Junior", or "Middle".
            - Write `summary`, `strengths`, and `weakTopics[].feedback` in SECOND PERSON ("შენ" in Georgian / "you" in English) with a supportive, constructive mentoring tone — NEVER refer to the student in 3rd person ("კანდიდატმა..."). Keep every bullet concrete and grounded in answers from the transcript.
            - LESSON MATCHING: For each item in `weakTopics`, pick the MOST SPECIFIC matching `lessonId` UUID from COURSE LESSONS above (never blindly pick the first lesson unless it is truly the best match).
            - Extract the candidate's real-world / project experience (`experienceLevel`, `experienceSummary`, `experienceVerified`):
              * `experienceLevel`: concise accurate label matching what they actually shared (e.g. "გამოცდილების გარეშე", "სასწავლო პროექტები", "6-12 თვე", "1-2 წელი", "3+ წელი (Meta)", or English equivalent).
              * `experienceSummary`: 1-2 clear sentences summarizing what practical projects or work experience were mentioned and how well technical answers matched it.
              * `experienceVerified`: true ONLY if technical answers actually substantiated the claimed experience (false if claimed experience was contradicted by weak answers).
            - Return strict JSON:
            {
              "assessedLevel": "Junior",
              "overallScore": 74,
              "technicalDepthScore": 72,
              "practicalThinkingScore": 76,
              "communicationScore": 75,
              "experienceLevel": "სასწავლო პროექტები",
              "experienceSummary": "...",
              "experienceVerified": true,
              "summary": "...",
              "strengths": ["...", "..."],
              "weakTopics": [
                { "topic": "...", "feedback": "...", "lessonId": "exact-uuid-or-null", "lessonTitle": "..." }
              ],
              "skills": ["...", "..."],
              "cvHeadline": "...",
              "cvSummary": "..."
            }
            """;

        var scoringModels = new[] { "gemini-3.8-flash", model, "gemini-3.5-flash-lite" }
            .Where(m => !string.IsNullOrWhiteSpace(m))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        string? rawJson = null;
        string? lastErrBody = null;
        var lastStatus = 0;

        foreach (var scoringModel in scoringModels)
        {
            var url = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(scoringModel)}:generateContent";
            var payload = new
            {
                contents = new[] { new { role = "user", parts = new[] { new { text = evalPrompt } } } },
                generationConfig = new
                {
                    responseMimeType = "application/json",
                    maxOutputTokens = 1800,
                    temperature = 0.15
                }
            };

            using var req = new HttpRequestMessage(HttpMethod.Post, url);
            req.Headers.Add("x-goog-api-key", apiKey);
            req.Content = JsonContent.Create(payload);

            using var resp = await _httpClient.SendAsync(req);
            var respBody = await resp.Content.ReadAsStringAsync();
            if (!resp.IsSuccessStatusCode)
            {
                lastStatus = (int)resp.StatusCode;
                lastErrBody = respBody;
                _logger.LogWarning("UnarHire scoring Gemini {Model} error ({Status}): {Body}", scoringModel, lastStatus, respBody);
                continue;
            }

            var extracted = ExtractFirstNonThoughtText(respBody);
            if (!string.IsNullOrWhiteSpace(extracted))
            {
                rawJson = extracted;
                break;
            }
        }

        if (string.IsNullOrWhiteSpace(rawJson))
        {
            _logger.LogWarning("UnarHire scoring failed across all models ({Status}): {Body}", lastStatus, lastErrBody);
            throw new InvalidOperationException("ინტერვიუს შეფასების გენერირება ვერ მოხერხდა.");
        }

        var parsed = ParseJsonPayload<ScoringPayload>(rawJson) ?? new ScoringPayload();

        interview.Status = "Completed";
        interview.AssessedLevel = NormalizeAssessedLevel(parsed.AssessedLevel);
        interview.ExperienceLevel = string.IsNullOrWhiteSpace(parsed.ExperienceLevel)
            ? (interview.Language == "en" ? "Learning projects" : "სასწავლო პროექტები")
            : Truncate(parsed.ExperienceLevel, 75);
        interview.ExperienceSummary = string.IsNullOrWhiteSpace(parsed.ExperienceSummary)
            ? null
            : Truncate(parsed.ExperienceSummary, 1400);
        interview.ExperienceVerified = parsed.ExperienceVerified;
        interview.TechnicalDepthScore = Math.Clamp(parsed.TechnicalDepthScore, 0, 100);
        interview.PracticalThinkingScore = Math.Clamp(parsed.PracticalThinkingScore, 0, 100);
        interview.CommunicationScore = Math.Clamp(parsed.CommunicationScore, 0, 100);
        interview.OverallScore = parsed.OverallScore > 0
            ? Math.Clamp(parsed.OverallScore, 0, 100)
            : (int)Math.Round((interview.TechnicalDepthScore + interview.PracticalThinkingScore + interview.CommunicationScore) / 3.0);
        interview.Summary = string.IsNullOrWhiteSpace(parsed.Summary)
            ? "ინტერვიუ წარმატებით შეფასდა."
            : parsed.Summary.Trim();

        var strengths = (parsed.Strengths ?? new List<string>()).Where(s => !string.IsNullOrWhiteSpace(s)).Take(5).ToList();
        var weakTopics = (parsed.WeakTopics ?? new List<UnarHireWeakTopicDto>())
            .Where(w => !string.IsNullOrWhiteSpace(w.Topic))
            .Take(4)
            .Select(w =>
            {
                var matchedLesson = w.LessonId.HasValue && validLessonIds.Contains(w.LessonId.Value)
                    ? lessons.First(l => l.Id == w.LessonId.Value)
                    : MatchLessonByTopic(w.Topic, w.LessonTitle, lessons);
                return new UnarHireWeakTopicDto
                {
                    Topic = w.Topic.Trim(),
                    Feedback = (w.Feedback ?? string.Empty).Trim(),
                    LessonId = matchedLesson?.Id,
                    LessonTitle = matchedLesson?.Title ?? w.LessonTitle
                };
            })
            .ToList();

        interview.StrengthsJson = JsonSerializer.Serialize(strengths, JsonOptions);
        interview.WeakTopicsJson = JsonSerializer.Serialize(weakTopics, JsonOptions);

        // Update / create UnarPassProfile + AI CV
        await UpsertUnarPassProfileAsync(user!, course, interview, parsed);
        await _context.SaveChangesAsync();
    }

    private async Task UpsertUnarPassProfileAsync(
        User user,
        Course course,
        UnarHireInterview interview,
        ScoringPayload parsed)
    {
        var completedCourses = await _context.Certificates.AsNoTracking()
            .Include(c => c.Course)
            .Where(c => c.UserId == user.Id)
            .Select(c => c.Course!.Title)
            .Distinct()
            .ToListAsync();
        if (!completedCourses.Contains(course.Title))
            completedCourses.Insert(0, course.Title);

        var projects = await _context.StudentCourseProjects.AsNoTracking()
            .Where(p => p.UserId == user.Id)
            .Select(p => p.ProjectTitle)
            .Take(5)
            .ToListAsync();

        var skills = (parsed.Skills ?? new List<string>()).Where(s => !string.IsNullOrWhiteSpace(s)).Distinct().Take(12).ToList();
        if (skills.Count == 0 && !string.IsNullOrWhiteSpace(course.Category?.Name))
            skills.Add(course.Category.Name);

        var pass = await _context.UnarPassProfiles.FirstOrDefaultAsync(p => p.UserId == user.Id);
        var existingSkills = DeserializeList<string>(pass?.SkillsJson);
        var mergedSkills = existingSkills
            .Concat(skills)
            .Select(s => s.Trim())
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(30)
            .ToList();

        var existingAiCv = !string.IsNullOrWhiteSpace(pass?.AiCvJson)
            ? ParseJsonPayload<UnarHireCvDto>(pass.AiCvJson)
            : null;

        var cvDto = new UnarHireCvDto
        {
            FullName = user.FullName,
            Headline = !string.IsNullOrWhiteSpace(parsed.CvHeadline)
                ? parsed.CvHeadline.Trim()
                : $"{interview.AssessedLevel} · {course.Title}",
            Summary = !string.IsNullOrWhiteSpace(parsed.CvSummary)
                ? parsed.CvSummary.Trim()
                : interview.Summary ?? string.Empty,
            Skills = mergedSkills,
            VerifiedCourses = completedCourses,
            PracticalProjects = projects,
            TargetRoles = existingAiCv?.TargetRoles ?? new List<string>(),
            AssessedLevel = interview.AssessedLevel,
            VerifiedScore = interview.OverallScore,
            ExperienceLevel = interview.ExperienceLevel,
            ExperienceSummary = interview.ExperienceSummary,
            ExperienceVerified = interview.ExperienceVerified
        };

        if (pass == null)
        {
            pass = new UnarPassProfile
            {
                Id = Guid.NewGuid(),
                UserId = user.Id,
                PublicSlug = GeneratePublicSlug(user.FullName, user.Id),
                LatestInterviewId = interview.Id,
                Headline = cvDto.Headline,
                SkillsJson = JsonSerializer.Serialize(mergedSkills, JsonOptions),
                AiCvJson = JsonSerializer.Serialize(cvDto, JsonOptions),
                IsDiscoverableByEmployers = false // Strict opt-in by default
            };
            _context.UnarPassProfiles.Add(pass);
        }
        else
        {
            pass.LatestInterviewId = interview.Id;
            if (string.IsNullOrWhiteSpace(pass.Headline))
                pass.Headline = cvDto.Headline;
            pass.SkillsJson = JsonSerializer.Serialize(mergedSkills, JsonOptions);
            pass.AiCvJson = JsonSerializer.Serialize(cvDto, JsonOptions);
        }
    }

    private async Task<(string Model, string ApiKey)> ResolveGeminiTextConfigAsync()
    {
        var defaultModel = (_configuration["Gemini:Model"] ?? "gemini-3.5-flash-lite").Trim();
        var envKey = (_configuration["Gemini:ApiKey"] ?? _configuration["GEMINI_API_KEY"] ?? string.Empty).Trim();

        var setting = await _context.SiteSettings.AsNoTracking().FirstOrDefaultAsync(s => s.Key == AiSettingsKey);
        if (setting != null && !string.IsNullOrWhiteSpace(setting.Value))
        {
            try
            {
                var parsed = JsonSerializer.Deserialize<GeminiStoredConfigSnippet>(setting.Value, JsonOptions);
                if (parsed != null)
                {
                    return (
                        string.IsNullOrWhiteSpace(parsed.Model) ? defaultModel : parsed.Model.Trim(),
                        string.IsNullOrWhiteSpace(parsed.ApiKey) ? envKey : parsed.ApiKey.Trim());
                }
            }
            catch { }
        }

        return (defaultModel, envKey);
    }

    private sealed class GeminiStoredConfigSnippet
    {
        public string? ApiKey { get; set; }
        public string? Model { get; set; }
    }

    public async Task<List<UnarHireAdminCandidateDto>> GetAdminCandidatesAsync(
        Guid? courseId = null,
        int? minScore = null,
        string? level = null,
        bool? onlyOptIn = null,
        string? search = null)
    {
        var query = _context.UnarHireInterviews.AsNoTracking()
            .Include(i => i.User)
            .Include(i => i.Course)
            .Where(i => i.Status == "Completed");

        if (courseId.HasValue && courseId.Value != Guid.Empty)
            query = query.Where(i => i.CourseId == courseId.Value);

        if (minScore.HasValue && minScore.Value > 0)
            query = query.Where(i => i.OverallScore >= minScore.Value);

        if (!string.IsNullOrWhiteSpace(level))
        {
            var normalizedLevel = level.Trim();
            query = query.Where(i => i.AssessedLevel == normalizedLevel);
        }

        var completed = await query
            .OrderByDescending(i => i.OverallScore)
            .ThenByDescending(i => i.CompletedAt ?? i.CreatedAt)
            .ToListAsync();

        // Keep highest-scoring interview per (UserId, CourseId)
        var bestPerPair = completed
            .GroupBy(i => new { i.UserId, i.CourseId })
            .Select(g => g
                .OrderByDescending(x => x.OverallScore)
                .ThenByDescending(x => x.CompletedAt ?? x.CreatedAt)
                .First())
            .ToList();

        var userIds = bestPerPair.Select(i => i.UserId).Distinct().ToList();
        var passes = await _context.UnarPassProfiles.AsNoTracking()
            .Where(p => userIds.Contains(p.UserId))
            .ToDictionaryAsync(p => p.UserId);

        var needle = (search ?? string.Empty).Trim();
        var results = new List<UnarHireAdminCandidateDto>();

        foreach (var interview in bestPerPair)
        {
            passes.TryGetValue(interview.UserId, out var pass);
            var isOptIn = pass?.IsDiscoverableByEmployers ?? false;
            if (onlyOptIn == true && !isOptIn)
                continue;

            var skills = DeserializeList<string>(pass?.SkillsJson);
            var dto = new UnarHireAdminCandidateDto
            {
                InterviewId = interview.Id,
                UserId = interview.UserId,
                StudentName = interview.User?.FullName ?? "სტუდენტი",
                StudentEmail = interview.User?.Email ?? string.Empty,
                AvatarUrl = interview.User?.AvatarUrl,
                CourseId = interview.CourseId,
                CourseTitle = interview.Course?.Title ?? "კურსი",
                Language = interview.Language,
                AssessedLevel = interview.AssessedLevel,
                OverallScore = interview.OverallScore,
                TechnicalDepthScore = interview.TechnicalDepthScore,
                PracticalThinkingScore = interview.PracticalThinkingScore,
                CommunicationScore = interview.CommunicationScore,
                ExperienceLevel = interview.ExperienceLevel,
                ExperienceSummary = interview.ExperienceSummary,
                ExperienceVerified = interview.ExperienceVerified,
                DurationSeconds = interview.DurationSeconds,
                TabSwitchCount = interview.TabSwitchCount,
                LongPauseCount = interview.LongPauseCount,
                Summary = interview.Summary,
                Skills = skills,
                Transcript = DeserializeTranscript(interview.TranscriptJson),
                PublicSlug = pass?.PublicSlug,
                IsDiscoverableByEmployers = isOptIn,
                Headline = pass?.Headline,
                UploadedCvUrl = pass?.UploadedCvUrl,
                UploadedCvFileName = pass?.UploadedCvFileName,
                CustomCvNotes = pass?.CustomCvNotes,
                CompletedAt = interview.CompletedAt ?? interview.CreatedAt
            };

            if (!string.IsNullOrEmpty(needle))
            {
                var matches =
                    dto.StudentName.Contains(needle, StringComparison.OrdinalIgnoreCase) ||
                    dto.StudentEmail.Contains(needle, StringComparison.OrdinalIgnoreCase) ||
                    dto.CourseTitle.Contains(needle, StringComparison.OrdinalIgnoreCase) ||
                    (dto.ExperienceLevel?.Contains(needle, StringComparison.OrdinalIgnoreCase) ?? false) ||
                    (dto.Headline?.Contains(needle, StringComparison.OrdinalIgnoreCase) ?? false) ||
                    dto.Skills.Any(s => s.Contains(needle, StringComparison.OrdinalIgnoreCase));
                if (!matches)
                    continue;
            }

            results.Add(dto);
        }

        return results
            .OrderByDescending(r => r.OverallScore)
            .ThenByDescending(r => r.CompletedAt)
            .ToList();
    }

    private static UnarHireInterviewDetailDto MapInterviewDto(UnarHireInterview i) => new()
    {
        Id = i.Id,
        CourseId = i.CourseId,
        CourseTitle = i.Course?.Title ?? "კურსი",
        Language = i.Language,
        Status = i.Status,
        AssessedLevel = i.AssessedLevel,
        ExperienceLevel = i.ExperienceLevel,
        ExperienceSummary = i.ExperienceSummary,
        ExperienceVerified = i.ExperienceVerified,
        OverallScore = i.OverallScore,
        TechnicalDepthScore = i.TechnicalDepthScore,
        PracticalThinkingScore = i.PracticalThinkingScore,
        CommunicationScore = i.CommunicationScore,
        DurationSeconds = i.DurationSeconds,
        StudentWordCount = i.StudentWordCount,
        TabSwitchCount = i.TabSwitchCount,
        LongPauseCount = i.LongPauseCount,
        Summary = i.Summary,
        Strengths = DeserializeList<string>(i.StrengthsJson),
        WeakTopics = DeserializeList<UnarHireWeakTopicDto>(i.WeakTopicsJson),
        Transcript = DeserializeTranscript(i.TranscriptJson),
        CreatedAt = i.CreatedAt,
        CompletedAt = i.CompletedAt
    };

    private async Task<List<UnarPassVerifiedInterviewDto>> LoadVerifiedInterviewsForUserAsync(Guid userId)
    {
        var completed = await _context.UnarHireInterviews.AsNoTracking()
            .Include(i => i.Course)
            .Where(i => i.UserId == userId && i.Status == "Completed")
            .ToListAsync();

        return completed
            .GroupBy(i => i.CourseId)
            .Select(g => g
                .OrderByDescending(x => x.OverallScore)
                .ThenByDescending(x => x.CompletedAt ?? x.CreatedAt)
                .First())
            .OrderByDescending(i => i.OverallScore)
            .ThenByDescending(i => i.CompletedAt ?? i.CreatedAt)
            .Select(i => new UnarPassVerifiedInterviewDto
            {
                InterviewId = i.Id,
                CourseId = i.CourseId,
                CourseTitle = i.Course?.Title ?? "კურსი",
                AssessedLevel = i.AssessedLevel,
                OverallScore = i.OverallScore,
                TechnicalDepthScore = i.TechnicalDepthScore,
                PracticalThinkingScore = i.PracticalThinkingScore,
                CommunicationScore = i.CommunicationScore,
                ExperienceLevel = i.ExperienceLevel,
                CompletedAt = i.CompletedAt ?? i.CreatedAt
            })
            .ToList();
    }

    private static UnarPassProfileDto MapPassProfileDto(
        User user,
        UnarPassProfile p,
        List<UnarPassVerifiedInterviewDto>? verifiedInterviews = null) => new()
    {
        Id = p.Id,
        PublicSlug = p.PublicSlug,
        StudentName = user.FullName,
        AvatarUrl = user.AvatarUrl,
        Headline = p.Headline,
        IsDiscoverableByEmployers = p.IsDiscoverableByEmployers,
        AssessedLevel = p.LatestInterview?.AssessedLevel,
        VerifiedScore = p.LatestInterview?.OverallScore,
        TechnicalDepthScore = p.LatestInterview?.TechnicalDepthScore,
        PracticalThinkingScore = p.LatestInterview?.PracticalThinkingScore,
        CommunicationScore = p.LatestInterview?.CommunicationScore,
        ExperienceLevel = p.LatestInterview?.ExperienceLevel,
        ExperienceSummary = p.LatestInterview?.ExperienceSummary,
        ExperienceVerified = p.LatestInterview?.ExperienceVerified ?? false,
        VerifiedCourseTitle = p.LatestInterview?.Course?.Title,
        Skills = DeserializeList<string>(p.SkillsJson),
        VerifiedInterviews = verifiedInterviews ?? new List<UnarPassVerifiedInterviewDto>(),
        AiCv = !string.IsNullOrWhiteSpace(p.AiCvJson)
            ? ParseJsonPayload<UnarHireCvDto>(p.AiCvJson)
            : null,
        UploadedCvUrl = p.UploadedCvUrl,
        UploadedCvFileName = p.UploadedCvFileName,
        CustomCvNotes = p.CustomCvNotes,
        CvUpdatedAt = p.CvUpdatedAt,
        UpdatedAt = p.UpdatedAt ?? p.CreatedAt
    };

    private static string NormalizeAssessedLevel(string? raw)
    {
        var lower = (raw ?? string.Empty).Trim().ToLowerInvariant();
        if (lower.Contains("middle")) return "Middle";
        if (lower.Contains("strong")) return "Strong Junior";
        if (lower.Contains("junior")) return "Junior";
        return "Starter";
    }

    private static string GeneratePublicSlug(string? name, Guid userId)
    {
        var baseClean = InvalidSlugCharsRegex.Replace((name ?? string.Empty).Trim().ToLowerInvariant(), "-").Trim('-');
        if (string.IsNullOrWhiteSpace(baseClean)) baseClean = "unarpass";
        return $"{baseClean}-{userId.ToString("N")[..6]}";
    }

    private static string GetWsSessionCacheKey(Guid interviewId, string ticket) => $"unarhire:ws:{interviewId}:{ticket}";
    private static string GetInterviewPromptCacheKey(Guid interviewId) => $"unarhire:prompt:{interviewId}";

    private static string Truncate(string? raw, int maxLen)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var clean = Regex.Replace(raw.Trim(), @"\s+", " ");
        return clean.Length <= maxLen ? clean : clean[..maxLen] + "...";
    }

    private static int CountWords(string text) =>
        string.IsNullOrWhiteSpace(text)
            ? 0
            : text.Split(new[] { ' ', '\n', '\r', '\t' }, StringSplitOptions.RemoveEmptyEntries).Length;

    private static List<UnarHireTranscriptTurnDto> DeserializeTranscript(string? json) =>
        DeserializeList<UnarHireTranscriptTurnDto>(json);

    private static List<T> DeserializeList<T>(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<T>();
        try { return JsonSerializer.Deserialize<List<T>>(json, JsonOptions) ?? new List<T>(); }
        catch { return new List<T>(); }
    }

    private static T? ParseJsonPayload<T>(string raw) where T : class
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var cleaned = raw.Trim();
        if (cleaned.StartsWith("```"))
        {
            cleaned = Regex.Replace(cleaned, @"^```(?:json)?\s*", "", RegexOptions.IgnoreCase);
            cleaned = Regex.Replace(cleaned, @"\s*```$", "");
        }
        try { return JsonSerializer.Deserialize<T>(cleaned, JsonOptions); }
        catch { return null; }
    }

    private static void AddDomainGlossary(HashSet<string> vocabSet, Course course)
    {
        var contextText = $"{course.Title} {course.Category?.Name} {course.Description}".ToLowerInvariant();

        // Always include core platform & Georgian-English tech connector terms (under 100 total customVocabulary cap)
        string[] coreTerms =
        [
            "UnarAi", "UnarHire", "API", "REST", "JSON", "Git", "GitHub", "Deployment", "Backend", "Frontend",
            "ფრონტენდი", "ბექენდი", "კომპონენტი", "მონაცემთა ბაზა", "პროექტი"
        ];
        foreach (var t in coreTerms)
            if (vocabSet.Count < 95) vocabSet.Add(t);

        if (contextText.Contains("ui") || contextText.Contains("ux") || contextText.Contains("figma") || contextText.Contains("დიზაინ"))
        {
            string[] designTerms =
            [
                "UI/UX", "Figma", "Wireframe", "Prototype", "User Flow", "Persona", "Usability", "Design System",
                "Auto Layout", "Component", "Typography", "Contrast", "Accessibility", "A/B Testing", "Research",
                "ფიგმა", "პროტოტიპი", "იუზერ ფლოუ", "პერსონა", "ვაირფრეიმი", "იუზაბილითი"
            ];
            foreach (var t in designTerms)
                if (vocabSet.Count < 95) vocabSet.Add(t);
        }

        if (contextText.Contains("c#") || contextText.Contains(".net") || contextText.Contains("backend") || contextText.Contains("ბექენდ") || contextText.Contains("პროგრამ"))
        {
            string[] dotnetTerms =
            [
                ".NET", "C#", "ASP.NET", "Entity Framework", "LINQ", "Middleware", "Dependency Injection",
                "Async", "Await", "PostgreSQL", "SQL", "Docker", "JWT", "Clean Architecture", "Interface",
                "მიდლვეარი", "ასინქრონული", "ინტერფეისი", "მიგრაცია", "კონტროლერი"
            ];
            foreach (var t in dotnetTerms)
                if (vocabSet.Count < 95) vocabSet.Add(t);
        }

        if (contextText.Contains("react") || contextText.Contains("javascript") || contextText.Contains("web") || contextText.Contains("ვებ") || contextText.Contains("frontend"))
        {
            string[] webTerms =
            [
                "React", "JavaScript", "TypeScript", "HTML", "CSS", "Tailwind", "Hook", "useState", "useEffect",
                "Props", "State", "DOM", "Vite", "Node.js", "Responsive", "Flexbox", "Grid",
                "ჰუკები", "რესპონსივი", "სტეიტი"
            ];
            foreach (var t in webTerms)
                if (vocabSet.Count < 95) vocabSet.Add(t);
        }

        if (contextText.Contains("marketing") || contextText.Contains("seo") || contextText.Contains("მარკეტ") || contextText.Contains("ბიზნეს"))
        {
            string[] bizTerms =
            [
                "SEO", "CTR", "ROI", "ROAS", "KPI", "CRM", "Conversion", "Funnel", "Analytics", "Meta Ads", "Google Ads",
                "Agile", "Scrum", "Sprint", "Backlog", "კონვერსია", "ანალიტიკა", "ფანელი"
            ];
            foreach (var t in bizTerms)
                if (vocabSet.Count < 95) vocabSet.Add(t);
        }
    }

    private sealed record LessonMatchItem(Guid Id, string Title, string SectionTitle, string? Description);

    private static LessonMatchItem? MatchLessonByTopic(
        string? topic,
        string? suggestedTitle,
        List<LessonMatchItem> lessons)
    {
        if (lessons.Count == 0) return null;
        var query = $"{topic} {suggestedTitle}".Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(query)) return lessons[0];

        var queryTokens = query
            .Split(new[] { ' ', ',', '.', ':', ';', '-', '/', '(', ')', '„', '“', '"' }, StringSplitOptions.RemoveEmptyEntries)
            .Where(t => t.Length >= 3)
            .Distinct()
            .ToList();

        LessonMatchItem? best = null;
        var bestScore = 0;

        foreach (var lesson in lessons)
        {
            var titleLower = lesson.Title.ToLowerInvariant();
            var haystack = $"{lesson.Title} {lesson.SectionTitle} {lesson.Description}".ToLowerInvariant();
            var score = 0;

            if (!string.IsNullOrWhiteSpace(suggestedTitle) &&
                titleLower.Contains(suggestedTitle.Trim().ToLowerInvariant(), StringComparison.Ordinal))
            {
                score += 10;
            }

            foreach (var tok in queryTokens)
            {
                if (titleLower.Contains(tok, StringComparison.Ordinal))
                    score += 4;
                else if (haystack.Contains(tok, StringComparison.Ordinal))
                    score += 2;
            }

            if (score > bestScore)
            {
                bestScore = score;
                best = lesson;
            }
        }

        return best ?? lessons[0];
    }

    private sealed record UnarHireLiveSessionInit(
        Guid InterviewId,
        Guid UserId,
        Guid CourseId,
        string CourseTitle,
        string Language,
        string SystemPrompt,
        List<string> CustomVocabulary);

    private sealed class ScoringPayload
    {
        public string? AssessedLevel { get; set; }
        public int OverallScore { get; set; }
        public int TechnicalDepthScore { get; set; }
        public int PracticalThinkingScore { get; set; }
        public int CommunicationScore { get; set; }
        public string? ExperienceLevel { get; set; }
        public string? ExperienceSummary { get; set; }
        public bool ExperienceVerified { get; set; }
        public string? Summary { get; set; }
        public List<string>? Strengths { get; set; }
        public List<UnarHireWeakTopicDto>? WeakTopics { get; set; }
        public List<string>? Skills { get; set; }
        public string? CvHeadline { get; set; }
        public string? CvSummary { get; set; }
    }
}

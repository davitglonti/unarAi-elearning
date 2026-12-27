using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public class KnowledgeGalaxyService : IKnowledgeGalaxyService
{
    private const string RescueGameType = "galaxy_rescue";
    private readonly ElearningDbContext _context;

    public KnowledgeGalaxyService(ElearningDbContext context)
    {
        _context = context;
    }

    public async Task<KnowledgeGalaxyDto> GetGalaxyAsync(Guid userId)
    {
        var now = DateTime.UtcNow;
        var user = await _context.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.FullName, u.Email, u.AvatarUrl })
            .FirstOrDefaultAsync();

        var displayName = !string.IsNullOrWhiteSpace(user?.FullName)
            ? user.FullName.Trim()
            : (!string.IsNullOrWhiteSpace(user?.Email) ? user.Email.Split('@')[0] : "სტუდენტი");

        // 1. Collect user's enrolled & started courses
        var enrolledCourseIds = await _context.Enrollments
            .AsNoTracking()
            .Where(e => e.UserId == userId)
            .Select(e => e.CourseId)
            .ToListAsync();

        var startedCourseIds = await _context.UserCourseStarts
            .AsNoTracking()
            .Where(s => s.UserId == userId)
            .Select(s => s.CourseId)
            .ToListAsync();

        var targetCourseIds = enrolledCourseIds
            .Concat(startedCourseIds)
            .Distinct()
            .Take(8)
            .ToList();

        // Keep the galaxy inspiring even for brand-new accounts by adding up to 2 published courses
        if (targetCourseIds.Count < 2)
        {
            var extraIds = await _context.Courses
                .AsNoTracking()
                .Where(c =>
                    c.IsPublished
                    && c.ApprovalStatus == "Approved"
                    && !targetCourseIds.Contains(c.Id))
                .OrderByDescending(c => c.CreatedAt)
                .Select(c => c.Id)
                .Take(2 - targetCourseIds.Count)
                .ToListAsync();
            targetCourseIds.AddRange(extraIds);
        }

        // 2. Load courses -> sections -> lessons (capped nicely for speed & tiny JSON payload)
        var courses = await _context.Courses
            .AsNoTracking()
            .Where(c => targetCourseIds.Contains(c.Id))
            .Include(c => c.Sections.OrderBy(s => s.OrderIndex))
                .ThenInclude(s => s.Lessons.OrderBy(l => l.OrderIndex))
            .ToListAsync();

        var allLessonIds = courses
            .SelectMany(c => c.Sections)
            .SelectMany(s => s.Lessons)
            .Select(l => l.Id)
            .ToList();

        // 3. Load lesson progress for these lessons
        var progresses = await _context.LessonProgresses
            .AsNoTracking()
            .Where(p => p.UserId == userId && allLessonIds.Contains(p.LessonId))
            .Select(p => new { p.LessonId, p.IsCompleted, p.CompletedAt, p.UpdatedAt, p.CreatedAt })
            .ToListAsync();

        var progressByLesson = progresses
            .GroupBy(p => p.LessonId)
            .ToDictionary(g => g.Key, g => g.First());

        // 4. Load recent galaxy rescue completions (stored in GameScoreRecords — zero migration!)
        var rescueRecords = await _context.GameScoreRecords
            .AsNoTracking()
            .Where(g => g.UserId == userId && g.GameType == RescueGameType && g.IsCompleted)
            .Select(g => new { g.Category, g.PlayedAt, g.Score })
            .ToListAsync();

        var latestRescueBySection = rescueRecords
            .GroupBy(r => r.Category)
            .ToDictionary(
                g => g.Key,
                g => g.OrderByDescending(x => x.PlayedAt).First());

        // 5. Load real quiz questions grouped by lesson/section
        var quizzes = await _context.Quizzes
            .AsNoTracking()
            .Where(q => q.LessonId.HasValue && allLessonIds.Contains(q.LessonId.Value))
            .Include(q => q.Questions)
                .ThenInclude(qq => qq.Options)
            .ToListAsync();

        var quizByLesson = quizzes
            .Where(q => q.LessonId.HasValue)
            .GroupBy(q => q.LessonId!.Value)
            .ToDictionary(g => g.Key, g => g.SelectMany(q => q.Questions).ToList());

        // Fallback general quiz bank so every star always has a working 3-question Rescue Blitz
        var fallbackGeneral = await _context.GeneralQuizQuestions
            .AsNoTracking()
            .Where(q => q.IsActive)
            .Take(24)
            .Select(q => new { q.Id, q.QuestionText, q.OptionsJson, q.CorrectOptionIndex })
            .ToListAsync();

        var parsedFallback = new List<GalaxyRescueQuestionDto>();
        foreach (var gq in fallbackGeneral)
        {
            try
            {
                var opts = System.Text.Json.JsonSerializer.Deserialize<List<string>>(gq.OptionsJson);
                if (opts != null && opts.Count >= 2)
                {
                    parsedFallback.Add(new GalaxyRescueQuestionDto(
                        gq.Id.ToString("N"),
                        gq.QuestionText,
                        opts,
                        Math.Clamp(gq.CorrectOptionIndex, 0, opts.Count - 1)));
                }
            }
            catch
            {
                // skip malformed rows
            }
        }

        // Compute XP/Level consistently (lightweight estimate matching student stats)
        var totalCompletedAllCourses = await _context.LessonProgresses
            .AsNoTracking()
            .CountAsync(p => p.UserId == userId && p.IsCompleted);
        var rescueXp = rescueRecords.Sum(r => Math.Max(0, r.Score));
        var totalXp = totalCompletedAllCourses * 50 + rescueXp;
        var levelNumber = Math.Max(1, (totalXp / 200) + 1);

        var constellations = new List<GalaxyConstellationDto>();
        int litCount = 0, solidCount = 0, fadingCount = 0, dimmedCount = 0, totalStars = 0;
        var fallbackCursor = 0;

        foreach (var course in courses.OrderBy(c => targetCourseIds.IndexOf(c.Id)))
        {
            var sections = course.Sections.OrderBy(s => s.OrderIndex).Take(12).ToList();
            if (sections.Count == 0) continue;

            var stars = new List<GalaxyStarDto>();
            foreach (var section in sections)
            {
                var lessons = section.Lessons.OrderBy(l => l.OrderIndex).ToList();
                var lessonIds = lessons.Select(l => l.Id).ToList();
                var firstLessonId = lessons.FirstOrDefault()?.Id;

                var completedLessons = lessonIds.Count(id =>
                    progressByLesson.TryGetValue(id, out var p) && p.IsCompleted);

                DateTime? lastActivity = null;
                foreach (var id in lessonIds)
                {
                    if (!progressByLesson.TryGetValue(id, out var p)) continue;
                    var ts = p.CompletedAt ?? p.UpdatedAt ?? p.CreatedAt;
                    if (!lastActivity.HasValue || ts > lastActivity.Value)
                        lastActivity = ts;
                }

                var sectionKey = section.Id.ToString("N");
                var hasRecentRescue = false;
                if (latestRescueBySection.TryGetValue(sectionKey, out var rescue))
                {
                    if (!lastActivity.HasValue || rescue.PlayedAt > lastActivity.Value)
                        lastActivity = rescue.PlayedAt;
                    hasRecentRescue = (now - rescue.PlayedAt).TotalDays <= 7;
                }

                int strength;
                string status;
                int? daysSince = null;

                if (completedLessons == 0 && !lastActivity.HasValue)
                {
                    strength = 0;
                    status = "unstarted";
                }
                else
                {
                    var totalL = Math.Max(1, lessons.Count);
                    var ratio = (double)completedLessons / totalL;
                    var days = lastActivity.HasValue ? Math.Max(0, (now - lastActivity.Value).TotalDays) : 0;
                    daysSince = (int)Math.Floor(days);

                    if (hasRecentRescue)
                    {
                        strength = 100;
                    }
                    else
                    {
                        var baseScore = ratio * 100.0;
                        if (baseScore < 35 && lastActivity.HasValue) baseScore = 40;
                        var decay = days <= 3 ? 0 : Math.Min(65, (days - 3) * 2.5);
                        strength = (int)Math.Clamp(Math.Round(baseScore - decay), 10, 100);
                    }

                    if (strength >= 70) status = "solid";
                    else if (strength >= 30) status = "fading";
                    else status = "dimmed";
                }

                // Build up to 3 rescue questions for this star
                var rescueQs = new List<GalaxyRescueQuestionDto>();
                foreach (var lid in lessonIds)
                {
                    if (!quizByLesson.TryGetValue(lid, out var qList)) continue;
                    foreach (var q in qList)
                    {
                        var opts = q.Options.OrderBy(o => o.Id).ToList();
                        if (opts.Count < 2) continue;
                        var correctIdx = opts.FindIndex(o => o.IsCorrect);
                        if (correctIdx < 0) correctIdx = 0;
                        rescueQs.Add(new GalaxyRescueQuestionDto(
                            q.Id.ToString("N"),
                            q.QuestionText,
                            opts.Select(o => o.OptionText).ToList(),
                            correctIdx));
                        if (rescueQs.Count >= 3) break;
                    }
                    if (rescueQs.Count >= 3) break;
                }

                while (rescueQs.Count < 3 && parsedFallback.Count > 0)
                {
                    rescueQs.Add(parsedFallback[fallbackCursor % parsedFallback.Count]);
                    fallbackCursor++;
                }

                totalStars++;
                if (status != "unstarted") litCount++;
                if (status == "solid") solidCount++;
                else if (status == "fading") fadingCount++;
                else if (status == "dimmed") dimmedCount++;

                stars.Add(new GalaxyStarDto(
                    SectionId: section.Id,
                    CourseId: course.Id,
                    CourseTitle: course.Title,
                    FirstLessonId: firstLessonId,
                    Title: section.Title,
                    OrderIndex: section.OrderIndex,
                    TotalLessons: lessons.Count,
                    CompletedLessons: completedLessons,
                    StrengthPercent: strength,
                    Status: status,
                    DaysSinceReview: daysSince,
                    RescueQuestions: rescueQs));
            }

            if (stars.Count == 0) continue;
            var avgStrength = (int)Math.Round(stars.Average(s => s.StrengthPercent));
            var completedStars = stars.Count(s => s.Status == "solid");

            constellations.Add(new GalaxyConstellationDto(
                CourseId: course.Id,
                Title: course.Title,
                Slug: course.Slug,
                CompletedStars: completedStars,
                TotalStars: stars.Count,
                AverageStrengthPercent: avgStrength,
                Stars: stars));
        }

        return new KnowledgeGalaxyDto(
            UserDisplayName: displayName,
            UserAvatarUrl: user?.AvatarUrl,
            LevelNumber: levelNumber,
            TotalXp: totalXp,
            LitStarsCount: litCount,
            SolidStarsCount: solidCount,
            FadingStarsCount: fadingCount,
            DimmedStarsCount: dimmedCount,
            TotalStarsCount: totalStars,
            Constellations: constellations);
    }

    public async Task<GalaxyRescueSubmitResponse> SubmitRescueAsync(Guid userId, GalaxyRescueSubmitRequest request)
    {
        if (request == null || request.SectionId == Guid.Empty)
            return new GalaxyRescueSubmitResponse(false, 0, "dimmed", 0, "არასწორი მოდული.");

        var total = Math.Max(1, request.TotalCount);
        var correct = Math.Clamp(request.CorrectCount, 0, total);
        var rescued = correct >= Math.Min(2, total);

        var xpAwarded = rescued ? 30 : 0;
        var georgiaDayKey = DateTime.UtcNow.AddHours(4).ToString("yyyy-MM-dd");

        _context.GameScoreRecords.Add(new GameScoreRecord
        {
            UserId = userId,
            GameType = RescueGameType,
            Category = request.SectionId.ToString("N"),
            Score = xpAwarded,
            BestStreak = correct,
            CorrectCount = correct,
            AnsweredCount = total,
            DurationSeconds = 45,
            IsCompleted = rescued,
            PlayedAt = DateTime.UtcNow,
            DayKey = georgiaDayKey,
        });

        await _context.SaveChangesAsync();

        if (rescued)
        {
            return new GalaxyRescueSubmitResponse(
                Rescued: true,
                NewStrengthPercent: 100,
                NewStatus: "solid",
                XpAwarded: xpAwarded,
                Message: "ვარსკვლავი გადარჩენილია! +30 XP ✨");
        }

        return new GalaxyRescueSubmitResponse(
            Rescued: false,
            NewStrengthPercent: 45,
            NewStatus: "fading",
            XpAwarded: 0,
            Message: "სცადე კიდევ ერთხელ — გადარჩენისთვის მინიმუმ 2 სწორი პასუხია საჭირო.");
    }
}

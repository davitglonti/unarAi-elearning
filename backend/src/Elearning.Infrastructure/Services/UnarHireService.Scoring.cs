using System.Net.Http.Json;
using System.Text.Json;
using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

public partial class UnarHireService
{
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

        string? tempAudioPath = null;
        string? audioBase64 = null;
        if (_cache.TryGetValue(GetInterviewAudioCacheKey(interview.Id), out string? cachedAudioPath) &&
            !string.IsNullOrWhiteSpace(cachedAudioPath) &&
            File.Exists(cachedAudioPath))
        {
            tempAudioPath = cachedAudioPath;
            try
            {
                var info = new FileInfo(cachedAudioPath);
                if (info.Length > 0 && info.Length <= 8 * 1024 * 1024)
                {
                    var bytes = await File.ReadAllBytesAsync(cachedAudioPath);
                    audioBase64 = Convert.ToBase64String(bytes);
                }
            }
            catch (Exception ex)
            {
                _logger.LogDebug(ex, "Could not load temp Opus audio for scoring interview {InterviewId}", interview.Id);
            }
        }

        var audioNote = audioBase64 != null
            ? "\n            - ATTACHED CANDIDATE AUDIO: The candidate's actual voice recording is attached alongside the transcript. Use it to verify any unclear technical terms, mixed Georgian/English phrases, or minor ASR artifacts so speech-to-text typos NEVER lower the score."
            : string.Empty;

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
            - ASR TOLERANCE: Spoken Georgian with mixed English IT terminology can occasionally produce minor phonetic ASR typos or partial words. Always evaluate the candidate's ACTUAL technical intent, reasoning, and meaning in context — NEVER deduct points for minor speech-to-text spelling artifacts.{{audioNote}}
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
              "questionReviews": [
                {
                  "question": "მოკლე კითხვა, რაც ინტერვიუერმა დასვა",
                  "yourAnswer": "1-2 წინადადებით შეჯამება იმისა, რაც კანდიდატმა უპასუხა",
                  "feedback": "რა იყო კარგი და რა აკლდა (მეორე პირში: 'შენ...')",
                  "seniorAnswer": "2-3 წინადადებით როგორ უპასუხებდა ძლიერი Senior ინჟინერი ამავე კითხვას"
                }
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

        var requestParts = audioBase64 != null
            ? new object[]
            {
                new { text = evalPrompt },
                new { inlineData = new { mimeType = "audio/ogg", data = audioBase64 } }
            }
            : new object[] { new { text = evalPrompt } };

        try
        {
        foreach (var scoringModel in scoringModels)
        {
            var url = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(scoringModel)}:generateContent";
            var payload = new
            {
                contents = new[] { new { role = "user", parts = requestParts } },
                generationConfig = new
                {
                    responseMimeType = "application/json",
                    maxOutputTokens = 2600,
                    temperature = 0.15
                }
            };

            try
            {
                using var req = new HttpRequestMessage(HttpMethod.Post, url);
                req.Headers.Add("x-goog-api-key", apiKey);
                req.Content = JsonContent.Create(payload);

                using var attemptCts = new CancellationTokenSource(TimeSpan.FromSeconds(audioBase64 != null ? 75 : 45));
                using var resp = await _httpClient.SendAsync(req, attemptCts.Token);
                var respBody = await resp.Content.ReadAsStringAsync(attemptCts.Token);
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
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "UnarHire scoring Gemini {Model} attempt failed, trying fallback", scoringModel);
            }
        }
        }
        finally
        {
            if (!string.IsNullOrWhiteSpace(tempAudioPath))
            {
                _cache.Remove(GetInterviewAudioCacheKey(interview.Id));
                try { if (File.Exists(tempAudioPath)) File.Delete(tempAudioPath); } catch { }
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

        var questionReviews = (parsed.QuestionReviews ?? new List<UnarHireQuestionReviewDto>())
            .Where(q => !string.IsNullOrWhiteSpace(q.Question) && !string.IsNullOrWhiteSpace(q.SeniorAnswer))
            .Take(6)
            .Select(q => new UnarHireQuestionReviewDto
            {
                Question = q.Question.Trim(),
                YourAnswer = (q.YourAnswer ?? string.Empty).Trim(),
                Feedback = (q.Feedback ?? string.Empty).Trim(),
                SeniorAnswer = q.SeniorAnswer.Trim()
            })
            .ToList();

        interview.StrengthsJson = JsonSerializer.Serialize(strengths, JsonOptions);
        interview.WeakTopicsJson = JsonSerializer.Serialize(weakTopics, JsonOptions);
        interview.QuestionReviewsJson = questionReviews.Count > 0
            ? JsonSerializer.Serialize(questionReviews, JsonOptions)
            : null;

        // Update / create UnarPassProfile + AI CV only for official (non-practice) interviews
        if (user != null && !interview.IsPracticeMode)
        {
            await UpsertUnarPassProfileAsync(user, course, interview, parsed);
        }
        await _context.SaveChangesAsync();
    }

    private static string NormalizeAssessedLevel(string? raw)
    {
        var lower = (raw ?? string.Empty).Trim().ToLowerInvariant();
        if (lower.Contains("middle")) return "Middle";
        if (lower.Contains("strong")) return "Strong Junior";
        if (lower.Contains("junior")) return "Junior";
        return "Starter";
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
        public List<UnarHireQuestionReviewDto>? QuestionReviews { get; set; }
        public List<string>? Skills { get; set; }
        public string? CvHeadline { get; set; }
        public string? CvSummary { get; set; }
    }
}

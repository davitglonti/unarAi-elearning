using System.Text.Json;
using Elearning.Application.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public partial class AiAssistantService
{
    public async Task<List<CourseSearchResultDto>> SearchCourseContentAsync(Guid userId, Guid courseId, string query)
    {
        var trimmed = (query ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
            return new List<CourseSearchResultDto>();

        var hasAccess = await _courseAccessService.HasCourseAccessAsync(userId, courseId);
        if (!hasAccess)
            throw new UnauthorizedAccessException("ამ კურსზე წვდომა არ გაქვთ.");

        var lessons = await _context.Lessons.AsNoTracking()
            .Include(l => l.Section)
            .Where(l => l.Section != null && l.Section.CourseId == courseId)
            .OrderBy(l => l.Section!.OrderIndex)
            .ThenBy(l => l.OrderIndex)
            .Select(l => new
            {
                l.Id,
                l.Title,
                l.VideoUrl,
                l.ContentText,
                SectionTitle = l.Section != null ? l.Section.Title : string.Empty
            })
            .ToListAsync();

        var lessonIds = lessons.Select(l => l.Id).ToList();
        var analysesByLesson = await _context.LessonAiAnalyses.AsNoTracking()
            .Where(a => lessonIds.Contains(a.LessonId))
            .ToDictionaryAsync(a => a.LessonId);

        var scoredResults = new List<(int Score, CourseSearchResultDto Dto)>();
        var timestampRegex = new System.Text.RegularExpressions.Regex(
            @"(?:\[|\(|^)(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:\]|\)|(?=\s|$|-))");

        var normalizedQuery = NormalizeSearchText(trimmed);
        var queryTokens = TokenizeSearchText(normalizedQuery);

        // Check if user directly searched a timestamp like "19:29" or "01:19:29"
        int? querySeconds = null;
        var qTsMatch = timestampRegex.Match(trimmed);
        if (qTsMatch.Success && trimmed.Length <= 12)
        {
            var qHrs = qTsMatch.Groups[1].Success ? int.Parse(qTsMatch.Groups[1].Value) : 0;
            var qMins = int.Parse(qTsMatch.Groups[2].Value);
            var qSecs = int.Parse(qTsMatch.Groups[3].Value);
            querySeconds = (qHrs * 3600) + (qMins * 60) + qSecs;
        }

        foreach (var lesson in lessons)
        {
            analysesByLesson.TryGetValue(lesson.Id, out var analysis);
            var hasRealVideo = !string.IsNullOrWhiteSpace(lesson.VideoUrl);

            if (analysis != null && hasRealVideo)
            {
                if (!string.IsNullOrWhiteSpace(analysis.KeyTimestampsJson))
                {
                    try
                    {
                        var moments = JsonSerializer.Deserialize<List<VideoKeyTimestampDto>>(analysis.KeyTimestampsJson, JsonOptions) ?? new();
                        foreach (var m in moments)
                        {
                            var combinedMoment = $"{m.Title} {m.Note} {m.Timestamp}";
                            var momentScore = ComputeSearchMatchScore(combinedMoment, normalizedQuery, queryTokens);
                            if (momentScore == 0 && querySeconds.HasValue && Math.Abs(m.Seconds - querySeconds.Value) <= 15)
                                momentScore = 90;

                            if (momentScore > 0)
                            {
                                scoredResults.Add((momentScore + 25, new CourseSearchResultDto
                                {
                                    LessonId = lesson.Id,
                                    LessonTitle = lesson.Title,
                                    SectionTitle = lesson.SectionTitle,
                                    MatchType = "moment",
                                    Snippet = string.IsNullOrWhiteSpace(m.Note) ? (m.Title ?? string.Empty) : $"{m.Title} — {m.Note}",
                                    TimestampLabel = m.Timestamp,
                                    Seconds = m.Seconds
                                }));
                            }
                        }
                    }
                    catch { /* ignore malformed json */ }
                }

                // Read the FULL transcript (no 8000-char truncation) so 1-3h lectures are 100% searchable
                var transcript = await ReadTranscriptFromFileOrDbAsync(analysis, maxChars: null);
                if (!string.IsNullOrWhiteSpace(transcript))
                {
                    var lines = transcript.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
                    var transcriptMatches = 0;
                    int? lastSeconds = null;
                    string? lastTsLabel = null;
                    var seenTimestamps = new HashSet<int>();

                    for (var idx = 0; idx < lines.Length; idx++)
                    {
                        var line = lines[idx].Trim();
                        if (string.IsNullOrWhiteSpace(line)) continue;

                        int? lineSeconds = null;
                        string? lineTsLabel = null;
                        var match = timestampRegex.Match(line);
                        if (match.Success)
                        {
                            var hrs = match.Groups[1].Success ? int.Parse(match.Groups[1].Value) : 0;
                            var mins = int.Parse(match.Groups[2].Value);
                            var secs = int.Parse(match.Groups[3].Value);
                            lineSeconds = (hrs * 3600) + (mins * 60) + secs;
                            lineTsLabel = hrs > 0 ? $"{hrs:00}:{mins:00}:{secs:00}" : $"{mins:00}:{secs:00}";
                            lastSeconds = lineSeconds;
                            lastTsLabel = lineTsLabel;
                        }

                        var effectiveSeconds = lineSeconds ?? lastSeconds;
                        var effectiveTsLabel = lineTsLabel ?? lastTsLabel;

                        var score = ComputeSearchMatchScore(line, normalizedQuery, queryTokens);

                        // Also check across 2 adjacent lines in case a multi-word phrase wraps onto the next timestamped line
                        var snippetSource = line;
                        if (score == 0 && queryTokens.Count > 1 && idx + 1 < lines.Length)
                        {
                            var nextLine = lines[idx + 1].Trim();
                            var pairText = $"{line} {nextLine}";
                            var pairScore = ComputeSearchMatchScore(pairText, normalizedQuery, queryTokens);
                            if (pairScore > 0)
                            {
                                score = Math.Max(1, pairScore - 10);
                                snippetSource = pairText;
                            }
                        }

                        // Direct timestamp proximity match (e.g. searching "19:29")
                        if (score == 0 && querySeconds.HasValue && lineSeconds.HasValue && Math.Abs(lineSeconds.Value - querySeconds.Value) <= 10)
                        {
                            score = 95 - Math.Abs(lineSeconds.Value - querySeconds.Value);
                        }

                        if (score <= 0) continue;

                        if (effectiveSeconds.HasValue && !seenTimestamps.Add(effectiveSeconds.Value))
                            continue;

                        var cleanSnippet = timestampRegex.Replace(snippetSource, string.Empty).Trim();
                        if (string.IsNullOrWhiteSpace(cleanSnippet)) cleanSnippet = snippetSource;
                        var snippet = cleanSnippet.Length > 200 ? cleanSnippet[..200] + "..." : cleanSnippet;

                        scoredResults.Add((score + (effectiveSeconds.HasValue ? 20 : 0), new CourseSearchResultDto
                        {
                            LessonId = lesson.Id,
                            LessonTitle = lesson.Title,
                            SectionTitle = lesson.SectionTitle,
                            MatchType = "transcript",
                            Snippet = snippet,
                            TimestampLabel = effectiveTsLabel,
                            Seconds = effectiveSeconds
                        }));

                        transcriptMatches++;
                        if (transcriptMatches >= 15) break;
                    }
                }

                var summaryScore = Math.Max(
                    ComputeSearchMatchScore(analysis.Summary ?? string.Empty, normalizedQuery, queryTokens),
                    ComputeSearchMatchScore(analysis.TopicsAndKeyPoints ?? string.Empty, normalizedQuery, queryTokens));
                if (summaryScore > 0)
                {
                    var useSummary = ComputeSearchMatchScore(analysis.Summary ?? string.Empty, normalizedQuery, queryTokens) > 0;
                    var source = useSummary ? analysis.Summary! : analysis.TopicsAndKeyPoints!;
                    scoredResults.Add((summaryScore - 5, new CourseSearchResultDto
                    {
                        LessonId = lesson.Id,
                        LessonTitle = lesson.Title,
                        SectionTitle = lesson.SectionTitle,
                        MatchType = "summary",
                        Snippet = source.Length > 200 ? source[..200] + "..." : source
                    }));
                }
            }

            var lessonScore = Math.Max(
                ComputeSearchMatchScore(lesson.Title, normalizedQuery, queryTokens),
                ComputeSearchMatchScore(lesson.ContentText ?? string.Empty, normalizedQuery, queryTokens));
            if (lessonScore > 0)
            {
                var contentHit = !string.IsNullOrWhiteSpace(lesson.ContentText)
                    && ComputeSearchMatchScore(lesson.ContentText, normalizedQuery, queryTokens) > 0;
                var snippet = contentHit
                    ? (lesson.ContentText!.Length > 200 ? lesson.ContentText[..200] + "..." : lesson.ContentText)
                    : lesson.Title;
                scoredResults.Add((lessonScore - 10, new CourseSearchResultDto
                {
                    LessonId = lesson.Id,
                    LessonTitle = lesson.Title,
                    SectionTitle = lesson.SectionTitle,
                    MatchType = "lesson",
                    Snippet = snippet
                }));
            }
        }

        return scoredResults
            .OrderByDescending(x => x.Score)
            .ThenBy(x => x.Dto.Seconds ?? int.MaxValue)
            .Select(x => x.Dto)
            .Take(40)
            .ToList();
    }

    public static string NormalizeSearchText(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var lowered = raw.Trim().ToLowerInvariant();
        var cleaned = System.Text.RegularExpressions.Regex.Replace(lowered, @"[^\p{L}\p{N}:]+", " ");
        return System.Text.RegularExpressions.Regex.Replace(cleaned, @"\s+", " ").Trim();
    }

    public static List<string> TokenizeSearchText(string normalizedText)
    {
        if (string.IsNullOrWhiteSpace(normalizedText)) return new List<string>();
        return normalizedText
            .Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Where(t => t.Length >= 2)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    public static int ComputeSearchMatchScore(string rawCandidate, string normalizedQuery, List<string> queryTokens)
    {
        if (string.IsNullOrWhiteSpace(rawCandidate) || string.IsNullOrWhiteSpace(normalizedQuery))
            return 0;

        var normalizedCandidate = NormalizeSearchText(rawCandidate);
        if (string.IsNullOrWhiteSpace(normalizedCandidate))
            return 0;

        // 1. Exact phrase match (highest priority)
        if (normalizedCandidate.Contains(normalizedQuery, StringComparison.OrdinalIgnoreCase))
            return 100;

        if (queryTokens.Count == 0)
            return 0;

        // 2. All query tokens match (either exact substring or Georgian root prefix for 5+ char words)
        var exactTokenHits = 0;
        var stemTokenHits = 0;
        foreach (var token in queryTokens)
        {
            if (normalizedCandidate.Contains(token, StringComparison.OrdinalIgnoreCase))
            {
                exactTokenHits++;
                stemTokenHits++;
            }
            else if (token.Length >= 5)
            {
                var stem = token[..^2];
                if (stem.Length >= 4 && normalizedCandidate.Contains(stem, StringComparison.OrdinalIgnoreCase))
                {
                    stemTokenHits++;
                }
            }
        }

        if (exactTokenHits == queryTokens.Count)
            return 85;
        if (stemTokenHits == queryTokens.Count)
            return 70;

        return 0;
    }

    public async Task<AdminCourseSeoSuggestionDto> GenerateCourseSeoSuggestionAsync(Guid adminUserId, Guid courseId)
    {
        var course = await _context.Courses.AsNoTracking()
            .Include(c => c.Category)
            .Include(c => c.Instructor)
            .Include(c => c.Sections)
                .ThenInclude(s => s.Lessons)
            .FirstOrDefaultAsync(c => c.Id == courseId);

        if (course == null)
            throw new KeyNotFoundException("კურსი ვერ მოიძებნა.");

        var config = await LoadInternalConfigAsync();
        var apiKey = ResolveApiKey(config);
        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("Gemini API გასაღები არ არის კონფიგურირებული.");

        var syllabus = string.Join("\n", course.Sections
            .OrderBy(s => s.OrderIndex)
            .Select(s => $"- {s.Title}: " + string.Join(", ", s.Lessons.OrderBy(l => l.OrderIndex).Select(l => l.Title))));

        var prompt =
            "შენ ხარ Google SEO სპეციალისტი ქართული ონლაინ აკადემიისთვის UnarAi (unarai.com).\n" +
            "ქვემოთ მოცემული კურსის რეალური შინაარსისა და Google Search Essentials-ის საუკეთესო პრაქტიკების მიხედვით დააგენერირე ოპტიმიზებული SEO მეტა-მონაცემები.\n\n" +
            $"კურსის სათაური: {course.Title}\n" +
            $"კატეგორია: {course.Category?.Name ?? "ზოგადი"}\n" +
            $"დონე: {course.Level}\n" +
            $"ინსტრუქტორი: {course.Instructor?.FullName ?? "UnarAi მენტორი"}\n" +
            $"ფასი: {(course.Price <= 0 ? "უფასო" : $"{course.Price} ₾")}\n" +
            $"აღწერა: {course.Description}\n" +
            $"სილაბუსი:\n{(string.IsNullOrWhiteSpace(syllabus) ? "(ჯერ არ არის დამატებული)" : syllabus)}\n\n" +
            "Google-ის საუკეთესო პრაქტიკები, რომლებიც აუცილებლად უნდა დაიცვა:\n" +
            "1. slug: ლათინური, მოკლე, წაკითხვადი URL slug (მხოლოდ პატარა ლათინური ასოები, ციფრები და დეფისი `-`, მაგ: csharp-fundamentals-course), 3-6 სიტყვა.\n" +
            "2. seoTitle: 50-60 სიმბოლო, მთავარი საძიებო სიტყვა თავში, მკაფიო სარგებელი სტუდენტისთვის და ბოლოს `| UnarAi` (არ გადააჭარბო 60 სიმბოლოს).\n" +
            "3. seoDescription: 135-158 სიმბოლო ქართულ ენაზე, მაღალი CTR-ისთვის — მოქმედებაზე ორიენტირებული აღწერა კურსის რეალური თემებისა და სერტიფიკატის/AI მენტორის ხსენებით (არ გადააჭარბო 160 სიმბოლოს).\n" +
            "4. seoKeywords: 6-8 რელევანტური საძიებო ფრაზა (ქართული + ინგლისური ტერმინები), მძიმით გამოყოფილი.\n" +
            "5. tips: 3 მოკლე, პრაქტიკული რჩევა ქართულად (1 წინადადება თითოეული), თუ რატომ შეირჩა ეს სათაური/აღწერა და რას უნდა მიაქციოს ადმინმა ყურადღება.\n\n" +
            "დააბრუნე მხოლოდ JSON ობიექტი:\n" +
            "{\"slug\":\"...\",\"seoTitle\":\"...\",\"seoDescription\":\"...\",\"seoKeywords\":\"...\",\"tips\":[\"...\",\"...\",\"...\"]}";

        var contents = new List<object> { new { role = "user", parts = new[] { new { text = prompt } } } };
        var (jsonText, pt, ct) = await CallGeminiAsync(
            apiKey,
            config.Model,
            "You are a senior Georgian & Technical SEO expert following Google Search Essentials. Return strict JSON only.",
            contents,
            responseMimeType: "application/json",
            maxOutputTokens: 1000);

        await LogUsageAsync(adminUserId, courseId, null, "AdminSeoSuggest", config.Model, pt, ct);

        var suggestion = ParseJsonPayload<AdminCourseSeoSuggestionDto>(jsonText);
        if (suggestion == null || string.IsNullOrWhiteSpace(suggestion.SeoTitle))
            throw new InvalidOperationException("AI-მ SEO რეკომენდაციის გენერირება ვერ შეძლო.");

        suggestion.Slug = (suggestion.Slug ?? string.Empty).Trim().ToLowerInvariant();
        suggestion.SeoTitle = (suggestion.SeoTitle ?? string.Empty).Trim();
        suggestion.SeoDescription = (suggestion.SeoDescription ?? string.Empty).Trim();
        suggestion.SeoKeywords = (suggestion.SeoKeywords ?? string.Empty).Trim();
        suggestion.Tips = (suggestion.Tips ?? new List<string>())
            .Where(t => !string.IsNullOrWhiteSpace(t))
            .Take(4)
            .ToList();

        return suggestion;
    }
}

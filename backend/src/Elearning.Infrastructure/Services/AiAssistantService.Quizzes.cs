using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public partial class AiAssistantService
{
    public async Task<GeneratedLessonQuizDto> GenerateLessonQuizAsync(Guid userId, Guid? lessonId, GenerateQuizRequestDto dto)
    {
        var caller = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (caller == null)
            throw new UnauthorizedAccessException("მომხმარებელი ვერ მოიძებნა.");

        var isAuthorRole = caller.Role == UserRole.Admin || caller.Role == UserRole.Instructor;
        if ((!lessonId.HasValue || lessonId.Value == Guid.Empty) && !isAuthorRole)
            throw new UnauthorizedAccessException("მხოლოდ ინსტრუქტორს ან ადმინისტრატორს შეუძლია დრაფტ ქვიზის გენერაცია.");

        var count = Math.Clamp(dto.QuestionCount, 2, 30);
        Guid? courseId = null;
        string lessonTitle = isAuthorRole && !string.IsNullOrWhiteSpace(dto.FallbackTitle)
            ? dto.FallbackTitle.Trim()
            : "გაკვეთილის ტესტი";
        string contextSummary = isAuthorRole ? (dto.FallbackContentText?.Trim() ?? string.Empty) : string.Empty;
        string? resolvedTranscript = LooksLikeRealTranscript(contextSummary) ? contextSummary : null;

        if (lessonId.HasValue && lessonId.Value != Guid.Empty)
        {
            var lesson = await _context.Lessons.AsNoTracking()
                .Include(l => l.Section)
                    .ThenInclude(s => s!.Course)
                .FirstOrDefaultAsync(l => l.Id == lessonId.Value);

            if (lesson == null || lesson.Section == null)
                throw new KeyNotFoundException("გაკვეთილი ვერ მოიძებნა.");

            courseId = lesson.Section.CourseId;
            await EnsureUserCanReadLessonAiAsync(userId, courseId);

            var canOverrideLessonInputs = caller.Role == UserRole.Admin ||
                (caller.Role == UserRole.Instructor && lesson.Section.Course?.InstructorId == userId);

            lessonTitle = canOverrideLessonInputs && !string.IsNullOrWhiteSpace(dto.FallbackTitle)
                ? dto.FallbackTitle.Trim()
                : lesson.Title;

            var effectiveVideoUrl = canOverrideLessonInputs && !string.IsNullOrWhiteSpace(dto.FallbackVideoUrl)
                ? dto.FallbackVideoUrl.Trim()
                : (lesson.VideoUrl ?? string.Empty).Trim();

            var fallbackContentForAuthor = canOverrideLessonInputs ? (dto.FallbackContentText?.Trim() ?? string.Empty) : string.Empty;

            var analysis = await _context.LessonAiAnalyses.AsNoTracking().FirstOrDefaultAsync(a => a.LessonId == lesson.Id);
            var existingTranscript = await ReadTranscriptFromFileOrDbAsync(analysis);
            var analysisCoversVideo = analysis != null &&
                (string.IsNullOrWhiteSpace(effectiveVideoUrl) ||
                 string.Equals(analysis.AnalyzedVideoUrl, effectiveVideoUrl, StringComparison.OrdinalIgnoreCase));

            if ((!analysisCoversVideo || string.IsNullOrWhiteSpace(existingTranscript))
                && !LooksLikeRealTranscript(fallbackContentForAuthor)
                && !string.IsNullOrWhiteSpace(effectiveVideoUrl))
            {
                await AnalyzeLessonVideoAsync(userId, lesson.Id, new AnalyzeLessonVideoRequestDto
                {
                    ForceRefresh = analysis != null && canOverrideLessonInputs,
                    VideoUrl = canOverrideLessonInputs ? effectiveVideoUrl : null,
                    LessonTitle = lessonTitle,
                    DurationMinutes = lesson.DurationMinutes
                });
                analysis = await _context.LessonAiAnalyses.AsNoTracking().FirstOrDefaultAsync(a => a.LessonId == lesson.Id);
                existingTranscript = await ReadTranscriptFromFileOrDbAsync(analysis);
            }

            var transcriptForQuiz = !string.IsNullOrWhiteSpace(existingTranscript)
                ? existingTranscript
                : fallbackContentForAuthor;
            resolvedTranscript = LooksLikeRealTranscript(transcriptForQuiz) ? transcriptForQuiz : null;

            var condensedTranscript = CondenseTranscriptForAnalysisPrompt(transcriptForQuiz, 22000);
            var isVideoAnalyzed = analysis != null && IsRealVideoSourceType(analysis.SourceType);
            contextSummary = isVideoAnalyzed
                ? $"კურსი: {lesson.Section?.Course?.Title}\n" +
                  $"გაკვეთილი: {lessonTitle}\n" +
                  (!string.IsNullOrWhiteSpace(lesson.ContentText) ? $"ლექტორის აღწერა: {lesson.ContentText}\n\n" : "\n") +
                  $"ვიდეოდან ამოღებული სრული ტრანსკრიპტი:\n{condensedTranscript}\n\n" +
                  $"ვიდეოს შეჯამება:\n{analysis!.Summary}\n\n" +
                  $"თემები და დეტალები:\n{analysis.TopicsAndKeyPoints}\n\n" +
                  (!string.IsNullOrWhiteSpace(analysis.PracticeConcept) ? $"მთავარი კონცეფცია: {analysis.PracticeConcept}" : string.Empty)
                : $"კურსი: {lesson.Section?.Course?.Title}\n" +
                  $"გაკვეთილი: {lessonTitle}\n" +
                  $"ტრანსკრიპტი/ტექსტი:\n{condensedTranscript}\n\n" +
                  $"ვიდეოს ანალიზი: {analysis?.Summary}\n" +
                  $"თემები და პუნქტები: {analysis?.TopicsAndKeyPoints}\n" +
                  $"დამატებითი მასალა: {lesson.ContentText}";
        }
        else if (!LooksLikeRealTranscript(dto.FallbackContentText) && !string.IsNullOrWhiteSpace(dto.FallbackVideoUrl))
        {
            var draftAnalysis = await AnalyzeVideoUrlAsync(userId, new ExtractVideoUrlRequestDto
            {
                VideoUrl = dto.FallbackVideoUrl.Trim(),
                LessonTitle = lessonTitle,
                DurationMinutes = 10
            });
            resolvedTranscript = draftAnalysis.TranscriptText;
            var condensedDraftTranscript = CondenseTranscriptForAnalysisPrompt(draftAnalysis.TranscriptText, 22000);
            contextSummary =
                $"გაკვეთილი: {lessonTitle}\n" +
                (!string.IsNullOrWhiteSpace(dto.FallbackContentText) ? $"ლექტორის აღწერა: {dto.FallbackContentText.Trim()}\n\n" : "\n") +
                $"ვიდეოდან ამოღებული სრული ტრანსკრიპტი:\n{condensedDraftTranscript}\n\n" +
                $"ვიდეოს შეჯამება:\n{draftAnalysis.Summary}\n\n" +
                $"თემები და დეტალები:\n{draftAnalysis.TopicsAndKeyPoints}";
        }
        else if (!string.IsNullOrWhiteSpace(contextSummary))
        {
            contextSummary =
                $"გაკვეთილი: {lessonTitle}\n\n" +
                $"ვიდეოს ტრანსკრიპტი / შინაარსი:\n{CondenseTranscriptForAnalysisPrompt(contextSummary, 22000)}";
        }

        var (config, apiKey, _) = await EnsureUserCanCallAiAsync(userId, courseId);

        if (string.IsNullOrWhiteSpace(contextSummary))
        {
            contextSummary = $"გაკვეთილის თემა: {lessonTitle}.";
        }

        var prompt = BuildQuizGenerationPrompt(contextSummary, count, forExamBank: false);

        var contents = new List<object> { new { role = "user", parts = new[] { new { text = prompt } } } };
        var (jsonText, pt, ct) = await CallGeminiAsync(apiKey, config.Model, QuizAuthorSystemPrompt, contents, responseMimeType: "application/json", maxOutputTokens: 3200);
        await LogUsageAsync(userId, courseId, lessonId, "GenerateQuiz", config.Model, pt, ct);

        var parsed = ParseJsonPayload<GeneratedQuizJsonPayload>(jsonText);
        if (parsed == null || parsed.Questions == null || parsed.Questions.Count == 0)
            throw new InvalidOperationException("AI-მ ტესტის კითხვების გენერირება ვერ შეძლო.");

        var normalizedQuestions = parsed.Questions
            .Where(q => !string.IsNullOrWhiteSpace(q.QuestionText) && q.Options != null && q.Options.Count >= 2)
            .Select(q => new GeneratedQuizQuestionDto
            {
                QuestionText = SanitizeQuizQuestionText(q.QuestionText),
                Options = q.Options.Take(4).Select(SanitizeQuizOptionText).ToList(),
                CorrectIndex = Math.Clamp(q.CorrectIndex, 0, Math.Min(3, q.Options.Count - 1)),
                Explanation = SanitizeQuizOptionText(q.Explanation ?? string.Empty)
            })
            .ToList();

        return new GeneratedLessonQuizDto
        {
            LessonId = lessonId ?? Guid.Empty,
            Title = string.IsNullOrWhiteSpace(parsed.Title) ? $"AI ტესტი: {lessonTitle}" : parsed.Title.Trim(),
            TranscriptText = resolvedTranscript,
            Questions = normalizedQuestions
        };
    }

    private const string QuizAuthorSystemPrompt =
        "შენ ხარ საერთაშორისო სასერტიფიკაციო გამოცდების (AWS, Coursera, Google) დონის მეთოდისტი და ტესტების ავტორი. " +
        "ქმნი მხოლოდ თვითკმარ, აკადემიურად გამართულ, კონცეპტუალურ და პრაქტიკულ კითხვებს მოცემული თემატიკის ფარგლებში. " +
        "კატეგორიულად გეკრძალება კითხვის ან პასუხის ტექსტში ვიდეოზე, ლექციაზე ან ლექტორზე მინიშნება („ვიდეოს მიხედვით“, „ამ ლექციაში“, „ლექტორის თქმით“). " +
        "უპასუხე უშეცდომო, გამართული, ბუნებრივი ქართული მართლწერით.";

    public static string SanitizeQuizQuestionText(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var text = System.Text.RegularExpressions.Regex.Replace(raw.Trim(), @"\s+", " ");
        text = System.Text.RegularExpressions.Regex.Replace(
            text,
            @"(?:,\s*|\s+)(?:ამ\s+)?(?:ვიდეოს|ლექციის|გაკვეთილის|ლექტორის|ავტორის)\s+(?:მიხედვით|თქმით|თანახმად)(?=\s*\??$)",
            string.Empty,
            System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        text = System.Text.RegularExpressions.Regex.Replace(
            text,
            @"^(?:ამ\s+)?(?:ვიდეოს|ლექციის|გაკვეთილის|ლექტორის|ავტორის)\s+(?:მიხედვით|თქმით|თანახმად)[,:\s]+",
            string.Empty,
            System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        text = System.Text.RegularExpressions.Regex.Replace(text, @"\s+\?", "?");
        text = text.Trim();
        if (text.Length > 0 && char.IsAsciiLetterLower(text[0]))
            text = char.ToUpperInvariant(text[0]) + text[1..];
        return text;
    }

    public static string SanitizeQuizOptionText(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        return System.Text.RegularExpressions.Regex.Replace(raw.Trim(), @"\s+", " ");
    }

    private static string BuildQuizGenerationPrompt(string contextSummary, int count, bool forExamBank)
    {
        var examNote = forExamBank
            ? "კითხვები იყოს თემატურად მრავალფეროვანი, რათა გამოცდაზე შემთხვევითად შერჩეული 15 კითხვა სრულად ამოწმებდეს გაკვეთილის ყველა მთავარ კონცეფციას.\n"
            : string.Empty;

        return
            $"{contextSummary}\n\n" +
            $"დავალება: შეადგინე ზუსტად {count} სასერტიფიკაციო დონის Multiple Choice კითხვა ქართულ ენაზე, რომელიც ამოწმებს ზემოთ მოცემულ მასალაში განხილული ცოდნის რეალურ გააზრებასა და პრაქტიკულ გამოყენებას.\n" +
            examNote +
            "მკაცრი სასერტიფიკაციო წესები (დარღვევა დაუშვებელია):\n" +
            "1. თვითკმარი, პროფესიონალური ფორმულირება (მეტა-ფრაზების სრული აკრძალვა):\n" +
            "   - კატეგორიულად აკრძალულია კითხვაში ან პასუხებში სიტყვები: „ვიდეოს მიხედვით“, „ამ ვიდეოში“, „ლექციის მიხედვით“, „ამ გაკვეთილში“, „ლექტორის თქმით“, „ავტორმა აჩვენა“, „კადრში ჩანს“.\n" +
            "   - ყოველი კითხვა უნდა იყოს სრულად დამოუკიდებელი (standalone) და ცალსახად შეფასებადი საგნობრივი ცოდნით — ისე, თითქოს ოფიციალურ საერთაშორისო გამოცდაზეა დასმული.\n" +
            "   - ❌ აკრძალული მაგალითი: „საიდან იწყება პროექტის შექმნა ვიდეოს მიხედვით?“ ან „რა თემაზე ვისაუბრეთ ამ ლექციაში?“\n" +
            "   - ✅ სწორი სტილი: კონკრეტული კონცეპტუალური, ლოგიკური ან სცენარული კითხვა („რომელი მიდგომა უზრუნველყოფს X-ს?“, „რა შედეგს დააბრუნებს მოცემული კოდი?“, „რა იწვევს Y პრობლემას და როგორ სწორდება?“).\n" +
            "2. შინაარსობრივი ჩარჩო: დარჩი მხოლოდ ზემოთ მოცემულ მასალაში განხილული კონცეფციების, ინსტრუმენტებისა და თემების ფარგლებში — ნუ შემოიტან ისეთ მოწინავე თემებს, რაც ამ მასალაში საერთოდ არ ყოფილა.\n" +
            "3. პრაქტიკული და კონცეპტუალური სიღრმე (Bloom — გააზრება, გამოყენება, ანალიზი):\n" +
            "   - ტექნიკურ/პროგრამირების თემებზე: დასვი კონკრეტული მცირე ამოცანები, კოდის/გამოსახულების შედეგის გამოცნობა, შეცდომის (bug) პოვნა, ოპერატორების/მეთოდების განსხვავება და edge-case სცენარები.\n" +
            "   - დიზაინის, ბიზნესის ან ზოგად თემებზე: დასვი რეალური სამუშაო ქეისები, პრინციპების სწორი გამოყენება, საუკეთესო პრაქტიკისა და ტიპური შეცდომის გარჩევა.\n" +
            "4. ოთხივე სავარაუდო პასუხი (options) უნდა იყოს მაღალი კლასის:\n" +
            "   - აკრძალულია აბსურდული, არასერიოზული ან აშკარად მოსაშორებელი ვარიანტები (მაგ: „ინტერნეტიდან კოდის კოპირება“, „არაფრის გაკეთება“, „ყველა ზემოთ ჩამოთვლილი“, „არცერთი“).\n" +
            "   - ოთხივე ვარიანტი უნდა იყოს სერიოზული, პროფესიონალური, დაახლოებით ერთნაირი სიგრძისა და დამაჯერებელი დისტრაქტორებით.\n" +
            "   - გადაანაწილე `correctIndex` (0, 1, 2, 3) თანაბრად სხვადასხვა კითხვაზე.\n" +
            "5. უშეცდომო ქართული მართლწერა და სფეისები: გადაამოწმე, რომ არცერთ სიტყვაში არ იყოს გამოტოვებული ინტერვალი (სფეისი) ან გრამატიკული ხარვეზი.\n" +
            "6. explanation: 1-2 მოკლე, გამართული ქართული წინადადებით ახსენი რატომაა სწორი არჩეული პასუხი და რატომ ცდება ალტერნატივა (მეტა-ფრაზების გარეშე).\n\n" +
            "დააბრუნე მხოლოდ JSON: {\"title\":\"...\",\"questions\":[{\"questionText\":\"...\",\"options\":[\"...\",\"...\",\"...\",\"...\"],\"correctIndex\":1,\"explanation\":\"...\"}]}";
    }

    public async Task EnsureLessonQuizBankAsync(Guid lessonId, Guid userId)
    {
        var lesson = await _context.Lessons
            .Include(l => l.Section)
            .FirstOrDefaultAsync(l => l.Id == lessonId);

        if (lesson == null || string.Equals(lesson.LessonType, "Quiz", StringComparison.OrdinalIgnoreCase))
            return;

        var hasQuizQuestions = await _context.Quizzes
            .AsNoTracking()
            .Where(q => q.LessonId == lessonId)
            .SelectMany(q => q.Questions)
            .AnyAsync();

        if (hasQuizQuestions)
            return;

        var config = await LoadInternalConfigAsync();
        var apiKey = ResolveApiKey(config);
        if (!config.IsEnabled || string.IsNullOrWhiteSpace(apiKey))
            return;

        var analysis = await _context.LessonAiAnalyses
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.LessonId == lessonId);

        var existingTranscript = analysis != null
            ? await ReadTranscriptFromFileOrDbAsync(analysis)
            : null;

        if (analysis != null && !string.IsNullOrWhiteSpace(existingTranscript))
        {
            await EnsureAutoLessonQuizBankAsync(
                lesson,
                existingTranscript,
                analysis.Summary,
                analysis.TopicsAndKeyPoints,
                apiKey,
                config.Model,
                userId);
            return;
        }

        if (!string.IsNullOrWhiteSpace(lesson.VideoUrl))
        {
            await AnalyzeLessonVideoAsync(userId, lessonId, new AnalyzeLessonVideoRequestDto());
        }
    }

    private async Task<GeneratedLessonQuizDto?> GenerateAutoQuizBankDtoAsync(
        string lessonTitle,
        string transcriptText,
        string? summary,
        string? topics,
        int durationMinutes,
        string apiKey,
        string model,
        Guid userId,
        Guid? courseId = null,
        Guid? lessonId = null)
    {
        if (string.IsNullOrWhiteSpace(transcriptText))
            return null;

        // Generate a rich question bank (18-30 questions) so students receive random 5-15 question subsets per attempt
        var bankCount = durationMinutes >= 25 ? 30 : durationMinutes >= 12 ? 25 : 20;
        var condensedTranscript = CondenseTranscriptForAnalysisPrompt(transcriptText, 22000);
        var contextSummary =
            $"გაკვეთილი: {lessonTitle}\n\n" +
            $"ვიდეოდან ამოღებული სრული ტრანსკრიპტი:\n{condensedTranscript}\n\n" +
            $"შეჯამება:\n{summary}\n\n" +
            $"ძირითადი თემები:\n{topics}";

        var prompt = BuildQuizGenerationPrompt(contextSummary, bankCount, forExamBank: true);
        var contents = new List<object> { new { role = "user", parts = new[] { new { text = prompt } } } };

        var (jsonText, pt, ct) = await CallGeminiAsync(
            apiKey,
            model,
            QuizAuthorSystemPrompt,
            contents,
            responseMimeType: "application/json",
            maxOutputTokens: 5600);

        await LogUsageAsync(userId, courseId, lessonId, "AutoQuizBank", model, pt, ct);

        var parsed = ParseJsonPayload<GeneratedQuizJsonPayload>(jsonText);
        if (parsed?.Questions == null || parsed.Questions.Count == 0)
            return null;

        var validQuestions = parsed.Questions
            .Where(q => !string.IsNullOrWhiteSpace(q.QuestionText) && q.Options != null && q.Options.Count >= 2)
            .Select(q =>
            {
                var options = q.Options.Take(4).Select(SanitizeQuizOptionText).ToList();
                var correctIdx = Math.Clamp(q.CorrectIndex, 0, Math.Max(0, options.Count - 1));
                return new GeneratedQuizQuestionDto
                {
                    QuestionText = SanitizeQuizQuestionText(q.QuestionText),
                    Explanation = SanitizeQuizOptionText(q.Explanation ?? string.Empty),
                    Options = options,
                    CorrectIndex = correctIdx
                };
            })
            .ToList();

        if (validQuestions.Count == 0)
            return null;

        return new GeneratedLessonQuizDto
        {
            Title = string.IsNullOrWhiteSpace(parsed.Title) ? $"ტესტი: {lessonTitle}" : parsed.Title.Trim(),
            Description = "AI-ის მიერ ვიდეოს შინაარსიდან ავტომატურად გენერირებული კითხვების ბანკი (თითო მცდელობაზე სტუდენტს შემთხვევითად 5-15 კითხვა ეძლევა).",
            PassingScorePercentage = 70,
            Questions = validQuestions
        };
    }

    private async Task<GeneratedLessonQuizDto?> EnsureAutoLessonQuizBankAsync(
        Lesson lesson,
        string transcriptText,
        string? summary,
        string? topics,
        string apiKey,
        string model,
        Guid userId)
    {
        if (string.Equals(lesson.LessonType, "Quiz", StringComparison.OrdinalIgnoreCase))
            return null;

        var existingQuiz = await _context.Quizzes
            .Include(q => q.Questions)
                .ThenInclude(qu => qu.Options)
            .FirstOrDefaultAsync(q => q.LessonId == lesson.Id);

        if (existingQuiz != null && existingQuiz.Questions.Count > 0)
            return null;

        var generated = await GenerateAutoQuizBankDtoAsync(
            lesson.Title,
            transcriptText,
            summary,
            topics,
            lesson.DurationMinutes,
            apiKey,
            model,
            userId,
            lesson.Section?.CourseId,
            lesson.Id);

        if (generated == null || generated.Questions.Count == 0)
            return null;

        var quiz = existingQuiz;
        if (quiz == null)
        {
            quiz = new Quiz
            {
                Id = Guid.NewGuid(),
                LessonId = lesson.Id,
                Title = generated.Title,
                Description = generated.Description,
                PassingScorePercentage = generated.PassingScorePercentage,
                CreatedAt = DateTime.UtcNow
            };
            _context.Quizzes.Add(quiz);
        }

        for (var i = 0; i < generated.Questions.Count; i++)
        {
            var q = generated.Questions[i];
            var question = new QuizQuestion
            {
                Id = Guid.NewGuid(),
                QuizId = quiz.Id,
                QuestionText = q.QuestionText,
                Explanation = q.Explanation,
                OrderIndex = i + 1,
                Options = q.Options.Select((optText, optIdx) => new QuizOption
                {
                    Id = Guid.NewGuid(),
                    OptionText = optText,
                    IsCorrect = optIdx == q.CorrectIndex
                }).ToList()
            };
            _context.QuizQuestions.Add(question);
        }

        await _context.SaveChangesAsync();
        return generated;
    }
}

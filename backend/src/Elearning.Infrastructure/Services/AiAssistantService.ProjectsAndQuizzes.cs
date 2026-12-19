using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public partial class AiAssistantService
{
    public async Task<StudentCourseProjectDto?> GetCourseProjectAsync(Guid userId, Guid courseId)
    {
        var project = await _context.StudentCourseProjects.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId && p.CourseId == courseId);

        if (project == null) return null;
        return new StudentCourseProjectDto
        {
            CourseId = project.CourseId,
            ProjectTitle = project.ProjectTitle,
            ProjectDescription = project.ProjectDescription,
            UpdatedAt = project.UpdatedAt ?? project.CreatedAt
        };
    }

    public async Task<List<SuggestedProjectIdeaDto>> SuggestCourseProjectsAsync(Guid userId, Guid courseId)
    {
        var course = await _context.Courses.AsNoTracking()
            .Include(c => c.Sections)
                .ThenInclude(s => s.Lessons)
            .FirstOrDefaultAsync(c => c.Id == courseId);
        if (course == null) throw new KeyNotFoundException("კურსი ვერ მოიძებნა.");

        var (config, apiKey, _) = await EnsureUserCanCallAiAsync(userId, courseId);

        var syllabus = string.Join("\n", course.Sections
            .OrderBy(s => s.OrderIndex)
            .Select(s => $"- {s.Title}: " + string.Join(", ", s.Lessons.OrderBy(l => l.OrderIndex).Select(l => l.Title))));

        var prompt =
            $"კურსი: {course.Title} ({course.Level})\n" +
            $"აღწერა: {course.Description}\n" +
            $"სილაბუსი:\n{syllabus}\n\n" +
            "შემოთავაზე 4 განსხვავებული, თანამედროვე და სტუდენტისთვის საინტერესო სრული კურსის პრაქტიკული პროექტის იდეა ქართულ ენაზე, რომელსაც სტუდენტი ნაბიჯ-ნაბიჯ ააწყობს მთელი კურსის გავლისას (ყოველი ახალი გაკვეთილი ამ პროექტს ახალ ფუნქციონალს დაამატებს).\n" +
            "მნიშვნელოვანია: მოერიდე ბანალურ Todo/საყიდლების სიის აპებს და ნუ შეზღუდავ პროექტის აღწერას მხოლოდ ერთი კონკრეტული ოპერატორით — აღწერე საინტერესო, რეალური საბოლოო პროდუქტი (მაგ. მუსიკალური, ელ-კომერციის, ტურიზმის, სმარტ-ჰოუმის, ფინტექის ან კურსის სფეროზე მორგებული).\n" +
            "დააბრუნე მხოლოდ JSON მასივი ფორმატით: [{\"title\":\"...\",\"description\":\"...\",\"difficulty\":\"საშუალო\"}]";

        var contents = new List<object> { new { role = "user", parts = new[] { new { text = prompt } } } };
        var (jsonText, pt, ct) = await CallGeminiAsync(apiKey, config.Model, DefaultSystemPrompt, contents, responseMimeType: "application/json", maxOutputTokens: 1500);
        await LogUsageAsync(userId, courseId, null, "SuggestProjects", config.Model, pt, ct);

        var ideas = ParseJsonPayload<List<SuggestedProjectIdeaDto>>(jsonText);
        if (ideas == null || ideas.Count == 0)
        {
            throw new InvalidOperationException("AI-მ პროექტის იდეების დაგენერირება ვერ შეძლო.");
        }

        return ideas.Take(5).ToList();
    }

    public async Task<StudentCourseProjectDto> SaveCourseProjectAsync(Guid userId, Guid courseId, SaveStudentCourseProjectDto dto)
    {
        var title = dto.ProjectTitle?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(title))
            throw new ArgumentException("პროექტის დასახელება სავალდებულოა.");
        if (title.Length > 200)
            throw new ArgumentException("პროექტის დასახელება არ უნდა აღემატებოდეს 200 სიმბოლოს.");

        var courseExists = await _context.Courses.AsNoTracking().AnyAsync(c => c.Id == courseId);
        if (!courseExists) throw new KeyNotFoundException("კურსი ვერ მოიძებნა.");

        await EnsureUserCanReadLessonAiAsync(userId, courseId);

        var existing = await _context.StudentCourseProjects
            .FirstOrDefaultAsync(p => p.UserId == userId && p.CourseId == courseId);

        if (existing == null)
        {
            existing = new StudentCourseProject
            {
                UserId = userId,
                CourseId = courseId,
                ProjectTitle = title,
                ProjectDescription = (dto.ProjectDescription ?? string.Empty).Trim(),
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            _context.StudentCourseProjects.Add(existing);
        }
        else
        {
            existing.ProjectTitle = title;
            existing.ProjectDescription = (dto.ProjectDescription ?? string.Empty).Trim();
            existing.UpdatedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync();

        return new StudentCourseProjectDto
        {
            CourseId = existing.CourseId,
            ProjectTitle = existing.ProjectTitle,
            ProjectDescription = existing.ProjectDescription,
            UpdatedAt = existing.UpdatedAt ?? existing.CreatedAt
        };
    }

    public async Task<StudentLessonTaskDto?> GetLessonTaskAsync(Guid userId, Guid lessonId)
    {
        var task = await _context.StudentLessonTasks.AsNoTracking()
            .FirstOrDefaultAsync(t => t.UserId == userId && t.LessonId == lessonId);
        return task == null ? null : MapTaskDto(task);
    }

    public async Task<StudentLessonTaskDto> GenerateLessonTaskAsync(Guid userId, Guid lessonId)
    {
        var lesson = await _context.Lessons.AsNoTracking()
            .Include(l => l.Section)
                .ThenInclude(s => s!.Course)
            .FirstOrDefaultAsync(l => l.Id == lessonId);
        if (lesson == null || lesson.Section == null)
            throw new KeyNotFoundException("გაკვეთილი ვერ მოიძებნა.");

        var courseId = lesson.Section.CourseId;

        var existingSubmittedTask = await _context.StudentLessonTasks.AsNoTracking()
            .FirstOrDefaultAsync(t => t.UserId == userId && t.LessonId == lessonId);
        if (existingSubmittedTask != null &&
            (existingSubmittedTask.IsCompleted
             || !string.IsNullOrWhiteSpace(existingSubmittedTask.StudentSubmission)
             || !string.IsNullOrWhiteSpace(existingSubmittedTask.AiFeedback)))
        {
            throw new InvalidOperationException("ეს დავალება უკვე ჩაბარებული და შეფასებულია — ხელახლა ატვირთვა და შეცვლა დახურულია.");
        }

        var (config, apiKey, _) = await EnsureUserCanCallAiAsync(userId, courseId);

        // Ensure cached video analysis (with extracted transcript) exists
        var analysis = await _context.LessonAiAnalyses.AsNoTracking().FirstOrDefaultAsync(a => a.LessonId == lessonId);
        if (analysis == null || (string.IsNullOrWhiteSpace(analysis.TranscriptText) && !string.IsNullOrWhiteSpace(lesson.VideoUrl)))
        {
            await AnalyzeLessonVideoAsync(userId, lessonId, new AnalyzeLessonVideoRequestDto { ForceRefresh = analysis != null });
            analysis = await _context.LessonAiAnalyses.AsNoTracking().FirstOrDefaultAsync(a => a.LessonId == lessonId);
        }

        var project = await _context.StudentCourseProjects.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId && p.CourseId == courseId);

        var projectTitle = project?.ProjectTitle ?? "პერსონალური სასწავლო პროექტი";
        var projectDesc = project?.ProjectDescription ?? "პრაქტიკული აპლიკაცია ვიდეოს თემებზე დაყრდნობით";

        var previousTasks = await _context.StudentLessonTasks
            .AsNoTracking()
            .Include(t => t.Lesson)
                .ThenInclude(l => l!.Section)
            .Where(t => t.UserId == userId
                && t.LessonId != lessonId
                && t.Lesson != null
                && t.Lesson.Section != null
                && t.Lesson.Section.CourseId == courseId)
            .OrderBy(t => t.Lesson!.Section!.OrderIndex)
            .ThenBy(t => t.Lesson!.OrderIndex)
            .Select(t => new { LessonTitle = t.Lesson!.Title, t.TaskTitle, t.TaskInstructions, t.IsCompleted })
            .ToListAsync();

        var continuityBlock = previousTasks.Count > 0
            ? "წინა გაკვეთილებზე ამავე პროექტზე უკვე გაცემული ეტაპები (ახალი დავალება უნდა იყოს ამავე პროექტის, საქაღალდისა და ფაილების ლოგიკური გაგრძელება და განვითარება, და არა თავიდან დაწყება):\n" +
              string.Join("\n", previousTasks.Select((t, i) =>
              {
                  var snippet = string.IsNullOrWhiteSpace(t.TaskInstructions)
                      ? string.Empty
                      : " — " + t.TaskInstructions.Replace("\r", " ").Replace("\n", " ").Trim();
                  if (snippet.Length > 220) snippet = snippet[..220] + "...";
                  return $"{i + 1}. [{t.LessonTitle}] {t.TaskTitle} ({(t.IsCompleted ? "შესრულებულია" : "მიმდინარე")}){snippet}";
              })) +
              "\n\n"
            : string.Empty;

        var savedTranscript = CondenseTranscriptForAnalysisPrompt(await ReadTranscriptFromFileOrDbAsync(analysis, maxChars: null), 22000);
        var isVideoAnalyzed = analysis != null && IsRealVideoSourceType(analysis.SourceType);
        var sourceDesc = isVideoAnalyzed
            ? $"მიმდინარე გაკვეთილი: {lesson.Title}\n\n" +
              $"ვიდეოდან ამოღებული სრული ტრანსკრიპტი:\n{savedTranscript}\n\n" +
              $"ვიდეოს შეჯამება: {analysis!.Summary}\n" +
              $"ვიდეოში ნაჩვენები/გაჟღერებული თემები: {analysis.TopicsAndKeyPoints}\n" +
              $"მთავარი კონცეფცია: {analysis.PracticeConcept}"
            : $"კურსი: {lesson.Section.Course?.Title}\n" +
              $"გაკვეთილი: {lesson.Title}\n" +
              $"ტრანსკრიპტი/მასალა: {savedTranscript}\n" +
              $"შეჯამება: {analysis?.Summary}\n" +
              $"თემები: {analysis?.TopicsAndKeyPoints}\n" +
              $"კონცეფცია: {analysis?.PracticeConcept}";

        var prompt =
            $"{sourceDesc}\n\n" +
            $"სტუდენტის არჩეული გრძელვადიანი პროექტი: {projectTitle}\n" +
            $"პროექტის აღწერა: {projectDesc}\n\n" +
            $"{continuityBlock}" +
            "შექმენი კონკრეტული, შესრულებადი პრაქტიკული დავალება გამართულ ქართულ ენაზე შემდეგი მკაცრი წესებით:\n" +
            "1. მკაცრი თემატური საზღვრები და პროექტის ევოლუცია: მთავარი დავალება ააგე **უშუალოდ ამ ახალი ვიდეოს თემასა და ტექნიკაზე** (თუნდაც პროექტის საწყის აღწერაში ძველი გაკვეთილის თემა იყოს ნახსენები — ახლა ისწავლე რაც ამ ვიდეოშია, და სწორედ ეგ ახალი შესაძლებლობა დაამატე შენს პროექტს!). არ გადაახტე ისეთ ტექნოლოგიებზე, რაც არც ამ ვიდეოში ყოფილა და არც წინა გაკვეთილებში.\n" +
            "2. უწყვეტი პროექტის განვითარება (Continuity): თუ ზემოთ მოცემულია წინა გაკვეთილების ეტაპები, აუცილებლად გააგრძელე და განავითარე **იგივე პროექტი, იგივე საქაღალდე და უკვე შექმნილი ფაილები** (ახალი ფუნქციონალით ამ ვიდეოს მიხედვით), რათა გაკვეთილების გავლისას სტუდენტმა საბოლოოდ ერთიანი, რეალური და დასრულებული პროექტი ააწყოს.\n" +
            "3. პროფესიონალური დასახელებები: ნუ დააკოპირებ ბრმად ვიდეოში ნახსენებ სადემონსტრაციო სახელებს — საქაღალდისა და ფაილების სახელები (თუ პროგრამირებაა) იყოს სუფთა ინგლისურად kebab-case სტილში და არა Georglish-ით; ხილული ტექსტი და კონცეფცია კი სტუდენტის არჩეულ პროექტს მოარგე ქართულად.\n" +
            "4. მკაფიო ნაბიჯები (1, 2, 3...) და შემოწმების ფორმატი: დაწერე კონკრეტული, საინტერესო ნაბიჯები ზუსტი თანმიმდევრობით და ბოლოს უთხარი სტუდენტს, რა ჩასვას ქვედა ველში შესამოწმებლად (კოდი, გადაწყვეტილება ან ტექსტური აღწერა — არ მოითხოვო სქრინშოტი).\n" +
            "დააბრუნე JSON: {\"taskTitle\":\"...\",\"taskInstructions\":\"ნაბიჯ-ნაბიჯ ინსტრუქცია ქართულად (1, 2, 3... პუნქტებად + რა კოდი/ტექსტი ჩასვას შესამოწმებლად)\"}";

        var contents = new List<object> { new { role = "user", parts = new[] { new { text = prompt } } } };
        var (jsonText, pt, ct) = await CallGeminiAsync(apiKey, config.Model, DefaultSystemPrompt, contents, responseMimeType: "application/json", maxOutputTokens: 1600);
        await LogUsageAsync(userId, courseId, lessonId, "GenerateTask", config.Model, pt, ct);

        var parsed = ParseJsonPayload<GeneratedTaskJsonPayload>(jsonText) ?? new GeneratedTaskJsonPayload
        {
            TaskTitle = $"დავალება: {lesson.Title} ({projectTitle})",
            TaskInstructions = jsonText
        };

        var existing = await _context.StudentLessonTasks
            .FirstOrDefaultAsync(t => t.UserId == userId && t.LessonId == lessonId);

        if (existing == null)
        {
            existing = new StudentLessonTask
            {
                UserId = userId,
                LessonId = lessonId,
                ProjectTitleSnapshot = projectTitle,
                TaskTitle = (parsed.TaskTitle ?? lesson.Title).Trim(),
                TaskInstructions = (parsed.TaskInstructions ?? string.Empty).Trim(),
                IsCompleted = false,
                CreatedAt = DateTime.UtcNow
            };
            _context.StudentLessonTasks.Add(existing);
        }
        else
        {
            existing.ProjectTitleSnapshot = projectTitle;
            existing.TaskTitle = (parsed.TaskTitle ?? lesson.Title).Trim();
            existing.TaskInstructions = (parsed.TaskInstructions ?? string.Empty).Trim();
            existing.StudentSubmission = null;
            existing.AiFeedback = null;
            existing.ScoreOutOf10 = null;
            existing.AiImprovementSuggestions = null;
            existing.IsCompleted = false;
            existing.CompletedAt = null;
            existing.UpdatedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync();
        return MapTaskDto(existing);
    }

    public async Task<StudentLessonTaskDto> SubmitLessonTaskAsync(Guid userId, Guid lessonId, SubmitLessonTaskDto dto)
    {
        var submission = dto.Submission?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(submission))
            throw new ArgumentException("გთხოვთ შეიყვანოთ თქვენი პასუხი ან კოდი.");
        if (submission.Length > 8000)
            throw new ArgumentException("ნამუშევარი არ უნდა აღემატებოდეს 8000 სიმბოლოს.");

        var task = await _context.StudentLessonTasks
            .FirstOrDefaultAsync(t => t.UserId == userId && t.LessonId == lessonId);
        if (task == null)
            throw new KeyNotFoundException("ჯერ დააგენერირეთ გაკვეთილის დავალება.");

        // Single-submission lock: prevent second upload / re-grading once submitted & graded
        if (task.IsCompleted
            || !string.IsNullOrWhiteSpace(task.StudentSubmission)
            || !string.IsNullOrWhiteSpace(task.AiFeedback))
        {
            throw new InvalidOperationException("ეს დავალება უკვე ჩაბარებული და შეფასებულია — მეორედ ატვირთვა შეზღუდულია.");
        }

        var lesson = await _context.Lessons.AsNoTracking()
            .Include(l => l.Section)
            .FirstOrDefaultAsync(l => l.Id == lessonId);
        var courseId = lesson?.Section?.CourseId;
        var (config, apiKey, _) = await EnsureUserCanCallAiAsync(userId, courseId);
        var contextBlock = await BuildCourseLessonContextAsync(courseId, lessonId, userId, includeStudentProject: true);

        var prompt =
            $"დავალება ({task.ProjectTitleSnapshot}): {task.TaskTitle}\n" +
            $"ინსტრუქცია:\n{task.TaskInstructions}\n\n" +
            $"სტუდენტის წარმოდგენილი ნამუშევარი:\n{submission}\n\n" +
            "შეაფასე სტუდენტის ნამუშევარი ობიექტურად, მეგობრულად და კონსტრუქციულად ქართულ ენაზე:\n" +
            "1) score (მთელი რიცხვი 1-დან 10-მდე):\n" +
            "   - 9–10: ყველა მოთხოვნილი პუნქტი ზუსტად, სუფთად და სრულად არის შესრულებული.\n" +
            "   - 7–8: ძირითადი ნაწილი კარგია, მაგრამ მცირე დეტალი, პუნქტი ან სისუფთავე აკლია.\n" +
            "   - 5–6: ნაწილობრივ სწორია, მაგრამ მნიშვნელოვანი ნაბიჯები ან ლოგიკა გამორჩენილია.\n" +
            "   - 1–4: დავალების მოთხოვნებს არ პასუხობს ან სერიოზული შეცდომებია.\n" +
            "2) passed: true თუ score >= 6, წინააღმდეგ შემთხვევაში false.\n" +
            "3) feedback: 2–3 წინადადებით კონკრეტული შეფასება — რა გააკეთა სტუდენტმა კარგად და როგორ პასუხობს დავალებას.\n" +
            "4) improvementSuggestions: აუცილებლად ჩამოაყალიბე „რა იქნებოდა უფრო კარგი“ — 2–3 კონკრეტული, პრაქტიკული რჩევა (რა დეტალის დამატება, კოდის/სტრუქტურის დახვეწა, edge-case-ის გათვალისწინება ან უკეთესი მიდგომა გახდიდა ნამუშევარს უფრო პროფესიონალურს; მაქსიმალური ქულის შემთხვევაშიც კი მიეცი 1 სასარგებლო შემდეგი დონის რჩევა).\n" +
            "დააბრუნე მხოლოდ JSON: {\"passed\": true, \"score\": 8, \"feedback\": \"...\", \"improvementSuggestions\": \"...\"}";

        var contents = new List<object> { new { role = "user", parts = new[] { new { text = prompt } } } };
        var (jsonText, pt, ct) = await CallGeminiAsync(apiKey, config.Model, BuildSystemInstruction(config.SystemPrompt, contextBlock), contents, responseMimeType: "application/json", maxOutputTokens: 1800);
        await LogUsageAsync(userId, courseId, lessonId, "SubmitTask", config.Model, pt, ct);

        var parsed = ParseJsonPayload<TaskReviewJsonPayload>(jsonText);
        if (parsed == null)
        {
            throw new InvalidOperationException("AI შეფასების დამუშავება ვერ მოხერხდა. გთხოვთ სცადოთ დავალების ხელახლა გაგზავნა.");
        }

        var normalizedScore = parsed.Score.HasValue
            ? Math.Clamp(parsed.Score.Value, 1, 10)
            : (parsed.Passed ? 8 : 4);
        var passed = parsed.Score.HasValue ? normalizedScore >= 6 : parsed.Passed;

        task.StudentSubmission = submission;
        task.AiFeedback = (parsed.Feedback ?? string.Empty).Trim();
        task.ScoreOutOf10 = normalizedScore;
        task.AiImprovementSuggestions = string.IsNullOrWhiteSpace(parsed.ImprovementSuggestions)
            ? null
            : parsed.ImprovementSuggestions.Trim();
        task.IsCompleted = passed;
        task.CompletedAt = passed ? DateTime.UtcNow : null;
        task.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return MapTaskDto(task);
    }
}

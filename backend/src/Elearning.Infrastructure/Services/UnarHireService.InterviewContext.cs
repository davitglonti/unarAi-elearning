using System.Text;
using System.Text.RegularExpressions;
using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public partial class UnarHireService
{
    private static readonly Regex EnglishTechTokenRegex = new(
        @"\b[A-Za-z][A-Za-z0-9_.+#/-]{1,28}\b",
        RegexOptions.Compiled);

    private static readonly HashSet<string> CommonEnglishStopWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "the", "and", "for", "with", "from", "into", "that", "this", "your", "you", "are",
        "was", "were", "will", "have", "has", "had", "not", "but", "can", "all", "new",
        "use", "using", "how", "why", "what", "when", "where", "lesson", "course", "module",
        "part", "step", "intro", "introduction", "overview", "summary", "project"
    };

    private async Task<(string SystemPrompt, List<string> CustomVocabulary)> BuildCompactInterviewContextAsync(
        User user,
        Course course,
        string language,
        string interviewerStyle = "mentor")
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

        var isStrict = string.Equals(interviewerStyle?.Trim(), "strict", StringComparison.OrdinalIgnoreCase);
        var styleInstructionEn = isStrict
            ? "- INTERVIEWER PERSONA (STRICT SENIOR): Be direct, rigorous, and challenging like a Staff/Senior Engineer in a top tech company. Probe edge cases, performance, and trade-offs sharply without sugarcoating."
            : "- INTERVIEWER PERSONA (WARM MENTOR): Be warm, encouraging, and collaborative like a friendly senior mentor helping the candidate show their best practical thinking.";
        var styleInstructionKa = isStrict
            ? "- ინტერვიუერის სტილი (მკაცრი Senior): იყავი პირდაპირი, მომთხოვნი და ტექნიკურად სიღრმისეული, როგორც წამყვანი კომპანიის Senior ინჟინერი. თითოეულ პასუხზე ჩაეკითხე edge-case-ებზე, მასშტაბირებასა და ალტერნატივებზე."
            : "- ინტერვიუერის სტილი (მეგობრული მენტორი): იყავი თბილი, მშვიდი და მხარდამჭერი, როგორც გამოცდილი ქართველი მენტორი, რომ კანდიდატმა თავისუფლად გამოავლინოს რეალური ცოდნა.";

        var firstName = (user.FullName ?? "კანდიდატი").Split(' ', '@')[0];

        var prompt = language == "en"
            ? $"""
              You are a senior technical interviewer at UnarAi conducting a 6–9 minute live voice interview with {firstName} who just completed the course "{course.Title}".

              COURSE TOPICS & CONCEPTS:
              {syllabusLines}
              STUDENT PROJECT: {projectText}
              {(weakHints.Count > 0 ? $"QUIZ AREAS TO PROBE: {string.Join(", ", weakHints)}" : "")}{cvContextBlock}

              CONVERSATION RULES:
              {styleInstructionEn}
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
              {styleInstructionKa}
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
}

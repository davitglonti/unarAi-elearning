using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Elearning.UnitTests;

public class UnarHireServiceTests
{
    private static ElearningDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<ElearningDbContext>()
            .UseInMemoryDatabase($"UnarHireTests_{Guid.NewGuid()}")
            .Options;
        return new ElearningDbContext(options);
    }

    private static UnarHireService CreateService(ElearningDbContext context)
    {
        var cache = new MemoryCache(new MemoryCacheOptions());
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Gemini:ApiKey"] = "test-gemini-key"
            })
            .Build();

        return new UnarHireService(
            context,
            cache,
            config,
            new HttpClient(),
            NullLogger<UnarHireService>.Instance);
    }

    private static async Task<(User Student, Course Course, Lesson Lesson)> SeedCompletedStudentCourseAsync(
        ElearningDbContext context,
        bool completed = true)
    {
        var instructor = new User
        {
            Id = Guid.NewGuid(),
            Email = $"inst_{Guid.NewGuid():N}@unarai.com",
            FullName = "Instructor One",
            Role = UserRole.Instructor
        };
        var student = new User
        {
            Id = Guid.NewGuid(),
            Email = $"stu_{Guid.NewGuid():N}@unarai.com",
            FullName = "Nika Beridze",
            Role = UserRole.Student
        };
        var category = new Category
        {
            Id = Guid.NewGuid(),
            Name = "Programming",
            Slug = $"prog-{Guid.NewGuid():N}"[..12]
        };
        var course = new Course
        {
            Id = Guid.NewGuid(),
            Title = "React & .NET Core Clean Architecture",
            Slug = $"react-dotnet-{Guid.NewGuid():N}"[..16],
            InstructorId = instructor.Id,
            Instructor = instructor,
            CategoryId = category.Id,
            Category = category,
            IsPublished = true,
            ApprovalStatus = "Approved"
        };
        var section = new Section
        {
            Id = Guid.NewGuid(),
            CourseId = course.Id,
            Course = course,
            Title = "Dependency Injection & Hooks",
            OrderIndex = 1
        };
        var lesson = new Lesson
        {
            Id = Guid.NewGuid(),
            SectionId = section.Id,
            Section = section,
            Title = "Async Middleware Patterns",
            OrderIndex = 1
        };
        var enrollment = new Enrollment
        {
            Id = Guid.NewGuid(),
            UserId = student.Id,
            User = student,
            CourseId = course.Id,
            Course = course,
            IsCompleted = completed
        };

        context.Users.AddRange(instructor, student);
        context.Categories.Add(category);
        context.Courses.Add(course);
        context.Sections.Add(section);
        context.Lessons.Add(lesson);
        context.Enrollments.Add(enrollment);
        if (completed)
        {
            context.LessonProgresses.Add(new LessonProgress
            {
                Id = Guid.NewGuid(),
                UserId = student.Id,
                LessonId = lesson.Id,
                IsCompleted = true
            });
        }
        await context.SaveChangesAsync();

        return (student, course, lesson);
    }

    [Fact]
    public async Task GetConfigAsync_DefaultsToFreeTrialAndTwoAttempts()
    {
        using var context = CreateDbContext();
        var service = CreateService(context);

        var config = await service.GetConfigAsync();

        config.PriceGel.Should().Be(0m);
        config.IsFreeTrial.Should().BeTrue();
        config.AttemptsPerCourse.Should().Be(2);
    }

    [Fact]
    public async Task UpdateAdminConfigAsync_PersistsPaidPriceAndClampsBounds()
    {
        using var context = CreateDbContext();
        var service = CreateService(context);

        var updated = await service.UpdateAdminConfigAsync(new UpdateUnarHireAdminConfigDto
        {
            PriceGel = 29m,
            AttemptsPerCourse = 99
        });

        updated.PriceGel.Should().Be(29m);
        updated.IsFreeTrial.Should().BeFalse();
        updated.AttemptsPerCourse.Should().Be(10);

        var reloaded = await service.GetConfigAsync();
        reloaded.PriceGel.Should().Be(29m);
        reloaded.IsFreeTrial.Should().BeFalse();
    }

    [Fact]
    public async Task StartInterviewAsync_FreeTrialCompletedCourse_SucceedsWithoutManualLevel()
    {
        using var context = CreateDbContext();
        var (student, course, _) = await SeedCompletedStudentCourseAsync(context, completed: true);
        var service = CreateService(context);

        var started = await service.StartInterviewAsync(student.Id, new StartUnarHireInterviewDto
        {
            CourseId = course.Id,
            Language = "ka"
        });

        started.InterviewId.Should().NotBeEmpty();
        started.WsTicket.Should().NotBeNullOrWhiteSpace();
        started.Language.Should().Be("ka");
        started.MaxDurationSeconds.Should().Be(600);

        var stored = await context.UnarHireInterviews.SingleAsync(i => i.Id == started.InterviewId);
        stored.Status.Should().Be("Pending");
        stored.CourseId.Should().Be(course.Id);
    }

    [Fact]
    public async Task StartInterviewAsync_RejectsIncompleteCourse()
    {
        using var context = CreateDbContext();
        var (student, course, _) = await SeedCompletedStudentCourseAsync(context, completed: false);
        var service = CreateService(context);

        var act = async () => await service.StartInterviewAsync(student.Id, new StartUnarHireInterviewDto
        {
            CourseId = course.Id,
            Language = "ka"
        });

        await act.Should().ThrowAsync<UnauthorizedAccessException>();
    }

    [Fact]
    public async Task StartInterviewAsync_EnforcesPaidPassWhenPriceAboveZero()
    {
        using var context = CreateDbContext();
        var (student, course, _) = await SeedCompletedStudentCourseAsync(context, completed: true);
        var service = CreateService(context);

        await service.UpdateAdminConfigAsync(new UpdateUnarHireAdminConfigDto
        {
            PriceGel = 19m,
            AttemptsPerCourse = 2
        });

        var act = async () => await service.StartInterviewAsync(student.Id, new StartUnarHireInterviewDto
        {
            CourseId = course.Id,
            Language = "en"
        });

        await act.Should().ThrowAsync<SubscriptionPaymentRequiredException>();

        context.Orders.Add(new Order
        {
            Id = Guid.NewGuid(),
            UserId = student.Id,
            CourseId = course.Id,
            OrderType = "UnarHirePass",
            PaymentStatus = PaymentStatus.Paid,
            RefundStatus = RefundRequestStatus.None,
            Amount = 19m,
            TransactionId = "TX-HIRE-1"
        });
        await context.SaveChangesAsync();

        var paidStart = await service.StartInterviewAsync(student.Id, new StartUnarHireInterviewDto
        {
            CourseId = course.Id,
            Language = "en"
        });

        paidStart.InterviewId.Should().NotBeEmpty();
        paidStart.Language.Should().Be("en");
    }

    [Fact]
    public async Task CompleteInterviewAsync_MarksTooShortSessionAsIncomplete()
    {
        using var context = CreateDbContext();
        var (student, course, _) = await SeedCompletedStudentCourseAsync(context, completed: true);
        var interview = new UnarHireInterview
        {
            Id = Guid.NewGuid(),
            UserId = student.Id,
            CourseId = course.Id,
            Language = "ka",
            Status = "Active",
            DurationSeconds = 12,
            StudentWordCount = 3,
            TranscriptJson = "[]"
        };
        context.UnarHireInterviews.Add(interview);
        await context.SaveChangesAsync();

        var service = CreateService(context);

        var result = await service.CompleteInterviewAsync(student.Id, interview.Id);
        result.Status.Should().Be("Incomplete");

        var refreshed = await context.UnarHireInterviews.SingleAsync(i => i.Id == interview.Id);
        refreshed.Status.Should().Be("Incomplete");
    }

    [Fact]
    public async Task PublicPass_RespectsOptInPrivacyFlag()
    {
        using var context = CreateDbContext();
        var (student, _, _) = await SeedCompletedStudentCourseAsync(context, completed: true);
        var service = CreateService(context);

        var pass = await service.UpdatePassOptInAsync(student.Id, new UpdateUnarPassOptInDto
        {
            IsDiscoverableByEmployers = false,
            Headline = "Full-Stack .NET Engineer"
        });

        pass.IsDiscoverableByEmployers.Should().BeFalse();

        // Anonymous visitor cannot view private UnarPass (returns 404 / KeyNotFoundException to prevent enumeration)
        var anonAct = async () => await service.GetPublicPassAsync(pass.PublicSlug);
        await anonAct.Should().ThrowAsync<KeyNotFoundException>();

        // Owner can preview their own private UnarPass
        var ownerView = await service.GetPublicPassAsync(pass.PublicSlug, viewerUserId: student.Id);
        ownerView.Headline.Should().Be("Full-Stack .NET Engineer");

        // Enable Opt-in -> public visitor can now view it
        await service.UpdatePassOptInAsync(student.Id, new UpdateUnarPassOptInDto
        {
            IsDiscoverableByEmployers = true,
            Headline = "Full-Stack .NET Engineer"
        });

        var publicView = await service.GetPublicPassAsync(pass.PublicSlug);
        publicView.IsDiscoverableByEmployers.Should().BeTrue();
        publicView.StudentName.Should().Be("Nika Beridze");
    }

    [Fact]
    public async Task GetAdminCandidatesAsync_SortsByScoreDescendingAndFiltersByOptInAndExperience()
    {
        using var context = CreateDbContext();
        var (student1, course, _) = await SeedCompletedStudentCourseAsync(context, completed: true);
        var student2 = new User
        {
            Id = Guid.NewGuid(),
            Email = $"stu2_{Guid.NewGuid():N}@unarai.com",
            FullName = "Mariam Kapanadze",
            Role = UserRole.Student
        };
        context.Users.Add(student2);

        context.UnarHireInterviews.AddRange(
            new UnarHireInterview
            {
                Id = Guid.NewGuid(),
                UserId = student1.Id,
                CourseId = course.Id,
                Status = "Completed",
                AssessedLevel = "Starter",
                OverallScore = 42,
                ExperienceLevel = "სასწავლო პროექტები",
                ExperienceSummary = "მხოლოდ სასწავლო დავალებები.",
                ExperienceVerified = false
            },
            new UnarHireInterview
            {
                Id = Guid.NewGuid(),
                UserId = student2.Id,
                CourseId = course.Id,
                Status = "Completed",
                AssessedLevel = "Strong Junior",
                OverallScore = 88,
                ExperienceLevel = "1-2 წელი",
                ExperienceSummary = "მუშაობდა React და .NET API პროექტებზე.",
                ExperienceVerified = true
            });

        context.UnarPassProfiles.Add(new UnarPassProfile
        {
            Id = Guid.NewGuid(),
            UserId = student2.Id,
            PublicSlug = "mariam-123456",
            IsDiscoverableByEmployers = true,
            Headline = "React & .NET Developer"
        });
        await context.SaveChangesAsync();

        var service = CreateService(context);

        var all = await service.GetAdminCandidatesAsync();
        all.Should().HaveCount(2);
        all[0].StudentName.Should().Be("Mariam Kapanadze");
        all[0].OverallScore.Should().Be(88);
        all[0].ExperienceLevel.Should().Be("1-2 წელი");
        all[0].ExperienceVerified.Should().BeTrue();
        all[1].OverallScore.Should().Be(42);

        var topOptIn = await service.GetAdminCandidatesAsync(minScore: 80, onlyOptIn: true);
        topOptIn.Should().ContainSingle();
        topOptIn[0].PublicSlug.Should().Be("mariam-123456");
    }

    [Fact]
    public void GeorgianCascadeHelpers_ExtractAndParseTurnsCleanly()
    {
        var geminiResponse = """
            {
              "candidates": [{
                "content": {
                  "parts": [
                    { "thought": true, "text": "Internal reasoning should be skipped." },
                    { "text": "```json\n{\"reply\":\"გასაგებია, მადლობა. მითხარი, როგორ გააკეთე კომპონენტები?\",\"stage\":\"practical\",\"shouldComplete\":false}\n```" }
                  ]
                }
              }]
            }
            """;

        var extracted = UnarHireService.ExtractFirstNonThoughtText(geminiResponse);
        var parsed = UnarHireService.ParseCascadeBrainJson(extracted);

        parsed.Should().NotBeNull();
        parsed!.Reply.Should().Be("გასაგებია, მადლობა. მითხარი, როგორ გააკეთე კომპონენტები?");
        parsed.Stage.Should().Be("practical");
        parsed.ShouldComplete.Should().BeFalse();
    }

    [Fact]
    public void GeorgianCascadeHelpers_ResolveStageProgressionCoversAllStages()
    {
        UnarHireService.ResolveGeorgianStageDirective(1, 60).Should().Contain("ეტაპი 2");
        UnarHireService.ResolveGeorgianStageDirective(5, 290).Should().Contain("ეტაპი 3");
        UnarHireService.ResolveGeorgianStageDirective(6, 390).Should().Contain("ეტაპ 4-ზე");
        UnarHireService.ResolveGeorgianStageDirective(8, 470).Should().Contain("shouldComplete=true");
    }

    [Fact]
    public void GeorgianCascadeHelpers_NormalizeSpokenGeorgianTextStripsMarkdown()
    {
        var raw = "  გასაგებია,  **Figma**-ში   `Auto Layout`   გამოიყენე?  ";
        UnarHireService.NormalizeSpokenGeorgianText(raw).Should().Be("გასაგებია, Figma-ში Auto Layout გამოიყენე?");
    }

    [Fact]
    public void GeorgianCascadeHelpers_SmartMidThoughtGraceDetectsHesitation()
    {
        UnarHireService.ShouldExtendGeorgianTurnGrace("მე პროექტში გამოვიყენე და").Should().BeTrue();
        UnarHireService.ShouldExtendGeorgianTurnGrace("ანუ,").Should().BeTrue();
        UnarHireService.ShouldExtendGeorgianTurnGrace("კი, Auto Layout-ით ავაწყვე.").Should().BeFalse();

        UnarHireService.ResolveTtsStyleForStage("intro").Should().Contain("Warm, welcoming");
        UnarHireService.ResolveTtsStyleForStage("debugging").Should().Contain("collaborative");
        UnarHireService.ResolveTtsStyleForStage("closing").Should().Contain("farewell");
    }
}

using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;

namespace Elearning.UnitTests;

public class QuizServiceTests
{
    private readonly ElearningDbContext _context;
    private readonly Mock<IEnrollmentService> _enrollmentMock;
    private readonly QuizService _quizService;

    public QuizServiceTests()
    {
        var options = new DbContextOptionsBuilder<ElearningDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;

        _context = new ElearningDbContext(options);
        _enrollmentMock = new Mock<IEnrollmentService>();
        _quizService = new QuizService(_context, _enrollmentMock.Object);
    }

    [Fact]
    public async Task SubmitQuizAsync_AllCorrectAnswers_ReturnsPassedAnd100Percent()
    {
        // Arrange
        var user = new User { Id = Guid.NewGuid(), Email = "quizzer@unarai.com", FullName = "Quizzer", Role = UserRole.Student };
        var course = new Course { Id = Guid.NewGuid(), Title = "C# Mastery", Price = 0 };
        var section = new Section { Id = Guid.NewGuid(), CourseId = course.Id, Course = course, Title = "Basics" };
        var lesson = new Lesson { Id = Guid.NewGuid(), SectionId = section.Id, Section = section, Title = "Intro", IsFreePreview = true };

        var option1 = new QuizOption { Id = Guid.NewGuid(), OptionText = "Correct A", IsCorrect = true };
        var option2 = new QuizOption { Id = Guid.NewGuid(), OptionText = "Wrong B", IsCorrect = false };

        var question = new QuizQuestion
        {
            Id = Guid.NewGuid(),
            QuestionText = "What is 2+2?",
            Options = new List<QuizOption> { option1, option2 }
        };

        var quiz = new Quiz
        {
            Id = Guid.NewGuid(),
            LessonId = lesson.Id,
            Lesson = lesson,
            Title = "Math Quiz",
            PassingScorePercentage = 70,
            Questions = new List<QuizQuestion> { question }
        };

        _context.Users.Add(user);
        _context.Courses.Add(course);
        _context.Sections.Add(section);
        _context.Lessons.Add(lesson);
        _context.Quizzes.Add(quiz);
        await _context.SaveChangesAsync();

        var request = new QuizSubmitRequestDto
        {
            Answers = new Dictionary<Guid, Guid> { { question.Id, option1.Id } }
        };

        // Act
        var result = await _quizService.SubmitQuizAsync(quiz.Id, user.Id, request);

        // Assert
        result.Passed.Should().BeTrue();
        result.LessonCompleted.Should().BeTrue();
        result.IsInCooldown.Should().BeFalse();
        result.ScorePercentage.Should().Be(100);
        result.CorrectAnswersCount.Should().Be(1);

        var attempts = await _context.QuizAttempts.Where(qa => qa.QuizId == quiz.Id && qa.UserId == user.Id).ToListAsync();
        attempts.Should().HaveCount(1);
        attempts[0].Passed.Should().BeTrue();
        attempts[0].ScorePercentage.Should().Be(100);
    }

    [Fact]
    public async Task SubmitQuizAsync_ThreeFailedAttempts_TriggersOneHourCooldownExceptionOnFourthAttempt()
    {
        // Arrange
        var user = new User { Id = Guid.NewGuid(), Email = "repeat_fail@unarai.com", FullName = "Failer", Role = UserRole.Student };
        var course = new Course { Id = Guid.NewGuid(), Title = "Docker & K8s", Price = 0 };
        var section = new Section { Id = Guid.NewGuid(), CourseId = course.Id, Course = course, Title = "Containers" };
        var lesson = new Lesson { Id = Guid.NewGuid(), SectionId = section.Id, Section = section, Title = "Docker Basics", IsFreePreview = true };

        var correctOpt = new QuizOption { Id = Guid.NewGuid(), OptionText = "Correct Option", IsCorrect = true };
        var wrongOpt = new QuizOption { Id = Guid.NewGuid(), OptionText = "Wrong Option", IsCorrect = false };

        var question = new QuizQuestion
        {
            Id = Guid.NewGuid(),
            QuestionText = "Question 1",
            Options = new List<QuizOption> { correctOpt, wrongOpt }
        };

        var quiz = new Quiz
        {
            Id = Guid.NewGuid(),
            LessonId = lesson.Id,
            Lesson = lesson,
            Title = "Container Quiz",
            PassingScorePercentage = 70,
            Questions = new List<QuizQuestion> { question }
        };

        _context.Users.Add(user);
        _context.Courses.Add(course);
        _context.Sections.Add(section);
        _context.Lessons.Add(lesson);
        _context.Quizzes.Add(quiz);

        // Seed 3 recent failed attempts in the database within past 15 minutes
        for (int i = 0; i < 3; i++)
        {
            _context.QuizAttempts.Add(new QuizAttempt
            {
                QuizId = quiz.Id,
                UserId = user.Id,
                ScorePercentage = 0,
                Passed = false,
                AttemptedAt = DateTime.UtcNow.AddMinutes(-10 * (3 - i))
            });
        }
        await _context.SaveChangesAsync();

        var request = new QuizSubmitRequestDto
        {
            Answers = new Dictionary<Guid, Guid> { { question.Id, wrongOpt.Id } }
        };

        // Act & Assert
        var act = async () => await _quizService.SubmitQuizAsync(quiz.Id, user.Id, request);

        var ex = await act.Should().ThrowAsync<QuizCooldownException>();
        ex.Which.RemainingCooldownSeconds.Should().BeGreaterThan(0);
        ex.Which.Message.Should().Contain("Exam cooldown active");
    }

    [Fact]
    public async Task StartOrResumeAndSaveProgress_PersistsSessionAcrossReload_AndTerminatesAtThreeStrikes()
    {
        var instructor = new User { Id = Guid.NewGuid(), FullName = "Instructor", Email = "inst1@test.com", PasswordHash = "x", Role = UserRole.Instructor };
        var user = new User { Id = Guid.NewGuid(), FullName = "Student", Email = "s1@test.com", PasswordHash = "x", Role = UserRole.Student };
        var course = new Course { Id = Guid.NewGuid(), Title = "Course", ApprovalStatus = "Approved", IsPublished = true, InstructorId = instructor.Id, Instructor = instructor };
        var section = new Section { Id = Guid.NewGuid(), CourseId = course.Id, Course = course, Title = "Sec" };
        var lesson = new Lesson { Id = Guid.NewGuid(), SectionId = section.Id, Section = section, Title = "Exam", DurationMinutes = 15, IsFreePreview = true };
        var q1 = new QuizQuestion { Id = Guid.NewGuid(), QuestionText = "Q1", OrderIndex = 1 };
        var opt1 = new QuizOption { Id = Guid.NewGuid(), OptionText = "A", IsCorrect = true, QuizQuestion = q1 };
        q1.Options.Add(opt1);
        var quiz = new Quiz { Id = Guid.NewGuid(), LessonId = lesson.Id, Lesson = lesson, Title = "Quiz", PassingScorePercentage = 70, Questions = new List<QuizQuestion> { q1 } };

        _context.Users.Add(instructor);
        _context.Users.Add(user);
        _context.Courses.Add(course);
        _context.Sections.Add(section);
        _context.Lessons.Add(lesson);
        _context.Quizzes.Add(quiz);
        await _context.SaveChangesAsync();

        var started = await _quizService.StartOrResumeSessionAsync(quiz.Id, user.Id, new StartQuizSessionRequestDto { DurationMinutes = 15 });
        started.Status.Should().Be("InProgress");
        started.RemainingSeconds.Should().BeGreaterThan(0);

        var saved = await _quizService.SaveSessionProgressAsync(quiz.Id, user.Id, new SaveQuizSessionProgressDto
        {
            Answers = new Dictionary<Guid, Guid> { { q1.Id, opt1.Id } },
            CurrentQuestionIndex = 0,
            StrikeCount = 2
        });
        saved.StrikeCount.Should().Be(2);
        saved.Answers.Should().ContainKey(q1.Id);

        // Resuming via GetQuizByLessonIdAsync must restore the active session
        var reloaded = await _quizService.GetQuizByLessonIdAsync(lesson.Id, user.Id);
        reloaded.Should().NotBeNull();
        reloaded!.ActiveSession.Should().NotBeNull();
        reloaded.ActiveSession!.StrikeCount.Should().Be(2);
        reloaded.ActiveSession.Answers.Should().ContainKey(q1.Id);

        // Attempting to lower strike count downward should be clamped cleanly
        var attemptedDowngrade = await _quizService.SaveSessionProgressAsync(quiz.Id, user.Id, new SaveQuizSessionProgressDto
        {
            Answers = new Dictionary<Guid, Guid> { { q1.Id, opt1.Id } },
            CurrentQuestionIndex = 0,
            StrikeCount = 0
        });
        attemptedDowngrade.StrikeCount.Should().Be(2);

        // 3rd strike terminates session and logs failed attempt
        var terminated = await _quizService.SaveSessionProgressAsync(quiz.Id, user.Id, new SaveQuizSessionProgressDto
        {
            Answers = new Dictionary<Guid, Guid> { { q1.Id, opt1.Id } },
            CurrentQuestionIndex = 0,
            StrikeCount = 3
        });
        terminated.Status.Should().Be("Terminated");
        _context.QuizAttempts.Count(a => a.QuizId == quiz.Id && a.UserId == user.Id && !a.Passed && a.StrikeCount == 3).Should().Be(1);
    }

    [Fact]
    public async Task SubmitQuizAsync_TimedOutWithPartialAnswers_ScoresWithoutThrowing()
    {
        var user = new User { Id = Guid.NewGuid(), FullName = "Student", Email = "s2@test.com", PasswordHash = "x", Role = UserRole.Student };
        var course = new Course { Id = Guid.NewGuid(), Title = "Course", ApprovalStatus = "Approved", IsPublished = true, InstructorId = Guid.NewGuid() };
        var section = new Section { Id = Guid.NewGuid(), CourseId = course.Id, Course = course, Title = "Sec" };
        var lesson = new Lesson { Id = Guid.NewGuid(), SectionId = section.Id, Section = section, Title = "Quiz", IsFreePreview = true };
        var questions = new List<QuizQuestion>();
        Guid firstQId = Guid.Empty;
        Guid firstRightOptId = Guid.Empty;
        for (int i = 0; i < 20; i++)
        {
            var q = new QuizQuestion { Id = Guid.NewGuid(), QuestionText = $"Q{i}", OrderIndex = i + 1 };
            var right = new QuizOption { Id = Guid.NewGuid(), OptionText = "Right", IsCorrect = true, QuizQuestion = q };
            var wrong = new QuizOption { Id = Guid.NewGuid(), OptionText = "Wrong", IsCorrect = false, QuizQuestion = q };
            q.Options.Add(right);
            q.Options.Add(wrong);
            if (i == 0) { firstQId = q.Id; firstRightOptId = right.Id; }
            questions.Add(q);
        }
        var quiz = new Quiz { Id = Guid.NewGuid(), LessonId = lesson.Id, Lesson = lesson, Title = "20 Bank", PassingScorePercentage = 70, Questions = questions };

        _context.Users.Add(user);
        _context.Courses.Add(course);
        _context.Sections.Add(section);
        _context.Lessons.Add(lesson);
        _context.Quizzes.Add(quiz);
        await _context.SaveChangesAsync();

        var session = await _quizService.StartOrResumeSessionAsync(quiz.Id, user.Id);
        var drawnFirstQ = session.Questions[0].Id;
        var drawnFirstOpt = questions.First(x => x.Id == drawnFirstQ).Options.First(o => o.IsCorrect).Id;

        var result = await _quizService.SubmitQuizAsync(quiz.Id, user.Id, new QuizSubmitRequestDto
        {
            Answers = new Dictionary<Guid, Guid> { { drawnFirstQ, drawnFirstOpt } },
            IsTimedOut = true,
            StrikeCount = 1
        });

        result.TotalQuestions.Should().Be(15);
        result.CorrectAnswersCount.Should().Be(1);
        result.Passed.Should().BeFalse();
        var updatedSession = await _context.QuizSessions.FindAsync(session.Id);
        updatedSession!.Status.Should().Be("Expired");
    }

    [Theory]
    [InlineData("საიდან იწყება პრაქტიკული პროექტის შექმნა ვიდეოს მიხედვით?", "საიდან იწყება პრაქტიკული პროექტის შექმნა?")]
    [InlineData("ამ ლექციის მიხედვით, რა არის REST API?", "რა არის REST API?")]
    [InlineData("ლექტორის თქმით: რომელი HTTP მეთოდია იდემპოტენტური?", "რომელი HTTP მეთოდია იდემპოტენტური?")]
    [InlineData("რა  არის   Dependency   Injection?", "რა არის Dependency Injection?")]
    public void SanitizeQuizQuestionText_RemovesVideoAndLectureMetaReferences(string input, string expected)
    {
        var sanitized = AiAssistantService.SanitizeQuizQuestionText(input);
        sanitized.Should().Be(expected);
    }

    [Fact]
    public void SanitizeQuizOptionText_NormalizesWhitespace()
    {
        var sanitized = AiAssistantService.SanitizeQuizOptionText("  მონაცემთა   ბაზის   ინდექსირება  ");
        sanitized.Should().Be("მონაცემთა ბაზის ინდექსირება");
    }

    [Fact]
    public async Task SubmitQuizAsync_VideoLessonUnder80Percent_DoesNotThrowAndPreservesPosition()
    {
        var instructor = new User { Id = Guid.NewGuid(), FullName = "Inst", Email = "inst_q80@unarai.com", Role = UserRole.Instructor };
        var student = new User { Id = Guid.NewGuid(), FullName = "Student", Email = "stud_q80@unarai.com", Role = UserRole.Student };
        var course = new Course { Id = Guid.NewGuid(), Title = "Video+Quiz", InstructorId = instructor.Id, Instructor = instructor, IsPublished = true, ApprovalStatus = "Approved" };
        var section = new Section { Id = Guid.NewGuid(), CourseId = course.Id, Course = course, Title = "S1", OrderIndex = 1 };
        var lesson = new Lesson
        {
            Id = Guid.NewGuid(),
            SectionId = section.Id,
            Section = section,
            Title = "Video Lesson With Quiz",
            VideoUrl = "https://cdn.unarai.com/vid.mp4",
            DurationMinutes = 10, // requires 480s watch time
            LessonType = "Video",
            OrderIndex = 1
        };
        var q1 = new QuizQuestion { Id = Guid.NewGuid(), QuestionText = "Q1", OrderIndex = 1 };
        var opt1 = new QuizOption { Id = Guid.NewGuid(), OptionText = "Right", IsCorrect = true, QuizQuestion = q1 };
        q1.Options.Add(opt1);
        var quiz = new Quiz { Id = Guid.NewGuid(), LessonId = lesson.Id, Lesson = lesson, Title = "Quiz", PassingScorePercentage = 70, Questions = new List<QuizQuestion> { q1 } };

        _context.Users.AddRange(instructor, student);
        _context.Courses.Add(course);
        _context.Sections.Add(section);
        _context.Lessons.Add(lesson);
        _context.Quizzes.Add(quiz);
        _context.Enrollments.Add(new Enrollment { UserId = student.Id, CourseId = course.Id });
        _context.LessonProgresses.Add(new LessonProgress { UserId = student.Id, LessonId = lesson.Id, LastWatchedPositionSeconds = 180, IsCompleted = false });
        await _context.SaveChangesAsync();

        var realQuizService = new QuizService(_context, new EnrollmentService(_context));
        var result = await realQuizService.SubmitQuizAsync(quiz.Id, student.Id, new QuizSubmitRequestDto
        {
            Answers = new Dictionary<Guid, Guid> { { q1.Id, opt1.Id } }
        });

        result.Passed.Should().BeTrue();
        result.LessonCompleted.Should().BeFalse();
        result.IsInCooldown.Should().BeFalse();
        result.ScorePercentage.Should().Be(100);
        result.FeedbackMessage.Should().Contain("80%");

        var progress = await _context.LessonProgresses.SingleAsync(lp => lp.UserId == student.Id && lp.LessonId == lesson.Id);
        progress.IsCompleted.Should().BeFalse();
        progress.LastWatchedPositionSeconds.Should().Be(180);
    }

    [Fact]
    public async Task StartOrResumeSessionAsync_IgnoresClientDurationTamperingAndExpiresStaleSession()
    {
        var instructor = new User { Id = Guid.NewGuid(), FullName = "Inst", Email = "inst_dur@unarai.com", Role = UserRole.Instructor };
        var student = new User { Id = Guid.NewGuid(), FullName = "Student", Email = "stud_dur@unarai.com", Role = UserRole.Student };
        var course = new Course { Id = Guid.NewGuid(), Title = "Proctored", InstructorId = instructor.Id, Instructor = instructor, IsPublished = true, ApprovalStatus = "Approved" };
        var section = new Section { Id = Guid.NewGuid(), CourseId = course.Id, Course = course, Title = "S1", OrderIndex = 1 };
        var lesson = new Lesson { Id = Guid.NewGuid(), SectionId = section.Id, Section = section, Title = "Exam", DurationMinutes = 15, IsFreePreview = true };
        var q1 = new QuizQuestion { Id = Guid.NewGuid(), QuestionText = "Q1", OrderIndex = 1 };
        var opt1 = new QuizOption { Id = Guid.NewGuid(), OptionText = "A", IsCorrect = true, QuizQuestion = q1 };
        q1.Options.Add(opt1);
        var quiz = new Quiz { Id = Guid.NewGuid(), LessonId = lesson.Id, Lesson = lesson, Title = "Quiz", PassingScorePercentage = 70, Questions = new List<QuizQuestion> { q1 } };

        _context.Users.AddRange(instructor, student);
        _context.Courses.Add(course);
        _context.Sections.Add(section);
        _context.Lessons.Add(lesson);
        _context.Quizzes.Add(quiz);
        await _context.SaveChangesAsync();

        // Client attempts to tamper duration to 180 minutes on a 15-minute exam
        var started = await _quizService.StartOrResumeSessionAsync(quiz.Id, student.Id, new StartQuizSessionRequestDto { DurationMinutes = 180 });
        (started.ExpiresAt - started.StartedAt).TotalMinutes.Should().BeApproximately(15, 0.2);

        // Force expire session and verify SaveSessionProgressAsync refuses to overwrite answers
        var dbSession = await _context.QuizSessions.SingleAsync(s => s.Id == started.Id);
        dbSession.ExpiresAt = DateTime.UtcNow.AddMinutes(-2);
        await _context.SaveChangesAsync();

        var afterExpirySave = await _quizService.SaveSessionProgressAsync(quiz.Id, student.Id, new SaveQuizSessionProgressDto
        {
            Answers = new Dictionary<Guid, Guid> { { q1.Id, opt1.Id } },
            CurrentQuestionIndex = 0,
            StrikeCount = 0
        });
        afterExpirySave.Status.Should().Be("Expired");
        afterExpirySave.Answers.Should().BeEmpty();
    }

    [Fact]
    public async Task CourseAccessService_GetAccessibleCourseIdsAsync_BatchResolvesCorrectly()
    {
        var instructor = new User { Id = Guid.NewGuid(), FullName = "Inst", Email = "inst_batch@unarai.com", Role = UserRole.Instructor };
        var student = new User { Id = Guid.NewGuid(), FullName = "Stud", Email = "stud_batch@unarai.com", Role = UserRole.Student };
        var c1 = new Course { Id = Guid.NewGuid(), Title = "Enrolled", InstructorId = instructor.Id, IsPublished = true, ApprovalStatus = "Approved" };
        var c2 = new Course { Id = Guid.NewGuid(), Title = "NotEnrolled", InstructorId = instructor.Id, IsPublished = true, ApprovalStatus = "Approved" };

        _context.Users.AddRange(instructor, student);
        _context.Courses.AddRange(c1, c2);
        _context.Enrollments.Add(new Enrollment { UserId = student.Id, CourseId = c1.Id });
        await _context.SaveChangesAsync();

        var accessService = new CourseAccessService(_context);
        var studentAccess = await accessService.GetAccessibleCourseIdsAsync(student.Id, new[] { c1.Id, c2.Id });
        studentAccess.Should().Contain(c1.Id);
        studentAccess.Should().NotContain(c2.Id);

        var instructorAccess = await accessService.GetAccessibleCourseIdsAsync(instructor.Id, new[] { c1.Id, c2.Id });
        instructorAccess.Should().BeEquivalentTo(new[] { c1.Id, c2.Id });
    }

    [Fact]
    public void AuthService_UrlSanitizers_RejectJavascriptAndAllowSafeUrls()
    {
        AuthService.NormalizeSafeWebsiteUrl("https://unarai.ge").Should().Be("https://unarai.ge");
        AuthService.NormalizeSafeWebsiteUrl("   ").Should().BeNull();
        FluentActions.Invoking(() => AuthService.NormalizeSafeWebsiteUrl("javascript:alert(1)"))
            .Should().Throw<ArgumentException>();

        AuthService.NormalizeSafeAvatarUrl("/uploads/public/avatar.png").Should().Be("/uploads/public/avatar.png");
        AuthService.NormalizeSafeAvatarUrl("https://cdn.unarai.com/a.webp").Should().Be("https://cdn.unarai.com/a.webp");
        FluentActions.Invoking(() => AuthService.NormalizeSafeAvatarUrl("javascript:evil()"))
            .Should().Throw<ArgumentException>();
    }
}

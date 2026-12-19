using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;

namespace Elearning.UnitTests;

public class CareerTrackServiceTests
{
    private static ElearningDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<ElearningDbContext>()
            .UseInMemoryDatabase($"CareerTrackDb_{Guid.NewGuid():N}")
            .Options;
        return new ElearningDbContext(options);
    }

    private static async Task<(User Student, Course Course1, Lesson Lesson1, Course Course2, Lesson Lesson2)> SeedCoursesAsync(ElearningDbContext context)
    {
        var instructor = new User { Id = Guid.NewGuid(), FullName = "Inst", Email = "inst_trk@unarai.com", Role = UserRole.Instructor };
        var student = new User { Id = Guid.NewGuid(), FullName = "Nino Beridze", Email = "nino_trk@unarai.com", Role = UserRole.Student, IsSubscribed = true };
        var category = new Category { Id = Guid.NewGuid(), Name = "Frontend", Slug = "frontend" };

        var c1 = new Course { Id = Guid.NewGuid(), Title = "HTML & CSS", Slug = "html-css", InstructorId = instructor.Id, CategoryId = category.Id, IsPublished = true, ApprovalStatus = "Approved" };
        var s1 = new Section { Id = Guid.NewGuid(), CourseId = c1.Id, Title = "S1", OrderIndex = 1 };
        var l1 = new Lesson { Id = Guid.NewGuid(), SectionId = s1.Id, Title = "L1", DurationMinutes = 10, OrderIndex = 1 };

        var c2 = new Course { Id = Guid.NewGuid(), Title = "React", Slug = "react", InstructorId = instructor.Id, CategoryId = category.Id, IsPublished = true, ApprovalStatus = "Approved" };
        var s2 = new Section { Id = Guid.NewGuid(), CourseId = c2.Id, Title = "S2", OrderIndex = 1 };
        var l2 = new Lesson { Id = Guid.NewGuid(), SectionId = s2.Id, Title = "L2", DurationMinutes = 15, OrderIndex = 1 };

        context.Users.AddRange(instructor, student);
        context.Categories.Add(category);
        context.Courses.AddRange(c1, c2);
        context.Sections.AddRange(s1, s2);
        context.Lessons.AddRange(l1, l2);
        await context.SaveChangesAsync();

        return (student, c1, l1, c2, l2);
    }

    [Fact]
    public async Task CareerTrack_FullLifecycleWithCapstone_ComputesProgressAndIssuesTrackCertificate()
    {
        using var context = CreateDbContext();
        var (student, c1, l1, c2, l2) = await SeedCoursesAsync(context);
        var service = new CareerTrackService(context);

        var created = await service.CreateTrackAsync(new UpsertCareerTrackDto
        {
            Title = "Junior Frontend Developer",
            Subtitle = "0-დან დასაქმებამდე",
            Description = "სრული Frontend ბილიკი",
            Level = "Beginner",
            TargetRole = "Junior Frontend Developer",
            CapstoneTitle = "E-Commerce SPA",
            CapstonePrompt = "ააწყვე React ონლაინ მაღაზია და ატვირთე GitHub-ზე.",
            IsPublished = true,
            Courses = new List<UpsertCareerTrackCourseItemDto>
            {
                new() { CourseId = c1.Id, StepOrder = 1, IsRequired = true },
                new() { CourseId = c2.Id, StepOrder = 2, IsRequired = true }
            }
        });

        created.Slug.Should().Be("junior-frontend-developer");
        created.CoursesCount.Should().Be(2);

        // Start track
        var started = await service.StartTrackAsync(student.Id, created.Id);
        started.IsEnrolled.Should().BeTrue();
        started.ProgressPercentage.Should().Be(0);
        started.CapstoneUnlocked.Should().BeFalse();

        // Attempting capstone before finishing courses must fail
        var earlyCapstone = async () => await service.SubmitCapstoneAsync(student.Id, created.Id, new SubmitTrackCapstoneDto
        {
            ProjectUrl = "https://github.com/nino/shop"
        });
        await earlyCapstone.Should().ThrowAsync<InvalidOperationException>();

        // Complete Course 1 -> 40% (half of 80% course weight)
        context.LessonProgresses.Add(new LessonProgress { UserId = student.Id, LessonId = l1.Id, IsCompleted = true });
        await context.SaveChangesAsync();
        var mid = await service.GetTrackBySlugAsync(created.Slug, student.Id);
        mid!.ProgressPercentage.Should().Be(40);
        mid.CompletedCoursesCount.Should().Be(1);
        mid.NextCourseId.Should().Be(c2.Id);

        // Complete Course 2 -> 80% and Capstone unlocked
        context.LessonProgresses.Add(new LessonProgress { UserId = student.Id, LessonId = l2.Id, IsCompleted = true });
        await context.SaveChangesAsync();
        var coursesDone = await service.GetTrackBySlugAsync(created.Slug, student.Id);
        coursesDone!.ProgressPercentage.Should().Be(80);
        coursesDone.AllRequiredCoursesCompleted.Should().BeTrue();
        coursesDone.CapstoneUnlocked.Should().BeTrue();

        // Reject unsafe javascript: URL
        var xssCapstone = async () => await service.SubmitCapstoneAsync(student.Id, created.Id, new SubmitTrackCapstoneDto
        {
            ProjectUrl = "javascript:alert(1)"
        });
        await xssCapstone.Should().ThrowAsync<ArgumentException>();

        // Submit valid Capstone -> 90% Pending
        var submission = await service.SubmitCapstoneAsync(student.Id, created.Id, new SubmitTrackCapstoneDto
        {
            ProjectUrl = "https://github.com/nino/shop",
            Notes = "React + Tailwind"
        });
        submission.Status.Should().Be("Pending");

        // Admin approves -> 100% + TrackCertificate issued automatically
        var reviewed = await service.ReviewCapstoneSubmissionAsync(submission.Id, new ReviewTrackCapstoneDto
        {
            Status = "Approved",
            Score = 96,
            Feedback = "სუფთა არქიტექტურა!"
        });
        reviewed.Status.Should().Be("Approved");
        reviewed.Score.Should().Be(96);

        var finalTrack = await service.GetTrackBySlugAsync(created.Slug, student.Id);
        finalTrack!.ProgressPercentage.Should().Be(100);
        finalTrack.HasCertificate.Should().BeTrue();
        finalTrack.MyCertificate.Should().NotBeNull();
        finalTrack.MyCertificate!.CertificateNumber.Should().StartWith("UNAR-TRK-");

        // Public verification by number and hash
        var verified = await service.VerifyTrackCertificateAsync(finalTrack.MyCertificate.CertificateNumber);
        verified.Should().NotBeNull();
        verified!.StudentName.Should().Be("Nino Beridze");
        verified.TrackTitle.Should().Be("Junior Frontend Developer");
    }

    [Fact]
    public async Task CareerTrack_WithoutCapstone_AllowsDirectCertificateClaimAt100Percent()
    {
        using var context = CreateDbContext();
        var (student, c1, l1, _, _) = await SeedCoursesAsync(context);
        var service = new CareerTrackService(context);

        var track = await service.CreateTrackAsync(new UpsertCareerTrackDto
        {
            Title = "Web Foundations",
            IsPublished = true,
            Courses = new List<UpsertCareerTrackCourseItemDto>
            {
                new() { CourseId = c1.Id, StepOrder = 1, IsRequired = true }
            }
        });

        context.LessonProgresses.Add(new LessonProgress { UserId = student.Id, LessonId = l1.Id, IsCompleted = true });
        await context.SaveChangesAsync();

        var cert = await service.ClaimTrackCertificateAsync(student.Id, track.Id);
        cert.CertificateNumber.Should().StartWith("UNAR-TRK-");
        cert.TrackId.Should().Be(track.Id);
    }
}

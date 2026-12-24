using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Elearning.UnitTests;

public class FreeCourseEnrollmentTests
{
    private static ElearningDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<ElearningDbContext>()
            .UseInMemoryDatabase(databaseName: $"FreeCourse_{Guid.NewGuid():N}")
            .Options;
        return new ElearningDbContext(options);
    }

    [Fact]
    public async Task FreeCourse_RegisteredStudent_CanEnrollAndAccessAllLessons()
    {
        await using var context = CreateDbContext();

        var instructor = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Instructor",
            Email = "inst@unarai.com",
            PasswordHash = "hash",
            Role = UserRole.Instructor
        };
        var student = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Regular Student",
            Email = "student@unarai.com",
            PasswordHash = "hash",
            Role = UserRole.Student,
            IsSubscribed = false
        };
        var category = new Category { Id = Guid.NewGuid(), Name = "Programming", Slug = "programming" };
        var course = new Course
        {
            Id = Guid.NewGuid(),
            Title = "Free Intro Course",
            Description = "Completely free for registered users",
            CategoryId = category.Id,
            InstructorId = instructor.Id,
            Price = 0m,
            IsPublished = true,
            ApprovalStatus = "Approved"
        };
        var section = new Section
        {
            Id = Guid.NewGuid(),
            CourseId = course.Id,
            Course = course,
            Title = "Section 1",
            OrderIndex = 1
        };
        var lesson = new Lesson
        {
            Id = Guid.NewGuid(),
            SectionId = section.Id,
            Section = section,
            Title = "Lesson 1 (Not Free Preview)",
            VideoUrl = "https://cdn.unarai.com/free-lesson-1.mp4",
            ContentText = "Full lesson content",
            IsFreePreview = false,
            OrderIndex = 1
        };

        context.Users.AddRange(instructor, student);
        context.Categories.Add(category);
        context.Courses.Add(course);
        context.Sections.Add(section);
        context.Lessons.Add(lesson);
        await context.SaveChangesAsync();

        var accessService = new CourseAccessService(context);
        var enrollmentService = new EnrollmentService(context, courseAccessService: accessService);

        var enrolled = await enrollmentService.EnrollUserAsync(student.Id, course.Id);
        enrolled.Should().BeTrue();

        var hasAccess = await accessService.HasCourseAccessAsync(student.Id, course.Id);
        hasAccess.Should().BeTrue();

        var learningContent = await enrollmentService.GetCourseLearningContentAsync(course.Id, student.Id, student.Email);
        learningContent.Sections.SelectMany(s => s.Lessons)
            .Should().ContainSingle(l => l.Id == lesson.Id && l.VideoUrl == "https://cdn.unarai.com/free-lesson-1.mp4");

        var myCourses = await enrollmentService.GetUserCoursesAsync(student.Id);
        myCourses.Should().ContainSingle(c => c.CourseId == course.Id);
    }

    [Fact]
    public async Task FreeCourse_CreateCheckoutSession_ThrowsInvalidOperationException()
    {
        await using var context = CreateDbContext();

        var instructor = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Instructor",
            Email = "inst2@unarai.com",
            PasswordHash = "hash",
            Role = UserRole.Instructor
        };
        var student = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Student",
            Email = "student2@unarai.com",
            PasswordHash = "hash",
            Role = UserRole.Student
        };
        var category = new Category { Id = Guid.NewGuid(), Name = "Design", Slug = "design" };
        var freeCourse = new Course
        {
            Id = Guid.NewGuid(),
            Title = "Free Design Course",
            CategoryId = category.Id,
            InstructorId = instructor.Id,
            Price = 0m,
            IsPublished = true,
            ApprovalStatus = "Approved"
        };

        context.Users.AddRange(instructor, student);
        context.Categories.Add(category);
        context.Courses.Add(freeCourse);
        await context.SaveChangesAsync();

        var enrollmentService = new EnrollmentService(context);
        var promoService = new PromoCodeService(context);
        var paymentService = new PaymentService(context, enrollmentService, promoService);

        var act = async () => await paymentService.CreateCheckoutSessionAsync(student.Id, new CheckoutRequestDto
        {
            CourseId = freeCourse.Id,
            AcceptRefundPolicy = true
        });

        await act.Should().ThrowAsync<InvalidOperationException>()
            .WithMessage("*უფასოა*");
    }

    [Fact]
    public async Task FreeCourse_CreateFullCourse_PersistsZeroPrice()
    {
        await using var context = CreateDbContext();

        var admin = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Admin",
            Email = "admin@unarai.com",
            PasswordHash = "hash",
            Role = UserRole.Admin
        };
        var category = new Category { Id = Guid.NewGuid(), Name = "AI", Slug = "ai" };
        context.Users.Add(admin);
        context.Categories.Add(category);
        await context.SaveChangesAsync();

        var instructorService = new InstructorCourseService(context);
        var created = await instructorService.CreateFullCourseAsync(admin.Id, admin.Email, isAdmin: true, new CreateFullCourseDto
        {
            Title = "Free AI Basics",
            Description = "Intro to AI for everyone",
            CategoryId = category.Id,
            Price = 0m,
            Level = CourseLevel.Beginner,
            IsPublished = true,
            IsOpenAccess = true
        });

        created.Price.Should().Be(0m);
        created.IsPublished.Should().BeTrue();
        created.ApprovalStatus.Should().Be("Approved");

        var stored = await context.Courses.FindAsync(created.Id);
        stored.Should().NotBeNull();
        stored!.Price.Should().Be(0m);
    }
}

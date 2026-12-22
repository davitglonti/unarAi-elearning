using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;

namespace Elearning.UnitTests;

public class SecuritySprintStage1Tests
{
    private ElearningDbContext CreateInMemoryDbContext()
    {
        var options = new DbContextOptionsBuilder<ElearningDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        return new ElearningDbContext(options);
    }

    [Fact]
    public async Task GetInstructorPublicProfileAsync_WhenUserIsStudent_ThrowsKeyNotFoundException()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var student = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Student User",
            Email = "student@test.com",
            PasswordHash = "hash",
            Role = UserRole.Student
        };
        context.Users.Add(student);
        await context.SaveChangesAsync();

        var tokenServiceMock = new Mock<ITokenService>();
        var emailServiceMock = new Mock<IEmailService>();
        var config = new ConfigurationBuilder().Build();
        var authService = new AuthService(context, tokenServiceMock.Object, config, emailServiceMock.Object, NullLogger<AuthService>.Instance);

        // Act & Assert - Querying by ID must throw KeyNotFoundException
        var actById = async () => await authService.GetInstructorPublicProfileAsync(student.Id.ToString());
        await actById.Should().ThrowAsync<KeyNotFoundException>()
            .WithMessage("*was not found*");

        // Querying by name/email must throw KeyNotFoundException
        var actByName = async () => await authService.GetInstructorPublicProfileAsync(student.FullName);
        await actByName.Should().ThrowAsync<KeyNotFoundException>()
            .WithMessage("*was not found*");
    }

    [Fact]
    public async Task GetInstructorPublicProfileAsync_WhenUserIsAdmin_ThrowsKeyNotFoundException()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var admin = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Admin User",
            Email = "admin@test.com",
            PasswordHash = "hash",
            Role = UserRole.Admin
        };
        context.Users.Add(admin);
        await context.SaveChangesAsync();

        var tokenServiceMock = new Mock<ITokenService>();
        var emailServiceMock = new Mock<IEmailService>();
        var config = new ConfigurationBuilder().Build();
        var authService = new AuthService(context, tokenServiceMock.Object, config, emailServiceMock.Object, NullLogger<AuthService>.Instance);

        // Act & Assert - Must not disclose admin identity or email
        var actById = async () => await authService.GetInstructorPublicProfileAsync(admin.Id.ToString());
        await actById.Should().ThrowAsync<KeyNotFoundException>()
            .WithMessage("*was not found*");

        var actByEmail = async () => await authService.GetInstructorPublicProfileAsync(admin.Email);
        await actByEmail.Should().ThrowAsync<KeyNotFoundException>()
            .WithMessage("*was not found*");
    }

    [Fact]
    public async Task GetInstructorPublicProfileAsync_WhenAdminAuthoredPublishedCourse_ReturnsPublicInstructorProfileWithoutLeakingRoleOrEmail()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var adminAuthor = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Davit Glonti",
            Email = "admin.author@unarai.ge",
            PasswordHash = "hash",
            Role = UserRole.Admin
        };
        var course = new Course
        {
            Id = Guid.NewGuid(),
            Title = "ui/ux შესავალი",
            InstructorId = adminAuthor.Id,
            IsPublished = true,
            ApprovalStatus = "Approved",
            IsDeleted = false,
            Price = 0m
        };
        adminAuthor.AuthoredCourses.Add(course);
        context.Users.Add(adminAuthor);
        await context.SaveChangesAsync();

        var tokenServiceMock = new Mock<ITokenService>();
        var emailServiceMock = new Mock<IEmailService>();
        var config = new ConfigurationBuilder().Build();
        var authService = new AuthService(context, tokenServiceMock.Object, config, emailServiceMock.Object, NullLogger<AuthService>.Instance);

        // Act
        var profile = await authService.GetInstructorPublicProfileAsync(adminAuthor.Id.ToString());

        // Assert
        profile.Should().NotBeNull();
        profile.FullName.Should().Be("Davit Glonti");
        profile.Role.Should().Be("Instructor");
        profile.Email.Should().BeNull();
        profile.AuthoredCourses.Should().HaveCount(1);

        // Still must not allow lookup by private admin email
        var actByEmail = async () => await authService.GetInstructorPublicProfileAsync(adminAuthor.Email);
        await actByEmail.Should().ThrowAsync<KeyNotFoundException>()
            .WithMessage("*was not found*");
    }

    [Fact]
    public async Task AddOrUpdateInstructorReviewAsync_RequiresCompletedCourse_AndBlocksIncompleteOrSelf()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var instructor = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Davit Glonti",
            Email = "instructor@unarai.ge",
            PasswordHash = "hash",
            Role = UserRole.Instructor
        };
        var incompleteStudent = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Incomplete Student",
            Email = "incomplete@unarai.ge",
            PasswordHash = "hash",
            Role = UserRole.Student
        };
        var graduateStudent = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Graduate Student",
            Email = "grad@unarai.ge",
            PasswordHash = "hash",
            Role = UserRole.Student
        };
        var course = new Course
        {
            Id = Guid.NewGuid(),
            Title = "ui/ux შესავალი",
            InstructorId = instructor.Id,
            IsPublished = true,
            ApprovalStatus = "Approved",
            IsDeleted = false,
            Price = 0m
        };
        context.Users.AddRange(instructor, incompleteStudent, graduateStudent);
        context.Courses.Add(course);
        context.Enrollments.AddRange(
            new Enrollment { UserId = incompleteStudent.Id, CourseId = course.Id, IsCompleted = false },
            new Enrollment { UserId = graduateStudent.Id, CourseId = course.Id, IsCompleted = true, CompletedAt = DateTime.UtcNow }
        );
        await context.SaveChangesAsync();

        var tokenServiceMock = new Mock<ITokenService>();
        var emailServiceMock = new Mock<IEmailService>();
        var config = new ConfigurationBuilder().Build();
        var authService = new AuthService(context, tokenServiceMock.Object, config, emailServiceMock.Object, NullLogger<AuthService>.Instance);

        // 1. Incomplete student cannot review
        var profileForIncomplete = await authService.GetInstructorPublicProfileAsync(instructor.Id.ToString(), incompleteStudent.Id);
        profileForIncomplete.CanReview.Should().BeFalse();
        profileForIncomplete.HasCompletedCourse.Should().BeFalse();

        var actIncomplete = async () => await authService.AddOrUpdateInstructorReviewAsync(
            incompleteStudent.Id,
            instructor.Id.ToString(),
            new Elearning.Application.DTOs.CreateInstructorReviewDto { Rating = 5, Comment = "ძალიან კარგი ლექტორია" });
        await actIncomplete.Should().ThrowAsync<UnauthorizedAccessException>();

        // 2. Instructor cannot review themselves
        var actSelf = async () => await authService.AddOrUpdateInstructorReviewAsync(
            instructor.Id,
            instructor.Id.ToString(),
            new Elearning.Application.DTOs.CreateInstructorReviewDto { Rating = 5, Comment = "საკუთარი შეფასება" });
        await actSelf.Should().ThrowAsync<InvalidOperationException>();

        // 3. Graduate student can create and update their review
        var profileForGrad = await authService.GetInstructorPublicProfileAsync(instructor.Id.ToString(), graduateStudent.Id);
        profileForGrad.CanReview.Should().BeTrue();
        profileForGrad.HasCompletedCourse.Should().BeTrue();

        var created = await authService.AddOrUpdateInstructorReviewAsync(
            graduateStudent.Id,
            instructor.Id.ToString(),
            new Elearning.Application.DTOs.CreateInstructorReviewDto { Rating = 5, Comment = "უმაღლესი დონის ახსნა და პრაქტიკა!" });
        created.Rating.Should().Be(5);
        created.StudentName.Should().Be("Graduate Student");

        var updated = await authService.AddOrUpdateInstructorReviewAsync(
            graduateStudent.Id,
            instructor.Id.ToString(),
            new Elearning.Application.DTOs.CreateInstructorReviewDto { Rating = 4, Comment = "განახლებული შეფასება, ძალიან მომეწონა." });
        updated.Id.Should().Be(created.Id);
        updated.Rating.Should().Be(4);

        var refreshedProfile = await authService.GetInstructorPublicProfileAsync(instructor.Id.ToString(), graduateStudent.Id);
        refreshedProfile.Reviews.Should().HaveCount(1);
        refreshedProfile.MyReview.Should().NotBeNull();
        refreshedProfile.MyReview!.Rating.Should().Be(4);
    }

    [Fact]
    public async Task GetInstructorPublicProfileAsync_WhenInstructorExists_NullifiesPrivateEmail()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var instructor = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Prof. Jane Smith",
            Email = "jane.private@university.edu",
            PasswordHash = "hash",
            Role = UserRole.Instructor
        };
        var course = new Course
        {
            Id = Guid.NewGuid(),
            Title = "Cloud Architecture",
            InstructorId = instructor.Id,
            Price = 200m
        };
        instructor.AuthoredCourses.Add(course);
        context.Users.Add(instructor);
        await context.SaveChangesAsync();

        var tokenServiceMock = new Mock<ITokenService>();
        var emailServiceMock = new Mock<IEmailService>();
        var config = new ConfigurationBuilder().Build();
        var authService = new AuthService(context, tokenServiceMock.Object, config, emailServiceMock.Object, NullLogger<AuthService>.Instance);

        // Act
        var profile = await authService.GetInstructorPublicProfileAsync(instructor.Id.ToString());

        // Assert
        profile.Should().NotBeNull();
        profile.FullName.Should().Be("Prof. Jane Smith");
        // Private login email must be strictly null
        profile.Email.Should().BeNull();

        // Nested authored courses must not leak private instructor email
        profile.AuthoredCourses.Should().NotBeEmpty();
        profile.AuthoredCourses.First().InstructorEmail.Should().BeEmpty();
    }

    [Fact]
    public async Task CourseService_PublicCatalogAndDetail_DoNotExposeInstructorEmail()
    {
        using var context = CreateInMemoryDbContext();
        var category = new Category { Id = Guid.NewGuid(), Name = "Dev", Slug = "dev" };
        var instructor = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Public Instructor",
            Email = "secret.instructor@unarai.com",
            PasswordHash = "hash",
            Role = UserRole.Instructor
        };
        var course = new Course
        {
            Id = Guid.NewGuid(),
            Title = "Secure API Course",
            Description = "Desc",
            InstructorId = instructor.Id,
            CategoryId = category.Id,
            IsPublished = true,
            Price = 100m
        };
        context.Categories.Add(category);
        context.Users.Add(instructor);
        context.Courses.Add(course);
        await context.SaveChangesAsync();

        var courseService = new CourseService(context);
        var catalog = await courseService.GetCoursesAsync(new Elearning.Application.DTOs.CourseFilterParams());
        var detail = await courseService.GetCourseByIdAsync(course.Id, null);

        catalog.Items.Should().ContainSingle();
        catalog.Items.First().InstructorEmail.Should().BeEmpty();
        detail.Should().NotBeNull();
        detail!.InstructorEmail.Should().BeEmpty();
    }

    [Fact]
    public async Task SeedData_InProductionWithoutConfig_DoesNotSeedDefaultAdminOrDemoAccounts()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var envMock = new Mock<IHostEnvironment>();
        envMock.Setup(e => e.EnvironmentName).Returns(Environments.Production);

        var config = new ConfigurationBuilder().Build(); // Empty configuration

        // Act
        await SeedData.InitializeAsync(context, config, envMock.Object);

        // Assert
        // In Production without Admin credentials, no default hardcoded admin should exist
        var users = await context.Users.ToListAsync();
        users.Should().BeEmpty();

        // Categories, PromoCodes, and SiteSettings should still initialize
        var categories = await context.Categories.ToListAsync();
        categories.Should().HaveCount(5);

        // Demo courses must not be seeded in Production
        var courses = await context.Courses.ToListAsync();
        courses.Should().BeEmpty();
    }

    [Fact]
    public async Task SeedData_InProductionWithConfig_SeedsOnlyConfiguredAdmin()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var envMock = new Mock<IHostEnvironment>();
        envMock.Setup(e => e.EnvironmentName).Returns(Environments.Production);

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                { "Admin:Email", "production-secops@unarai.com" },
                { "Admin:Password", "SuperSecureVaultPassword2026!" }
            })
            .Build();

        // Act
        await SeedData.InitializeAsync(context, config, envMock.Object);

        // Assert
        var users = await context.Users.ToListAsync();
        users.Should().HaveCount(1);
        users.First().Email.Should().Be("production-secops@unarai.com");
        users.First().Role.Should().Be(UserRole.Admin);
        BCrypt.Net.BCrypt.Verify("SuperSecureVaultPassword2026!", users.First().PasswordHash).Should().BeTrue();

        // Demo instructors and courses must NOT be seeded in Production
        users.Should().NotContain(u => u.Email == "lina@unarai.com");
        var courses = await context.Courses.ToListAsync();
        courses.Should().BeEmpty();
    }

    [Fact]
    public async Task SeedData_InDevelopment_SeedsDefaultAdminAndDemoAccounts()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var envMock = new Mock<IHostEnvironment>();
        envMock.Setup(e => e.EnvironmentName).Returns(Environments.Development);

        var config = new ConfigurationBuilder().Build(); // No explicit admin credentials

        // Act
        await SeedData.InitializeAsync(context, config, envMock.Object);

        // Assert
        var users = await context.Users.ToListAsync();
        // Development must have main admin (datiglonti@gmail.com) and demo instructors/students; legacy admin@unarai.com must be removed
        users.Should().Contain(u => u.Email == "datiglonti@gmail.com" && u.Role == UserRole.Admin);
        users.Should().NotContain(u => u.Email == "admin@unarai.com");
        users.Should().Contain(u => u.Email == "lina@unarai.com" && u.Role == UserRole.Instructor);
        users.Should().Contain(u => u.Email == "marcus@unarai.com" && u.Role == UserRole.Instructor);
        users.Should().Contain(u => u.Email == "sophia@unarai.com" && u.Role == UserRole.Instructor);
        users.Should().Contain(u => u.Email == "student@unarai.com" && u.Role == UserRole.Student);

        var courses = await context.Courses.ToListAsync();
        courses.Should().NotBeEmpty();
    }
}

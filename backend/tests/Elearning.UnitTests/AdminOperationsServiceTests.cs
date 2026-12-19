using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Elearning.UnitTests;

public class AdminOperationsServiceTests
{
    private static ElearningDbContext CreateDb()
    {
        var opts = new DbContextOptionsBuilder<ElearningDbContext>()
            .UseInMemoryDatabase($"AdminOps_{Guid.NewGuid()}")
            .Options;
        return new ElearningDbContext(opts);
    }

    private static AdminOperationsService CreateService(ElearningDbContext db)
    {
        var settings = new SettingsService(db);
        var watchTime = new WatchTimeService(db);
        return new AdminOperationsService(db, watchTime, settings);
    }

    [Fact]
    public async Task GrantSubscription_ProAI_And_Revoke_UpdatesUserAndWritesAuditLog()
    {
        using var db = CreateDb();
        var adminId = Guid.NewGuid();
        var student = new User { FullName = "Nika", Email = "nika@test.ge", PasswordHash = "x", Role = UserRole.Student };
        db.Users.Add(student);
        await db.SaveChangesAsync();

        var svc = CreateService(db);
        await svc.GrantSubscriptionAsync(student.Id, new AdminGrantSubscriptionDto { Plan = "ProAI", DurationDays = 30, Note = "Bank transfer" }, adminId, "admin@unarai.com");

        var updated = await db.Users.FindAsync(student.Id);
        Assert.NotNull(updated);
        Assert.True(updated!.IsSubscribed);
        Assert.True(updated.HasAiSubscription);
        Assert.Equal("ProAI", updated.SubscriptionPlan);
        Assert.True(updated.SubscriptionExpiresAt > DateTime.UtcNow.AddDays(28));

        var logs = await svc.GetAuditLogsAsync();
        Assert.Single(logs);
        Assert.Equal("SUBSCRIPTION_GRANTED", logs[0].Action);

        await svc.GrantSubscriptionAsync(student.Id, new AdminGrantSubscriptionDto { Plan = "Revoke" }, adminId, "admin@unarai.com");
        var revoked = await db.Users.FindAsync(student.Id);
        Assert.False(revoked!.IsSubscribed);
        Assert.False(revoked.HasAiSubscription);
    }

    [Fact]
    public async Task ManualEnroll_And_Unenroll_WorksAndPreventsDuplicates()
    {
        using var db = CreateDb();
        var adminId = Guid.NewGuid();
        var instructor = new User { FullName = "Inst", Email = "inst@test.ge", PasswordHash = "x", Role = UserRole.Instructor };
        var student = new User { FullName = "Student", Email = "st@test.ge", PasswordHash = "x", Role = UserRole.Student };
        var cat = new Category { Name = "Dev", Slug = "dev" };
        db.Users.AddRange(instructor, student);
        db.Categories.Add(cat);
        var course = new Course { Title = "React 101", Slug = "react-101", InstructorId = instructor.Id, CategoryId = cat.Id, IsPublished = true, ApprovalStatus = "Approved" };
        db.Courses.Add(course);
        await db.SaveChangesAsync();

        var svc = CreateService(db);
        await svc.ManualEnrollAsync(student.Id, new AdminManualEnrollDto { CourseId = course.Id, Note = "VIP" }, adminId, "admin@unarai.com");

        var enrollments = await svc.GetUserEnrollmentsAsync(student.Id);
        Assert.Single(enrollments);
        Assert.Equal("React 101", enrollments[0].CourseTitle);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.ManualEnrollAsync(student.Id, new AdminManualEnrollDto { CourseId = course.Id }, adminId, "admin@unarai.com"));

        await svc.ManualUnenrollAsync(student.Id, course.Id, adminId, "admin@unarai.com");
        var after = await svc.GetUserEnrollmentsAsync(student.Id);
        Assert.Empty(after);
    }

    [Fact]
    public async Task VerifyUserEmail_SetsVerifiedAndLogsAudit()
    {
        using var db = CreateDb();
        var student = new User { FullName = "S", Email = "unverified@test.ge", PasswordHash = "x", IsEmailVerified = false };
        db.Users.Add(student);
        await db.SaveChangesAsync();

        var svc = CreateService(db);
        await svc.VerifyUserEmailAsync(student.Id, Guid.NewGuid(), "admin@unarai.com");

        var updated = await db.Users.FindAsync(student.Id);
        Assert.True(updated!.IsEmailVerified);
        var logs = await svc.GetAuditLogsAsync(action: "EMAIL_VERIFIED_MANUALLY");
        Assert.Single(logs);
    }

    [Fact]
    public async Task MarkPayoutPaid_PersistsSettlementAndReflectsInMonthlySummary()
    {
        using var db = CreateDb();
        var instructor = new User { FullName = "Lector", Email = "lector@test.ge", PasswordHash = "x", Role = UserRole.Instructor };
        db.Users.Add(instructor);
        await db.SaveChangesAsync();

        var svc = CreateService(db);
        var row = await svc.MarkPayoutPaidAsync(new MarkInstructorPayoutPaidDto
        {
            InstructorId = instructor.Id,
            PeriodMonth = "2026-12",
            AmountGel = 420.50m,
            BankIban = "GE29NB0000000101904917",
            TransferReference = "BOG-998877",
        }, Guid.NewGuid(), "admin@unarai.com");

        Assert.Equal("Paid", row.Status);
        Assert.Equal(420.50m, row.RecordedAmountGel);

        var summary = await svc.GetMonthlyPayoutsAsync("2026-12");
        Assert.Equal(420.50m, summary.TotalPaidGel);
        Assert.Single(summary.Rows);
        Assert.Equal("BOG-998877", summary.Rows[0].TransferReference);
    }

    [Fact]
    public async Task GetAiUsageAndSystemHealth_ReturnAccurateAggregates()
    {
        using var db = CreateDb();
        var user = new User { FullName = "AI Student", Email = "ai@test.ge", PasswordHash = "x" };
        db.Users.Add(user);
        db.AiUsageLogs.AddRange(
            new AiUsageLog { UserId = user.Id, ActionType = "Chat", PromptTokens = 200, CompletionTokens = 100 },
            new AiUsageLog { UserId = user.Id, ActionType = "Summarize", PromptTokens = 300, CompletionTokens = 150 }
        );
        await db.SaveChangesAsync();

        var svc = CreateService(db);
        var ai = await svc.GetAiUsageOverviewAsync(30);
        Assert.Equal(2, ai.RequestsPeriod);
        Assert.Equal(500, ai.PromptTokensPeriod);
        Assert.Single(ai.TopUsers);

        var health = await svc.GetSystemHealthAsync();
        Assert.True(health.DatabaseConnected);
        Assert.Equal(1, health.UsersCount);
    }

    [Fact]
    public async Task FeatureFlag_RegistrationsDisabled_BlocksNewSignups()
    {
        using var db = CreateDb();
        var settings = new SettingsService(db);
        await settings.UpdateSettingsAsync(new UpdateSiteSettingsDto { RegistrationsEnabled = false });

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = "SuperSecretTestKeyForUnitTestsOnly1234567890!",
                ["Jwt:Issuer"] = "UnarAi",
                ["Jwt:Audience"] = "UnarAi",
                ["Auth:RequireEmailVerification"] = "false",
            })
            .Build();

        var auth = new AuthService(db, new TokenService(config), config);
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            auth.RegisterAsync(new RegisterDto
            {
                FullName = "New User",
                Email = "new@example.com",
                Password = "Password123!",
                Role = UserRole.Student,
            }));

        Assert.Contains("დროებით შეჩერებულია", ex.Message);
    }
}

using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Elearning.UnitTests;

public class GamesServiceTests
{
    private static ElearningDbContext CreateDb()
    {
        var opts = new DbContextOptionsBuilder<ElearningDbContext>()
            .UseInMemoryDatabase($"games-tests-{Guid.NewGuid():N}")
            .Options;
        return new ElearningDbContext(opts);
    }

    [Fact]
    public async Task FreeUser_IsLimitedToThreeAttemptsPerDay()
    {
        using var db = CreateDb();
        var user = new User { Id = Guid.NewGuid(), FullName = "Test Student", Email = "t@unarai.com", IsSubscribed = false };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var service = new GamesService(db);

        for (var i = 0; i < 3; i++)
        {
            var (invalid, res) = await service.StartGameAttemptAsync("blitz", user.Id);
            Assert.False(invalid);
            Assert.NotNull(res);
            Assert.False(res!.LimitReached);
        }

        var (_, fourth) = await service.StartGameAttemptAsync("blitz", user.Id);
        Assert.NotNull(fourth);
        Assert.True(fourth!.LimitReached);
        Assert.Equal(3, fourth.AttemptsUsedToday);
    }

    [Fact]
    public async Task ProUser_HasUnlimitedAttempts_AndLeaderboardKeepsBestScorePerUser()
    {
        using var db = CreateDb();
        var pro = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Nino Beridze",
            Email = "nino@unarai.com",
            IsSubscribed = true,
            SubscriptionExpiresAt = DateTime.UtcNow.AddDays(30),
        };
        var other = new User { Id = Guid.NewGuid(), FullName = "Giorgi K.", Email = "g@unarai.com" };
        db.Users.AddRange(pro, other);
        await db.SaveChangesAsync();

        var service = new GamesService(db);

        for (var i = 0; i < 4; i++)
        {
            var (_, res) = await service.StartGameAttemptAsync("blitz", pro.Id);
            Assert.False(res!.LimitReached);
        }

        var first = await service.SubmitGameScoreAsync("blitz", pro.Id, new SubmitGameScoreRequestDto { Score = 120, BestStreak = 4 });
        Assert.True(first!.IsNewAllTimeBest);

        var second = await service.SubmitGameScoreAsync("blitz", pro.Id, new SubmitGameScoreRequestDto { Score = 90, BestStreak = 2 });
        Assert.False(second!.IsNewAllTimeBest);

        await service.SubmitGameScoreAsync("blitz", other.Id, new SubmitGameScoreRequestDto { Score = 150, BestStreak = 5 });

        var board = await service.GetLeaderboardAsync("blitz", "week", 10, pro.Id);
        Assert.NotNull(board);
        Assert.Equal(2, board!.TotalPlayers);
        Assert.Equal(150, board.Entries[0].Score);
        Assert.Equal(120, board.Entries[1].Score);
        Assert.True(board.Entries[1].IsMine);
    }
}

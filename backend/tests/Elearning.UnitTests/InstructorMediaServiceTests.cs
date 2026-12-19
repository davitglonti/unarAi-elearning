using System.Text.Json;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Elearning.UnitTests;

public class InstructorMediaServiceTests
{
    private sealed class FakeBunnyService : IBunnyStreamService
    {
        public int TusInitCalls { get; private set; }
        public BunnyConfigDto GetConfig() => new();
        public void UpdateConfig(BunnyConfigDto config) { }
        public Task<(bool Success, string Message, int TotalVideos)> TestConnectionAsync() =>
            Task.FromResult((true, "ok", 0));
        public Task<BunnyUploadResult> UploadVideoAsync(Stream fileStream, string fileName, string? videoTitle = null) =>
            Task.FromResult(new BunnyUploadResult { Success = true, VideoId = "vid-1", EmbedUrl = "https://iframe.mediadelivery.net/embed/1/vid-1" });
        public Task<BunnyTusUploadSessionDto> CreateTusUploadSessionAsync(string videoTitle, int ttlSeconds = 7200)
        {
            TusInitCalls++;
            return Task.FromResult(new BunnyTusUploadSessionDto
            {
                IsBunnyConfigured = true,
                LibraryId = "123",
                VideoId = $"vid-{TusInitCalls}",
                ExpirationTime = DateTimeOffset.UtcNow.AddHours(2).ToUnixTimeSeconds(),
                AuthorizationSignature = "deadbeef",
                EmbedUrl = $"https://iframe.mediadelivery.net/embed/123/vid-{TusInitCalls}",
                HlsUrl = $"https://cdn.example/vid-{TusInitCalls}/playlist.m3u8",
                DirectPlayUrl = $"https://iframe.mediadelivery.net/embed/123/vid-{TusInitCalls}",
            });
        }
        public SignedVideoPlaybackDto GenerateSignedPlayback(string videoId, int ttlSeconds = 7200) => new();
    }

    private static ElearningDbContext CreateDb()
    {
        var opts = new DbContextOptionsBuilder<ElearningDbContext>()
            .UseInMemoryDatabase($"MediaAssets_{Guid.NewGuid()}")
            .Options;
        return new ElearningDbContext(opts);
    }

    [Fact]
    public async Task InitTus_Complete_And_DuplicateHash_ReusesAssetWithZeroExtraUploadsOrTokens()
    {
        using var db = CreateDb();
        var inst = new User { FullName = "Inst", Email = "i@unarai.com", PasswordHash = "x", Role = UserRole.Instructor };
        db.Users.Add(inst);
        await db.SaveChangesAsync();

        var bunny = new FakeBunnyService();
        var queue = new InstructorMediaAnalysisQueue();
        var svc = new InstructorMediaService(db, bunny, queue);

        var hash = "v1:10485760:abc123:def456";
        var init = await svc.InitTusUploadAsync(inst.Id, new InitTusUploadRequestDto
        {
            FileHash = hash,
            OriginalFileName = "01_react.mp4",
            FileSizeBytes = 10_485_760,
            DurationMinutes = 12,
            GenerateAiQuiz = false
        });

        Assert.False(init.Deduplicated);
        Assert.Equal(1, bunny.TusInitCalls);
        Assert.Equal("Uploading", init.Asset.AnalysisStatus);
        Assert.False(init.Asset.GenerateAiQuiz);

        var completed = await svc.CompleteUploadAsync(inst.Id, init.Asset.Id, new CompleteMediaUploadRequestDto
        {
            DurationMinutes = 12
        });
        Assert.Equal("Queued", completed.AnalysisStatus);

        // Simulate worker saving Ready analysis
        var entity = await db.InstructorMediaAssets.FindAsync(init.Asset.Id);
        entity!.AnalysisStatus = "Ready";
        entity.SuggestedTitle = "React კომპონენტები";
        entity.SuggestedDescription = "შესავალი კომპონენტებში";
        entity.AiAnalysisJson = JsonSerializer.Serialize(new LessonAiAnalysisDto
        {
            SuggestedTitle = "React კომპონენტები",
            SuggestedDescription = "შესავალი კომპონენტებში",
            TranscriptText = "გამარჯობა",
        });
        await db.SaveChangesAsync();

        // Second upload with same fingerprint -> deduplicated! No new Bunny session!
        var check = await svc.CheckHashAsync(inst.Id, new CheckMediaHashRequestDto { FileHash = hash });
        Assert.True(check.Found);
        Assert.Equal("Ready", check.Asset!.AnalysisStatus);
        Assert.Equal("React კომპონენტები", check.Asset.SuggestedTitle);

        var initAgain = await svc.InitTusUploadAsync(inst.Id, new InitTusUploadRequestDto
        {
            FileHash = hash,
            OriginalFileName = "01_react_copy.mp4",
            FileSizeBytes = 10_485_760,
            GenerateAiQuiz = false
        });
        Assert.True(initAgain.Deduplicated);
        Assert.Equal(1, bunny.TusInitCalls);
    }

    [Fact]
    public async Task GetMyAssets_ReturnsOnlyCompletedInstructorMediaLibrary()
    {
        using var db = CreateDb();
        var instA = new User { FullName = "A", Email = "a@t.ge", PasswordHash = "x", Role = UserRole.Instructor };
        var instB = new User { FullName = "B", Email = "b@t.ge", PasswordHash = "x", Role = UserRole.Instructor };
        db.Users.AddRange(instA, instB);
        db.InstructorMediaAssets.AddRange(
            new InstructorMediaAsset { InstructorId = instA.Id, FileHash = "h1", OriginalFileName = "a.mp4", VideoUrl = "https://v/1", AnalysisStatus = "Ready" },
            new InstructorMediaAsset { InstructorId = instA.Id, FileHash = "h2", OriginalFileName = "u.mp4", VideoUrl = "https://v/2", AnalysisStatus = "Uploading" },
            new InstructorMediaAsset { InstructorId = instB.Id, FileHash = "h3", OriginalFileName = "b.mp4", VideoUrl = "https://v/3", AnalysisStatus = "Ready" }
        );
        await db.SaveChangesAsync();

        var svc = new InstructorMediaService(db, new FakeBunnyService(), new InstructorMediaAnalysisQueue());
        var list = await svc.GetMyAssetsAsync(instA.Id);
        Assert.Single(list);
        Assert.Equal("a.mp4", list[0].OriginalFileName);
    }
}

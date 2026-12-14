using Elearning.Infrastructure.Services;
using Xunit;

namespace Elearning.UnitTests;

public class AiMediaPipelineTests
{
    [Fact]
    public void ShiftTranscriptTimestamps_ShiftsByChunkOffsetCorrectly()
    {
        var chunk = "[00:10] დასაწყისი\n[02:45] მთავარი მაგალითი";
        var shifted = AiAssistantService.ShiftTranscriptTimestamps(chunk, 900); // +15 min

        Assert.Contains("[15:10] დასაწყისი", shifted);
        Assert.Contains("[17:45] მთავარი მაგალითი", shifted);
    }

    [Fact]
    public void ExtractTranscriptWindow_ReturnsOnlyTargetRadiusLines()
    {
        var transcript = """
        [00:10] შესავალი
        [05:00] მეორე თემა
        [23:30] კოდის დაწერა იწყება
        [24:15] ზუსტად აქ იხსნება async/await
        [25:10] შეცდომების დაჭერა try/catch-ით
        [45:00] შეჯამება
        """;

        var window = AiAssistantService.ExtractTranscriptWindow(transcript, targetSeconds: 24 * 60 + 15, durationMinutes: 60);

        Assert.Contains("[23:30]", window);
        Assert.Contains("[24:15]", window);
        Assert.DoesNotContain("[25:10]", window);
        Assert.DoesNotContain("[00:10]", window);
        Assert.DoesNotContain("[45:00]", window);
    }

    [Fact]
    public void CalculateAdaptiveFrameBudget_ScalesWithVideoLength()
    {
        Assert.Equal(8, AiAssistantService.CalculateAdaptiveFrameBudget(180));   // 3 min
        Assert.Equal(12, AiAssistantService.CalculateAdaptiveFrameBudget(1800)); // 30 min
        Assert.Equal(16, AiAssistantService.CalculateAdaptiveFrameBudget(3600)); // 60 min
    }

    [Fact]
    public void SelectSmartKeyframeTimestamps_DownsamplesDenseScenesEvenly()
    {
        var scenes = Enumerable.Range(1, 40).Select(i => i * 80).ToList(); // 40 scenes across ~53 min
        var picked = AiAssistantService.SelectSmartKeyframeTimestamps(scenes, durationSeconds: 3600, targetCount: 16);

        Assert.Equal(16, picked.Count);
        Assert.Equal(80, picked.First());
        Assert.InRange(picked.Last(), 3100, 3200);
    }

    [Fact]
    public void SelectSmartKeyframeTimestamps_FillsStaticVideosWithIntervalFallback()
    {
        var scenes = new List<int> { 120 }; // Only 1 scene change in a 30-min talking-head video
        var picked = AiAssistantService.SelectSmartKeyframeTimestamps(scenes, durationSeconds: 1800, targetCount: 12);

        Assert.Equal(12, picked.Count);
        Assert.Contains(120, picked);
        Assert.True(picked.SequenceEqual(picked.OrderBy(x => x)));
    }

    [Fact]
    public void IsRealVideoSourceType_RecognizesBothAudioChunksAndLegacyVideoFile()
    {
        Assert.True(AiAssistantService.IsRealVideoSourceType("GeminiAudioChunks"));
        Assert.True(AiAssistantService.IsRealVideoSourceType("GeminiVideoFile"));
        Assert.False(AiAssistantService.IsRealVideoSourceType("LessonContext"));
        Assert.False(AiAssistantService.IsRealVideoSourceType("ManualTranscript"));
        Assert.False(AiAssistantService.IsRealVideoSourceType(null));
    }

    [Fact]
    public void LooksLikeRealTranscript_DistinguishesShortDescriptionsFromTimestampedTranscripts()
    {
        Assert.False(AiAssistantService.LooksLikeRealTranscript("ლექციაში განვიხილავთ ოპერატორებს"));
        Assert.False(AiAssistantService.LooksLikeRealTranscript("   "));
        Assert.True(AiAssistantService.LooksLikeRealTranscript("[00:12] განვიხილოთ Comparison ოპერატორები == და ==="));
        Assert.True(AiAssistantService.LooksLikeRealTranscript(new string('ა', 450)));
    }

    [Fact]
    public void ResolveLocalVideoPath_BlocksTraversalNonMediaAndTranscripts()
    {
        var tempRoot = Path.Combine(Path.GetTempPath(), $"ai_path_test_{Guid.NewGuid():N}");
        var protectedDir = Path.Combine(tempRoot, "protected_uploads");
        var transcriptsDir = Path.Combine(protectedDir, "transcripts");
        var wwwUploadsDir = Path.Combine(tempRoot, "wwwroot", "uploads", "public");
        Directory.CreateDirectory(transcriptsDir);
        Directory.CreateDirectory(wwwUploadsDir);

        File.WriteAllText(Path.Combine(tempRoot, "appsettings.json"), "{}");
        File.WriteAllText(Path.Combine(transcriptsDir, "secret.txt"), "transcript");
        File.WriteAllText(Path.Combine(protectedDir, "note.txt"), "text");
        File.WriteAllBytes(Path.Combine(protectedDir, "secret_paid.mp4"), new byte[] { 1, 2, 3 });
        File.WriteAllBytes(Path.Combine(wwwUploadsDir, "intro.mp4"), new byte[] { 1, 2, 3 });

        try
        {
            Assert.Null(AiAssistantService.ResolveLocalVideoPath("../appsettings.json", tempRoot));
            Assert.Null(AiAssistantService.ResolveLocalVideoPath("..\\..\\appsettings.json", tempRoot));
            Assert.Null(AiAssistantService.ResolveLocalVideoPath("/protected_uploads/../appsettings.json", tempRoot));
            Assert.Null(AiAssistantService.ResolveLocalVideoPath("/protected_uploads/transcripts/secret.txt", tempRoot));
            Assert.Null(AiAssistantService.ResolveLocalVideoPath("/api/media/secure/note.txt", tempRoot));
            Assert.Null(AiAssistantService.ResolveLocalVideoPath("appsettings.json", tempRoot));
            Assert.Null(AiAssistantService.ResolveLocalVideoPath("/api/media/secure/secret_paid.mp4\" -f null", tempRoot));
            Assert.Null(AiAssistantService.ResolveLocalVideoPath("http://127.0.0.1/secret_paid.mp4", tempRoot));

            var resolvedProtected = AiAssistantService.ResolveLocalVideoPath("/api/media/secure/secret_paid.mp4", tempRoot);
            Assert.NotNull(resolvedProtected);
            Assert.StartsWith(Path.GetFullPath(protectedDir), resolvedProtected!, StringComparison.OrdinalIgnoreCase);

            var resolvedPublic = AiAssistantService.ResolveLocalVideoPath("/uploads/public/intro.mp4", tempRoot);
            Assert.NotNull(resolvedPublic);
            Assert.StartsWith(Path.GetFullPath(wwwUploadsDir), resolvedPublic!, StringComparison.OrdinalIgnoreCase);
        }
        finally
        {
            try { Directory.Delete(tempRoot, recursive: true); } catch { }
        }
    }

    [Fact]
    public void IsAllowedRemoteMediaUri_BlocksSsrfAndAllowsBunnyCdnHosts()
    {
        // SSRF / internal / non-HTTPS / quote-injection attempts
        Assert.False(AiAssistantService.IsAllowedRemoteMediaUri(new Uri("http://169.254.169.254/latest/meta-data?.mp4")));
        Assert.False(AiAssistantService.IsAllowedRemoteMediaUri(new Uri("https://127.0.0.1/video.mp4")));
        Assert.False(AiAssistantService.IsAllowedRemoteMediaUri(new Uri("http://backend:5000/video.mp4")));
        Assert.False(AiAssistantService.IsAllowedRemoteMediaUri(new Uri("https://localhost/video.mp4")));
        Assert.False(AiAssistantService.IsAllowedRemoteMediaUri(new Uri("https://evil.com/video.mp4")));
        Assert.False(AiAssistantService.IsAllowedRemoteMediaUri(new Uri("https://evil.com/iframe.mediadelivery.net/embed/11111111-1111-1111-1111-111111111111.mp4")));
        Assert.False(AiAssistantService.IsAllowedRemoteMediaUri(new Uri("https://vz-f0959c15-d92.b-cdn.net/path?x=.mp4")));
        Assert.False(AiAssistantService.IsAllowedRemoteMediaUri(new Uri("http://vz-f0959c15-d92.b-cdn.net/abc/play_720p.mp4")));

        // Valid HTTPS Bunny / configured CDN URLs
        Assert.True(AiAssistantService.IsAllowedRemoteMediaUri(
            new Uri("https://vz-f0959c15-d92.b-cdn.net/abc/play_720p.mp4?token=xyz")));
        Assert.True(AiAssistantService.IsAllowedRemoteMediaUri(
            new Uri("https://custom.cdn.unarai.com/courses/lesson1.webm"),
            configuredBunnyCdnHost: "https://custom.cdn.unarai.com"));
    }

    [Fact]
    public void IsPrivateOrReservedIp_IdentifiesInternalAddresses()
    {
        Assert.True(AiAssistantService.IsPrivateOrReservedIp(System.Net.IPAddress.Loopback));
        Assert.True(AiAssistantService.IsPrivateOrReservedIp(System.Net.IPAddress.IPv6Loopback));
        Assert.True(AiAssistantService.IsPrivateOrReservedIp(System.Net.IPAddress.Parse("169.254.169.254")));
        Assert.True(AiAssistantService.IsPrivateOrReservedIp(System.Net.IPAddress.Parse("10.0.0.5")));
        Assert.True(AiAssistantService.IsPrivateOrReservedIp(System.Net.IPAddress.Parse("172.17.0.3")));
        Assert.True(AiAssistantService.IsPrivateOrReservedIp(System.Net.IPAddress.Parse("192.168.1.1")));
        Assert.True(AiAssistantService.IsPrivateOrReservedIp(System.Net.IPAddress.Parse("::ffff:127.0.0.1")));
        Assert.False(AiAssistantService.IsPrivateOrReservedIp(System.Net.IPAddress.Parse("1.1.1.1")));
    }
}

using Elearning.Infrastructure.Services;
using Xunit;

namespace Elearning.UnitTests;

public class StudyPartySecurityTests
{
    [Theory]
    [InlineData("https://iframe.mediadelivery.net/embed/12345/123e4567-e89b-12d3-a456-426614174000?autoplay=false", "123e4567-e89b-12d3-a456-426614174000")]
    [InlineData("https://vz-f0959c15-d92.b-cdn.net/123e4567-e89b-12d3-a456-426614174000/playlist.m3u8", "123e4567-e89b-12d3-a456-426614174000")]
    [InlineData("https://vz-f0959c15-d92.b-cdn.net/123e4567-e89b-12d3-a456-426614174000/play_720p.mp4", "123e4567-e89b-12d3-a456-426614174000")]
    public void TryExtractBunnyVideoId_ExtractsGuidFromEmbedAndCdnUrls(string url, string expectedGuid)
    {
        var actual = StudyPartyService.TryExtractBunnyVideoId(url);
        Assert.Equal(expectedGuid, actual);
    }

    [Theory]
    [InlineData("https://www.youtube.com/watch?v=dQw4w9WgXcQ")]
    [InlineData("https://example.com/videos/sample.mp4")]
    [InlineData("/api/media/secure/abc.mp4")]
    [InlineData("")]
    public void TryExtractBunnyVideoId_ReturnsNullForNonBunnyUrls(string url)
    {
        Assert.Null(StudyPartyService.TryExtractBunnyVideoId(url));
    }
}

using System.Net;
using System.Net.Http;
using System.Text;
using System.Xml.Linq;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Elearning.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Elearning.UnitTests;

public class SeoControllerTests
{
    private static ElearningDbContext CreateDb(string dbName)
    {
        var options = new DbContextOptionsBuilder<ElearningDbContext>()
            .UseInMemoryDatabase(dbName)
            .Options;
        return new ElearningDbContext(options);
    }

    [Fact]
    public async Task GenerateSitemapXmlAsync_IncludesStaticPagesApprovedCoursesInstructorsAndBlogs_ExcludesDrafts()
    {
        await using var db = CreateDb($"seo_sitemap_{Guid.NewGuid():N}");

        var category = new Category { Id = Guid.NewGuid(), Name = "Dev", Slug = "dev" };
        var instructor = new User
        {
            Id = Guid.NewGuid(),
            Email = "inst@unarai.com",
            FullName = "Davit Glonti",
            PasswordHash = "hash",
            Role = UserRole.Instructor
        };

        var approvedCourse = new Course
        {
            Id = Guid.NewGuid(),
            Title = "React Mastery 2026",
            Description = "Full React course",
            CategoryId = category.Id,
            InstructorId = instructor.Id,
            IsPublished = true,
            ApprovalStatus = "Approved",
            Price = 100
        };

        var draftCourse = new Course
        {
            Id = Guid.NewGuid(),
            Title = "Secret Draft Course",
            Description = "Not published",
            CategoryId = category.Id,
            InstructorId = instructor.Id,
            IsPublished = false,
            ApprovalStatus = "Pending",
            Price = 50
        };

        db.Categories.Add(category);
        db.Users.Add(instructor);
        db.Courses.AddRange(approvedCourse, draftCourse);
        db.SiteSettings.Add(new SiteSetting
        {
            Key = "BlogPostsJson",
            Value = "[{\"slug\":\"custom-cms-post\",\"isPublished\":true},{\"slug\":\"hidden-draft-post\",\"isPublished\":false}]"
        });
        await db.SaveChangesAsync();

        var service = new SitemapService(db);
        var xml = await service.GenerateSitemapXmlAsync("https://unarai.com");

        var doc = XDocument.Parse(xml);
        XNamespace ns = "http://www.sitemaps.org/schemas/sitemap/0.9";
        var locs = doc.Descendants(ns + "loc").Select(e => e.Value).ToList();

        Assert.Contains("https://unarai.com/", locs);
        Assert.Contains("https://unarai.com/courses", locs);
        Assert.Contains("https://unarai.com/courses/react-mastery-2026", locs);
        Assert.Contains("https://unarai.com/instructor/davit-glonti", locs);
        Assert.Contains("https://unarai.com/blog/custom-cms-post", locs);
        Assert.Contains("https://unarai.com/blog/class-zoom-edtech-30m-investment", locs);

        Assert.DoesNotContain(locs, l => l.Contains("secret-draft-course", StringComparison.OrdinalIgnoreCase));
        Assert.DoesNotContain(locs, l => l.Contains("hidden-draft-post", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task GenerateSitemapXmlAsync_UsesCustomSlugAndExcludesNoIndexCourses()
    {
        await using var db = CreateDb($"seo_custom_slug_{Guid.NewGuid():N}");

        var category = new Category { Id = Guid.NewGuid(), Name = "Dev", Slug = "dev" };
        var instructor = new User
        {
            Id = Guid.NewGuid(),
            Email = "inst2@unarai.com",
            FullName = "Davit Glonti",
            PasswordHash = "hash",
            Role = UserRole.Instructor
        };

        db.Categories.Add(category);
        db.Users.Add(instructor);
        db.Courses.AddRange(
            new Course
            {
                Id = Guid.NewGuid(),
                Title = "Original Title",
                Slug = "custom-seo-slug",
                Description = "Desc",
                CategoryId = category.Id,
                InstructorId = instructor.Id,
                IsPublished = true,
                ApprovalStatus = "Approved",
                SeoNoIndex = false,
                Price = 50
            },
            new Course
            {
                Id = Guid.NewGuid(),
                Title = "Hidden B2B Course",
                Slug = "hidden-b2b-course",
                Description = "Desc",
                CategoryId = category.Id,
                InstructorId = instructor.Id,
                IsPublished = true,
                ApprovalStatus = "Approved",
                SeoNoIndex = true,
                Price = 50
            });
        await db.SaveChangesAsync();

        var service = new SitemapService(db);
        var xml = await service.GenerateSitemapXmlAsync("https://unarai.com");
        var doc = XDocument.Parse(xml);
        XNamespace ns = "http://www.sitemaps.org/schemas/sitemap/0.9";
        var locs = doc.Descendants(ns + "loc").Select(e => e.Value).ToList();

        Assert.Contains("https://unarai.com/courses/custom-seo-slug", locs);
        Assert.DoesNotContain(locs, l => l.Contains("hidden-b2b-course", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void ResolveCanonicalBaseUrl_RejectsSpoofedForwardedHostAndUsesCanonicalDomain()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Email:FrontendUrl"] = "https://unarai.com"
            })
            .Build();

        Assert.Equal(
            "https://unarai.com",
            SeoMetaService.ResolveCanonicalBaseUrl("fake-site.com", "http", "fake-site.com", "http", config, isDevelopment: false));

        Assert.Equal(
            "https://www.unarai.com",
            SeoMetaService.ResolveCanonicalBaseUrl("www.unarai.com", "http", "localhost", "http", config, isDevelopment: false));
    }

    [Fact]
    public void InjectMetaTags_PreservesDollarSignsLiterallyWithoutRegexSubstitutionCorruption()
    {
        const string template = """
        <!doctype html>
        <html>
          <head>
            <title>Default</title>
            <meta name="description" content="Default desc" />
            <link rel="canonical" href="https://unarai.com/" />
          </head>
          <body>App</body>
        </html>
        """;

        var meta = new SeoMetaService.SeoPageMeta(
            Title: "Save $100 with jQuery $' & $1 | UnarAi",
            Description: "Build projects worth $500 using $& patterns and $' helpers.",
            CanonicalUrl: "https://unarai.com/courses/dollar-safe",
            OgType: "website",
            ImageUrl: "https://unarai.com/assets/og.png",
            Robots: "index, follow",
            JsonLdJson: "{\"@type\":\"Course\",\"name\":\"$100 Course $'\"}");

        var rendered = SeoMetaService.InjectMetaTags(template, meta);

        Assert.Contains("Save $100 with jQuery $&#39; &amp; $1 | UnarAi", rendered);
        Assert.Contains("Build projects worth $500 using $&amp; patterns and $&#39; helpers.", rendered);
        Assert.Contains("\"$100 Course $'\"", rendered);
        Assert.Equal(1, System.Text.RegularExpressions.Regex.Matches(rendered, "</head>", System.Text.RegularExpressions.RegexOptions.IgnoreCase).Count);
    }

    [Fact]
    public async Task SeoServices_ExcludeAdminUsersFromInstructorProfilesAndSitemap()
    {
        await using var db = CreateDb($"seo_admin_excl_{Guid.NewGuid():N}");

        var category = new Category { Id = Guid.NewGuid(), Name = "Dev", Slug = "dev" };
        var adminUser = new User
        {
            Id = Guid.NewGuid(),
            Email = "admin@unarai.com",
            FullName = "Admin User",
            PasswordHash = "hash",
            Role = UserRole.Admin
        };
        var instructorUser = new User
        {
            Id = Guid.NewGuid(),
            Email = "inst@unarai.com",
            FullName = "Real Instructor",
            PasswordHash = "hash",
            Role = UserRole.Instructor
        };

        db.Categories.Add(category);
        db.Users.AddRange(adminUser, instructorUser);
        db.Courses.AddRange(
            new Course
            {
                Id = Guid.NewGuid(),
                Title = "Admin Course",
                Slug = "admin-course",
                Description = "Desc",
                CategoryId = category.Id,
                InstructorId = adminUser.Id,
                IsPublished = true,
                ApprovalStatus = "Approved",
                Price = 50
            },
            new Course
            {
                Id = Guid.NewGuid(),
                Title = "Instructor Course",
                Slug = "instructor-course",
                Description = "Desc",
                CategoryId = category.Id,
                InstructorId = instructorUser.Id,
                IsPublished = true,
                ApprovalStatus = "Approved",
                Price = 50
            });
        await db.SaveChangesAsync();

        var sitemapService = new SitemapService(db);
        var xml = await sitemapService.GenerateSitemapXmlAsync("https://unarai.com");
        Assert.DoesNotContain("admin-user", xml, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("real-instructor", xml, StringComparison.OrdinalIgnoreCase);

        using var memoryCache = new MemoryCache(new MemoryCacheOptions());
        var config = new ConfigurationBuilder().Build();
        var stubHttp = new HttpClient(new StubHtmlHandler("<html><head><title>Default</title></head><body></body></html>"));
        var seoMetaService = new SeoMetaService(db, stubHttp, memoryCache, config);

        var adminShortId = adminUser.Id.ToString("N")[..6];
        var adminHtml = await seoMetaService.RenderPageHtmlAsync("https://unarai.com", $"/instructor/admin-user-{adminShortId}");
        Assert.Contains("<title>Default</title>", adminHtml);

        var instShortId = instructorUser.Id.ToString("N")[..6];
        var instHtml = await seoMetaService.RenderPageHtmlAsync("https://unarai.com", $"/instructor/real-instructor-{instShortId}");
        Assert.Contains("Real Instructor — ინსტრუქტორი | UnarAi", instHtml);
    }

    private sealed class StubHtmlHandler(string html) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(html, Encoding.UTF8, "text/html")
            });
    }
}

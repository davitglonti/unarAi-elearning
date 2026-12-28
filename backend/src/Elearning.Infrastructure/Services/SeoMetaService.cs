using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using Elearning.Application.Interfaces;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Injects per-route SEO meta tags, Open Graph tags, canonical links, and JSON-LD into the SPA index.html
/// for crawlers and social link previews on /courses/*, /blog/*, and /instructor/* routes.
/// </summary>
public class SeoMetaService : ISeoMetaService
{
    private const string IndexHtmlCacheKey = "unarai:seo:index-html-template";
    private const string CoursesCacheKey = "unarai:seo:courses-snapshot";
    private const string BlogPostsCacheKey = "unarai:seo:blog-snapshot";
    private const string InstructorsCacheKey = "unarai:seo:instructors-snapshot";
    private static readonly TimeSpan MetadataCacheDuration = TimeSpan.FromMinutes(2);
    private const string DefaultDescription =
        "ისწავლეთ პროგრამირება, დიზაინი და თანამედროვე ტექნოლოგიები UnarAi-ზე — HD ვიდეო გაკვეთილები, პერსონალური AI მენტორი, პრაქტიკული პროექტები და ვერიფიცირებული სერტიფიკატები.";

    private static readonly Regex TitleRegex = new(@"<title>.*?</title>", RegexOptions.IgnoreCase | RegexOptions.Singleline | RegexOptions.Compiled);
    private static readonly Regex HeadCloseRegex = new(@"</head>", RegexOptions.IgnoreCase | RegexOptions.Compiled);
    private static readonly Regex HtmlTagsRegex = new(@"<[^>]+>", RegexOptions.Compiled);
    private static readonly Regex MultiWhitespaceRegex = new(@"\s+", RegexOptions.Compiled);
    private static readonly Regex InvalidSlugCharsRegex = new(@"[^\p{L}\p{N}\-]+", RegexOptions.Compiled);
    private static readonly Regex MultiHyphenRegex = new(@"\-\-+", RegexOptions.Compiled);

    private readonly ElearningDbContext _context;
    private readonly HttpClient _httpClient;
    private readonly IMemoryCache _cache;
    private readonly IConfiguration _configuration;

    public SeoMetaService(
        ElearningDbContext context,
        HttpClient httpClient,
        IMemoryCache cache,
        IConfiguration configuration)
    {
        _context = context;
        _httpClient = httpClient;
        _cache = cache;
        _configuration = configuration;
    }

    public static string ResolveCanonicalBaseUrl(
        string? forwardedHost,
        string? forwardedProto,
        string? requestHost,
        string? requestScheme,
        IConfiguration? configuration,
        bool isDevelopment = false)
    {
        var configuredBase =
            configuration?["Seo:PublicBaseUrl"]
            ?? configuration?["Email:FrontendUrl"]
            ?? "https://unarai.com";

        if (!Uri.TryCreate(configuredBase.Trim().TrimEnd('/'), UriKind.Absolute, out var canonicalUri))
            canonicalUri = new Uri("https://unarai.com");

        var canonicalBase = $"{canonicalUri.Scheme}://{canonicalUri.Authority}".TrimEnd('/');

        var allowedHosts = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            canonicalUri.Authority,
            canonicalUri.Host
        };

        if (canonicalUri.Host.StartsWith("www.", StringComparison.OrdinalIgnoreCase))
            allowedHosts.Add(canonicalUri.Host[4..]);
        else
            allowedHosts.Add($"www.{canonicalUri.Host}");

        var corsSection = configuration?.GetSection("Cors:AllowedOrigins");
        if (corsSection != null)
        {
            foreach (var child in corsSection.GetChildren())
            {
                if (!string.IsNullOrWhiteSpace(child.Value) && Uri.TryCreate(child.Value, UriKind.Absolute, out var originUri))
                {
                    allowedHosts.Add(originUri.Authority);
                    allowedHosts.Add(originUri.Host);
                }
            }
        }

        var extraAllowedHosts = configuration?["Seo:AllowedHosts"];
        if (!string.IsNullOrWhiteSpace(extraAllowedHosts))
        {
            foreach (var h in extraAllowedHosts.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                allowedHosts.Add(h);
            }
        }

        var candidateHost = !string.IsNullOrWhiteSpace(forwardedHost)
            ? forwardedHost.Split(',')[0].Trim()
            : (requestHost ?? string.Empty).Trim();

        var isAllowedHost = !string.IsNullOrWhiteSpace(candidateHost) && (
            allowedHosts.Contains(candidateHost) ||
            (isDevelopment && (
                candidateHost.StartsWith("localhost", StringComparison.OrdinalIgnoreCase) ||
                candidateHost.StartsWith("127.0.0.1", StringComparison.OrdinalIgnoreCase))));

        if (!isAllowedHost)
            return canonicalBase;

        var candidateProto = (!string.IsNullOrWhiteSpace(forwardedProto)
            ? forwardedProto.Split(',')[0].Trim()
            : requestScheme ?? canonicalUri.Scheme).ToLowerInvariant();

        var safeProto = isDevelopment && candidateProto == "http" ? "http" : "https";
        return $"{safeProto}://{candidateHost}".TrimEnd('/');
    }

    public async Task<string?> RenderPageHtmlAsync(string baseUrl, string requestPath, CancellationToken cancellationToken = default)
    {
        var template = await GetIndexTemplateAsync(cancellationToken);
        if (string.IsNullOrWhiteSpace(template))
        {
            return null;
        }

        var normalizedBaseUrl = (baseUrl ?? string.Empty).TrimEnd('/');
        var normalizedPath = "/" + (requestPath ?? string.Empty).Trim().TrimStart('/');
        var segments = normalizedPath.Split('/', StringSplitOptions.RemoveEmptyEntries);

        SeoPageMeta? meta = null;
        if (segments.Length == 2)
        {
            var section = segments[0].ToLowerInvariant();
            var slugOrId = Uri.UnescapeDataString(segments[1]);

            meta = section switch
            {
                "courses" or "learn" => await ResolveCourseMetaAsync(normalizedBaseUrl, slugOrId, cancellationToken),
                "blog" => await ResolveBlogMetaAsync(normalizedBaseUrl, slugOrId, cancellationToken),
                "instructor" => await ResolveInstructorMetaAsync(normalizedBaseUrl, slugOrId, cancellationToken),
                _ => null
            };
        }

        if (meta == null)
        {
            return template;
        }

        return InjectMetaTags(template, meta);
    }

    private async Task<string?> GetIndexTemplateAsync(CancellationToken cancellationToken)
    {
        if (_cache.TryGetValue(IndexHtmlCacheKey, out string? cached) && !string.IsNullOrWhiteSpace(cached))
        {
            return cached;
        }

        var templateUrl = _configuration["Seo:FrontendIndexUrl"];
        if (string.IsNullOrWhiteSpace(templateUrl))
        {
            templateUrl = "http://frontend/index.html";
        }

        try
        {
            using var response = await _httpClient.GetAsync(templateUrl, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                return null;
            }

            var html = await response.Content.ReadAsStringAsync(cancellationToken);
            if (string.IsNullOrWhiteSpace(html) || !html.Contains("</head>", StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }

            _cache.Set(IndexHtmlCacheKey, html, TimeSpan.FromSeconds(60));
            return html;
        }
        catch
        {
            return null;
        }
    }

    private sealed record CourseSeoSnapshot(
        Guid Id,
        string Title,
        string? Slug,
        string Description,
        string? SeoTitle,
        string? SeoDescription,
        string? ThumbnailUrl,
        decimal Price,
        bool SeoNoIndex);

    private sealed record BlogSeoSnapshot(
        string Slug,
        string Title,
        string? RawExcerpt,
        string? RawImage);

    private sealed record InstructorSeoSnapshot(
        Guid Id,
        string FullName,
        string? Headline,
        string? Bio,
        string? AvatarUrl);

    private async Task<List<CourseSeoSnapshot>> GetPublishedCoursesSnapshotAsync(CancellationToken cancellationToken)
    {
        if (_cache.TryGetValue(CoursesCacheKey, out List<CourseSeoSnapshot>? cached) && cached != null)
        {
            return cached;
        }

        var courses = await _context.Courses
            .AsNoTracking()
            .Where(c => c.IsPublished && c.ApprovalStatus == "Approved" && !c.IsDeleted)
            .Select(c => new CourseSeoSnapshot(
                c.Id,
                c.Title,
                c.Slug,
                c.Description,
                c.SeoTitle,
                c.SeoDescription,
                c.ThumbnailUrl,
                c.Price,
                c.SeoNoIndex))
            .ToListAsync(cancellationToken);

        _cache.Set(CoursesCacheKey, courses, MetadataCacheDuration);
        return courses;
    }

    private async Task<SeoPageMeta?> ResolveCourseMetaAsync(string baseUrl, string slugOrId, CancellationToken cancellationToken)
    {
        var courses = await GetPublishedCoursesSnapshotAsync(cancellationToken);

        var matched = courses.FirstOrDefault(c =>
            (!string.IsNullOrWhiteSpace(c.Slug) && string.Equals(c.Slug, slugOrId, StringComparison.OrdinalIgnoreCase))
            || string.Equals(Slugify(c.Title, c.Id), slugOrId, StringComparison.OrdinalIgnoreCase)
            || string.Equals(c.Id.ToString(), slugOrId, StringComparison.OrdinalIgnoreCase));

        if (matched == null)
        {
            return null;
        }

        var canonicalSlug = !string.IsNullOrWhiteSpace(matched.Slug)
            ? matched.Slug
            : Slugify(matched.Title, matched.Id);
        var canonicalUrl = $"{baseUrl}/courses/{Uri.EscapeDataString(canonicalSlug)}";
        var title = !string.IsNullOrWhiteSpace(matched.SeoTitle)
            ? matched.SeoTitle.Trim()
            : $"{matched.Title} | UnarAi";
        var description = !string.IsNullOrWhiteSpace(matched.SeoDescription)
            ? matched.SeoDescription.Trim()
            : TruncatePlainText(matched.Description, 160, DefaultDescription);
        var imageUrl = ToAbsoluteUrl(baseUrl, matched.ThumbnailUrl, $"{baseUrl}/assets/unarai-og-banner.png");

        var courseSchema = new Dictionary<string, object?>
        {
            ["@context"] = "https://schema.org",
            ["@type"] = "Course",
            ["name"] = matched.Title,
            ["description"] = description,
            ["url"] = canonicalUrl,
            ["inLanguage"] = "ka",
            ["image"] = imageUrl,
            ["provider"] = new Dictionary<string, object?>
            {
                ["@type"] = "EducationalOrganization",
                ["name"] = "UnarAi",
                ["url"] = $"{baseUrl}/"
            },
            ["offers"] = new Dictionary<string, object?>
            {
                ["@type"] = "Offer",
                ["price"] = matched.Price,
                ["priceCurrency"] = "GEL",
                ["availability"] = "https://schema.org/InStock",
                ["url"] = canonicalUrl
            }
        };

        return new SeoPageMeta(
            Title: title,
            Description: description,
            CanonicalUrl: canonicalUrl,
            OgType: "website",
            ImageUrl: imageUrl,
            Robots: matched.SeoNoIndex ? "noindex, nofollow" : "index, follow, max-image-preview:large",
            JsonLdJson: JsonSerializer.Serialize(courseSchema));
    }

    private async Task<Dictionary<string, BlogSeoSnapshot>> GetBlogSnapshotAsync(CancellationToken cancellationToken)
    {
        if (_cache.TryGetValue(BlogPostsCacheKey, out Dictionary<string, BlogSeoSnapshot>? cached) && cached != null)
        {
            return cached;
        }

        var map = new Dictionary<string, BlogSeoSnapshot>(StringComparer.OrdinalIgnoreCase);
        var blogSetting = await _context.SiteSettings
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Key == "BlogPostsJson", cancellationToken);

        if (blogSetting != null && !string.IsNullOrWhiteSpace(blogSetting.Value))
        {
            try
            {
                using var doc = JsonDocument.Parse(blogSetting.Value);
                if (doc.RootElement.ValueKind == JsonValueKind.Array)
                {
                    foreach (var item in doc.RootElement.EnumerateArray())
                    {
                        var itemSlug = item.TryGetProperty("slug", out var slugEl) ? slugEl.GetString() : null;
                        if (string.IsNullOrWhiteSpace(itemSlug)) continue;

                        var isPublished = !item.TryGetProperty("isPublished", out var pubEl) || pubEl.GetBoolean();
                        if (!isPublished) continue;

                        var rawTitle = item.TryGetProperty("title", out var titleEl) ? titleEl.GetString() : "UnarAi ბლოგი";
                        var rawExcerpt = item.TryGetProperty("excerpt", out var excEl) ? excEl.GetString()
                            : item.TryGetProperty("summary", out var sumEl) ? sumEl.GetString()
                            : item.TryGetProperty("content", out var cntEl) ? cntEl.GetString()
                            : null;
                        var rawImage = item.TryGetProperty("coverImage", out var covEl) ? covEl.GetString()
                            : item.TryGetProperty("image", out var imgEl) ? imgEl.GetString()
                            : null;

                        var cleanSlug = itemSlug.Trim();
                        var cleanTitle = string.IsNullOrWhiteSpace(rawTitle) ? "UnarAi ბლოგი" : rawTitle.Trim();
                        map[cleanSlug] = new BlogSeoSnapshot(cleanSlug, cleanTitle, rawExcerpt, rawImage);
                    }
                }
            }
            catch
            {
                // Keep empty map on malformed JSON without crashing
            }
        }

        _cache.Set(BlogPostsCacheKey, map, MetadataCacheDuration);
        return map;
    }

    private async Task<SeoPageMeta?> ResolveBlogMetaAsync(string baseUrl, string slug, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(slug)) return null;
        var map = await GetBlogSnapshotAsync(cancellationToken);
        if (!map.TryGetValue(slug.Trim(), out var post))
        {
            return null;
        }

        var canonicalUrl = $"{baseUrl}/blog/{Uri.EscapeDataString(post.Slug)}";
        var description = TruncatePlainText(post.RawExcerpt, 160, DefaultDescription);
        var imageUrl = ToAbsoluteUrl(baseUrl, post.RawImage, $"{baseUrl}/assets/unarai-og-banner.png");

        var articleSchema = new Dictionary<string, object?>
        {
            ["@context"] = "https://schema.org",
            ["@type"] = "Article",
            ["headline"] = post.Title,
            ["description"] = description,
            ["url"] = canonicalUrl,
            ["inLanguage"] = "ka",
            ["image"] = imageUrl,
            ["publisher"] = new Dictionary<string, object?>
            {
                ["@type"] = "Organization",
                ["name"] = "UnarAi",
                ["url"] = $"{baseUrl}/"
            }
        };

        return new SeoPageMeta(
            Title: $"{post.Title} | UnarAi ბლოგი",
            Description: description,
            CanonicalUrl: canonicalUrl,
            OgType: "article",
            ImageUrl: imageUrl,
            Robots: "index, follow, max-image-preview:large",
            JsonLdJson: JsonSerializer.Serialize(articleSchema));
    }

    private async Task<List<InstructorSeoSnapshot>> GetInstructorsSnapshotAsync(CancellationToken cancellationToken)
    {
        if (_cache.TryGetValue(InstructorsCacheKey, out List<InstructorSeoSnapshot>? cached) && cached != null)
        {
            return cached;
        }

        var instructors = await _context.Users
            .AsNoTracking()
            .Where(u => !u.IsDeleted && u.Role == UserRole.Instructor)
            .Select(u => new InstructorSeoSnapshot(u.Id, u.FullName, u.Headline, u.Bio, u.AvatarUrl))
            .ToListAsync(cancellationToken);

        _cache.Set(InstructorsCacheKey, instructors, MetadataCacheDuration);
        return instructors;
    }

    private async Task<SeoPageMeta?> ResolveInstructorMetaAsync(string baseUrl, string slugOrId, CancellationToken cancellationToken)
    {
        var instructors = await GetInstructorsSnapshotAsync(cancellationToken);

        var matched = instructors.FirstOrDefault(u =>
            string.Equals(Slugify(u.FullName, u.Id), slugOrId, StringComparison.OrdinalIgnoreCase)
            || string.Equals(u.Id.ToString(), slugOrId, StringComparison.OrdinalIgnoreCase));

        if (matched == null)
        {
            return null;
        }

        var canonicalSlug = Slugify(matched.FullName, matched.Id);
        var canonicalUrl = $"{baseUrl}/instructor/{Uri.EscapeDataString(canonicalSlug)}";
        var description = TruncatePlainText(
            !string.IsNullOrWhiteSpace(matched.Headline) ? matched.Headline : matched.Bio,
            160,
            $"{matched.FullName} — პრაქტიკოსი მენტორი UnarAi აკადემიაში.");
        var imageUrl = ToAbsoluteUrl(baseUrl, matched.AvatarUrl, $"{baseUrl}/assets/unarai-og-banner.png");

        var personSchema = new Dictionary<string, object?>
        {
            ["@context"] = "https://schema.org",
            ["@type"] = "Person",
            ["name"] = matched.FullName,
            ["description"] = description,
            ["url"] = canonicalUrl,
            ["image"] = imageUrl,
            ["worksFor"] = new Dictionary<string, object?>
            {
                ["@type"] = "EducationalOrganization",
                ["name"] = "UnarAi",
                ["url"] = $"{baseUrl}/"
            }
        };

        return new SeoPageMeta(
            Title: $"{matched.FullName} — ინსტრუქტორი | UnarAi",
            Description: description,
            CanonicalUrl: canonicalUrl,
            OgType: "profile",
            ImageUrl: imageUrl,
            Robots: "index, follow, max-image-preview:large",
            JsonLdJson: JsonSerializer.Serialize(personSchema));
    }

    public static string InjectMetaTags(string htmlTemplate, SeoPageMeta meta)
    {
        var html = htmlTemplate;
        var safeTitle = WebUtility.HtmlEncode(meta.Title);
        var safeDesc = WebUtility.HtmlEncode(meta.Description);
        var safeCanonical = WebUtility.HtmlEncode(meta.CanonicalUrl);
        var safeOgType = WebUtility.HtmlEncode(meta.OgType);
        var safeImage = WebUtility.HtmlEncode(meta.ImageUrl);
        var safeRobots = WebUtility.HtmlEncode(meta.Robots);

        if (TitleRegex.IsMatch(html))
        {
            var titleReplacement = $"<title>{safeTitle}</title>";
            html = TitleRegex.Replace(html, _ => titleReplacement, 1);
        }

        html = ReplaceMetaTag(html, "name", "description", safeDesc);
        html = ReplaceMetaTag(html, "name", "robots", safeRobots);
        html = ReplaceMetaTag(html, "property", "og:type", safeOgType);
        html = ReplaceMetaTag(html, "property", "og:url", safeCanonical);
        html = ReplaceMetaTag(html, "property", "og:title", safeTitle);
        html = ReplaceMetaTag(html, "property", "og:description", safeDesc);
        html = ReplaceMetaTag(html, "property", "og:image", safeImage);
        html = ReplaceMetaTag(html, "property", "og:image:width", "1200");
        html = ReplaceMetaTag(html, "property", "og:image:height", "630");
        html = ReplaceMetaTag(html, "property", "og:image:alt", safeTitle);
        html = ReplaceMetaTag(html, "name", "twitter:card", "summary_large_image");
        html = ReplaceMetaTag(html, "name", "twitter:title", safeTitle);
        html = ReplaceMetaTag(html, "name", "twitter:description", safeDesc);
        html = ReplaceMetaTag(html, "name", "twitter:image", safeImage);
        html = ReplaceCanonicalLink(html, safeCanonical);

        if (!string.IsNullOrWhiteSpace(meta.JsonLdJson))
        {
            var safeJsonLd = meta.JsonLdJson.Replace("</script", "<\\/script", StringComparison.OrdinalIgnoreCase);
            var scriptTag = $"<script id=\"unarai-page-jsonld\" type=\"application/ld+json\">{safeJsonLd}</script>\n  </head>";
            html = HeadCloseRegex.Replace(html, _ => scriptTag, 1);
        }

        return html;
    }

    private static string ReplaceMetaTag(string html, string attrName, string attrValue, string encodedContent)
    {
        var pattern = $@"<meta\s+[^>]*{Regex.Escape(attrName)}=[""']{Regex.Escape(attrValue)}[""'][^>]*>";
        var replacement = $"<meta {attrName}=\"{attrValue}\" content=\"{encodedContent}\" />";
        if (Regex.IsMatch(html, pattern, RegexOptions.IgnoreCase))
        {
            return Regex.Replace(html, pattern, _ => replacement, RegexOptions.IgnoreCase);
        }

        return HeadCloseRegex.Replace(html, _ => $"  {replacement}\n  </head>", 1);
    }

    private static string ReplaceCanonicalLink(string html, string encodedHref)
    {
        const string pattern = @"<link\s+[^>]*rel=[""']canonical[""'][^>]*>";
        var replacement = $"<link rel=\"canonical\" href=\"{encodedHref}\" />";
        if (Regex.IsMatch(html, pattern, RegexOptions.IgnoreCase))
        {
            return Regex.Replace(html, pattern, _ => replacement, RegexOptions.IgnoreCase);
        }

        return HeadCloseRegex.Replace(html, _ => $"  {replacement}\n  </head>", 1);
    }

    private static string ToAbsoluteUrl(string baseUrl, string? pathOrUrl, string fallback)
    {
        if (string.IsNullOrWhiteSpace(pathOrUrl))
        {
            return fallback;
        }

        var trimmed = pathOrUrl.Trim();
        if (trimmed.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
            || trimmed.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
        {
            return trimmed;
        }

        var normalized = trimmed.StartsWith('/') ? trimmed : "/" + trimmed;
        return $"{baseUrl}{normalized}";
    }

    private static string TruncatePlainText(string? raw, int maxLength, string fallback)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return fallback;
        }

        var noTags = HtmlTagsRegex.Replace(raw, " ");
        var collapsed = MultiWhitespaceRegex.Replace(noTags, " ").Trim();
        if (string.IsNullOrWhiteSpace(collapsed))
        {
            return fallback;
        }

        return collapsed.Length <= maxLength
            ? collapsed
            : collapsed[..(maxLength - 1)].TrimEnd() + "…";
    }

    private static string Slugify(string? title, Guid id) =>
        TextAndJsonHelpers.Slugify(title, id, appendShortId: true);

    public sealed record SeoPageMeta(
        string Title,
        string Description,
        string CanonicalUrl,
        string OgType,
        string ImageUrl,
        string Robots,
        string? JsonLdJson);
}

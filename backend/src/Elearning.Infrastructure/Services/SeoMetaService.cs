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
    private const string IndexHtmlCacheKey = "totc:seo:index-html-template";
    private const string DefaultDescription =
        "ისწავლეთ პროგრამირება, დიზაინი და თანამედროვე ტექნოლოგიები UnarAi-ზე — HD ვიდეო გაკვეთილები, პერსონალური AI მენტორი, პრაქტიკული პროექტები და ვერიფიცირებული სერტიფიკატები.";

    private static readonly Regex TitleRegex = new(@"<title>.*?</title>", RegexOptions.IgnoreCase | RegexOptions.Singleline | RegexOptions.Compiled);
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
                "courses" => await ResolveCourseMetaAsync(normalizedBaseUrl, slugOrId, cancellationToken),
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

    private async Task<SeoPageMeta?> ResolveCourseMetaAsync(string baseUrl, string slugOrId, CancellationToken cancellationToken)
    {
        var courses = await _context.Courses
            .AsNoTracking()
            .Include(c => c.Instructor)
            .Include(c => c.Category)
            .Where(c => c.IsPublished && c.ApprovalStatus == "Approved" && !c.IsDeleted)
            .Select(c => new
            {
                c.Id,
                c.Title,
                c.Slug,
                c.Description,
                c.SeoTitle,
                c.SeoDescription,
                c.ThumbnailUrl,
                c.Price,
                c.SeoNoIndex,
                InstructorName = c.Instructor != null ? c.Instructor.FullName : "UnarAi",
                CategoryName = c.Category != null ? c.Category.Name : null
            })
            .ToListAsync(cancellationToken);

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

    private async Task<SeoPageMeta?> ResolveBlogMetaAsync(string baseUrl, string slug, CancellationToken cancellationToken)
    {
        var blogSetting = await _context.SiteSettings
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Key == "BlogPostsJson", cancellationToken);

        if (blogSetting == null || string.IsNullOrWhiteSpace(blogSetting.Value))
        {
            return null;
        }

        try
        {
            using var doc = JsonDocument.Parse(blogSetting.Value);
            if (doc.RootElement.ValueKind != JsonValueKind.Array)
            {
                return null;
            }

            foreach (var item in doc.RootElement.EnumerateArray())
            {
                var itemSlug = item.TryGetProperty("slug", out var slugEl) ? slugEl.GetString() : null;
                if (string.IsNullOrWhiteSpace(itemSlug) || !string.Equals(itemSlug.Trim(), slug, StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var isPublished = !item.TryGetProperty("isPublished", out var pubEl) || pubEl.GetBoolean();
                if (!isPublished)
                {
                    return null;
                }

                var rawTitle = item.TryGetProperty("title", out var titleEl) ? titleEl.GetString() : "UnarAi ბლოგი";
                var rawExcerpt = item.TryGetProperty("excerpt", out var excEl) ? excEl.GetString()
                    : item.TryGetProperty("summary", out var sumEl) ? sumEl.GetString()
                    : item.TryGetProperty("content", out var cntEl) ? cntEl.GetString()
                    : null;
                var rawImage = item.TryGetProperty("coverImage", out var covEl) ? covEl.GetString()
                    : item.TryGetProperty("image", out var imgEl) ? imgEl.GetString()
                    : null;

                var cleanTitle = string.IsNullOrWhiteSpace(rawTitle) ? "UnarAi ბლოგი" : rawTitle.Trim();
                var canonicalUrl = $"{baseUrl}/blog/{Uri.EscapeDataString(itemSlug.Trim())}";
                var description = TruncatePlainText(rawExcerpt, 160, DefaultDescription);
                var imageUrl = ToAbsoluteUrl(baseUrl, rawImage, $"{baseUrl}/assets/unarai-og-banner.png");

                var articleSchema = new Dictionary<string, object?>
                {
                    ["@context"] = "https://schema.org",
                    ["@type"] = "Article",
                    ["headline"] = cleanTitle,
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
                    Title: $"{cleanTitle} | UnarAi ბლოგი",
                    Description: description,
                    CanonicalUrl: canonicalUrl,
                    OgType: "article",
                    ImageUrl: imageUrl,
                    Robots: "index, follow, max-image-preview:large",
                    JsonLdJson: JsonSerializer.Serialize(articleSchema));
            }
        }
        catch
        {
            return null;
        }

        return null;
    }

    private async Task<SeoPageMeta?> ResolveInstructorMetaAsync(string baseUrl, string slugOrId, CancellationToken cancellationToken)
    {
        var instructors = await _context.Users
            .AsNoTracking()
            .Where(u => !u.IsDeleted && (u.Role == UserRole.Instructor || u.Role == UserRole.Admin))
            .Select(u => new { u.Id, u.FullName, u.Headline, u.Bio, u.AvatarUrl })
            .ToListAsync(cancellationToken);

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
            html = TitleRegex.Replace(html, $"<title>{safeTitle}</title>", 1);
        }

        html = ReplaceMetaTag(html, "name", "description", safeDesc);
        html = ReplaceMetaTag(html, "name", "robots", safeRobots);
        html = ReplaceMetaTag(html, "property", "og:type", safeOgType);
        html = ReplaceMetaTag(html, "property", "og:url", safeCanonical);
        html = ReplaceMetaTag(html, "property", "og:title", safeTitle);
        html = ReplaceMetaTag(html, "property", "og:description", safeDesc);
        html = ReplaceMetaTag(html, "property", "og:image", safeImage);
        html = ReplaceMetaTag(html, "name", "twitter:title", safeTitle);
        html = ReplaceMetaTag(html, "name", "twitter:description", safeDesc);
        html = ReplaceMetaTag(html, "name", "twitter:image", safeImage);
        html = ReplaceCanonicalLink(html, safeCanonical);

        if (!string.IsNullOrWhiteSpace(meta.JsonLdJson))
        {
            var safeJsonLd = meta.JsonLdJson.Replace("</script", "<\\/script", StringComparison.OrdinalIgnoreCase);
            var scriptTag = $"<script id=\"totc-page-jsonld\" type=\"application/ld+json\">{safeJsonLd}</script>\n  </head>";
            html = Regex.Replace(html, @"</head>", scriptTag, RegexOptions.IgnoreCase);
        }

        return html;
    }

    private static string ReplaceMetaTag(string html, string attrName, string attrValue, string encodedContent)
    {
        var pattern = $@"<meta\s+[^>]*{Regex.Escape(attrName)}=[""']{Regex.Escape(attrValue)}[""'][^>]*>";
        var replacement = $"<meta {attrName}=\"{attrValue}\" content=\"{encodedContent}\" />";
        if (Regex.IsMatch(html, pattern, RegexOptions.IgnoreCase))
        {
            return Regex.Replace(html, pattern, replacement, RegexOptions.IgnoreCase);
        }

        return Regex.Replace(html, @"</head>", $"  {replacement}\n  </head>", RegexOptions.IgnoreCase);
    }

    private static string ReplaceCanonicalLink(string html, string encodedHref)
    {
        const string pattern = @"<link\s+[^>]*rel=[""']canonical[""'][^>]*>";
        var replacement = $"<link rel=\"canonical\" href=\"{encodedHref}\" />";
        if (Regex.IsMatch(html, pattern, RegexOptions.IgnoreCase))
        {
            return Regex.Replace(html, pattern, replacement, RegexOptions.IgnoreCase);
        }

        return Regex.Replace(html, @"</head>", $"  {replacement}\n  </head>", RegexOptions.IgnoreCase);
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

    private static string Slugify(string? title, Guid id)
    {
        var clean = (title ?? string.Empty).Trim().ToLowerInvariant();
        clean = InvalidSlugCharsRegex.Replace(clean, "-");
        clean = MultiHyphenRegex.Replace(clean, "-").Trim('-');
        var shortId = id.ToString("N")[..6];
        return string.IsNullOrWhiteSpace(clean) ? shortId : $"{clean}-{shortId}";
    }

    public sealed record SeoPageMeta(
        string Title,
        string Description,
        string CanonicalUrl,
        string OgType,
        string ImageUrl,
        string Robots,
        string? JsonLdJson);
}

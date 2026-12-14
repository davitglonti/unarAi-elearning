using System.Text;
using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Hosting;

namespace Elearning.API.Controllers;

/// <summary>
/// Serves dynamic SEO sitemap.xml directly from published courses, instructors, blog posts, and public pages.
/// </summary>
[AllowAnonymous]
[EnableRateLimiting("seo-policy")]
[ApiController]
[Route("api/seo")]
public class SeoController : ControllerBase
{
    private readonly ISitemapService _sitemapService;
    private readonly ISeoMetaService _seoMetaService;
    private readonly IConfiguration? _configuration;
    private readonly IWebHostEnvironment? _env;

    public SeoController(
        ISitemapService sitemapService,
        ISeoMetaService seoMetaService,
        IConfiguration? configuration = null,
        IWebHostEnvironment? env = null)
    {
        _sitemapService = sitemapService;
        _seoMetaService = seoMetaService;
        _configuration = configuration;
        _env = env;
    }

    [HttpGet("sitemap.xml")]
    [Produces("application/xml")]
    public async Task<IActionResult> GetSitemap(CancellationToken cancellationToken)
    {
        var baseUrl = ResolveBaseUrl();
        var xml = await _sitemapService.GenerateSitemapXmlAsync(baseUrl, cancellationToken);
        return Content(xml, "application/xml", Encoding.UTF8);
    }

    [HttpGet("render")]
    [Produces("text/html")]
    public async Task<IActionResult> RenderPageHtml([FromQuery] string path = "/", CancellationToken cancellationToken = default)
    {
        var baseUrl = ResolveBaseUrl();
        var html = await _seoMetaService.RenderPageHtmlAsync(baseUrl, path, cancellationToken);
        if (string.IsNullOrWhiteSpace(html))
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable);
        }

        Response.Headers.CacheControl = "no-cache, no-store, must-revalidate";
        return Content(html, "text/html", Encoding.UTF8);
    }

    private string ResolveBaseUrl()
    {
        var forwardedProto = Request.Headers["X-Forwarded-Proto"].FirstOrDefault();
        var forwardedHost = Request.Headers["X-Forwarded-Host"].FirstOrDefault();
        var isDev = _env?.IsDevelopment() ?? false;

        return Elearning.Infrastructure.Services.SeoMetaService.ResolveCanonicalBaseUrl(
            forwardedHost,
            forwardedProto,
            Request.Host.Value,
            Request.Scheme,
            _configuration,
            isDev);
    }
}

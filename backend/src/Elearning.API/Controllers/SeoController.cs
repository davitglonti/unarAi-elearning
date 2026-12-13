using System.Text;
using Elearning.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Elearning.API.Controllers;

/// <summary>
/// Serves dynamic SEO sitemap.xml directly from published courses, instructors, blog posts, and public pages.
/// </summary>
[AllowAnonymous]
[ApiController]
[Route("api/seo")]
public class SeoController : ControllerBase
{
    private readonly ISitemapService _sitemapService;
    private readonly ISeoMetaService _seoMetaService;

    public SeoController(ISitemapService sitemapService, ISeoMetaService seoMetaService)
    {
        _sitemapService = sitemapService;
        _seoMetaService = seoMetaService;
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
        var proto = Request.Headers["X-Forwarded-Proto"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(proto)) proto = Request.Scheme;
        var host = Request.Headers["X-Forwarded-Host"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(host)) host = Request.Host.Value;
        return $"{proto}://{host}".TrimEnd('/');
    }
}

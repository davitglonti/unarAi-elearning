using System.Diagnostics;
using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Elearning.API.Middleware;

/// <summary>
/// Adds X-Correlation-Id tracing, structured request/latency logging (skipping noisy health probes),
/// and global RFC 7807 ProblemDetails exception handling without leaking internal stack traces in production.
/// </summary>
public sealed class ObservabilityMiddleware
{
    public const string CorrelationHeaderName = "X-Correlation-Id";

    private readonly RequestDelegate _next;
    private readonly ILogger<ObservabilityMiddleware> _logger;
    private readonly IHostEnvironment _environment;

    public ObservabilityMiddleware(
        RequestDelegate next,
        ILogger<ObservabilityMiddleware> logger,
        IHostEnvironment environment)
    {
        _next = next;
        _logger = logger;
        _environment = environment;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var correlationId = ResolveCorrelationId(context.Request.Headers[CorrelationHeaderName].FirstOrDefault());
        context.TraceIdentifier = correlationId;
        context.Response.OnStarting(() =>
        {
            if (!context.Response.Headers.ContainsKey(CorrelationHeaderName))
            {
                context.Response.Headers[CorrelationHeaderName] = correlationId;
            }
            return Task.CompletedTask;
        });

        var path = context.Request.Path.Value ?? string.Empty;
        var isHealthProbe = path.StartsWith("/health", StringComparison.OrdinalIgnoreCase);
        var sw = Stopwatch.StartNew();

        try
        {
            await _next(context);
            sw.Stop();

            if (!isHealthProbe)
            {
                var statusCode = context.Response.StatusCode;
                var userId = context.User?.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonymous";
                if (statusCode >= 500)
                {
                    _logger.LogError(
                        "HTTP {Method} {Path} responded {StatusCode} in {ElapsedMs}ms (cid={CorrelationId}, user={UserId})",
                        context.Request.Method, path, statusCode, sw.ElapsedMilliseconds, correlationId, userId);
                }
                else if (sw.ElapsedMilliseconds >= 1000)
                {
                    _logger.LogWarning(
                        "SLOW HTTP {Method} {Path} responded {StatusCode} in {ElapsedMs}ms (cid={CorrelationId}, user={UserId})",
                        context.Request.Method, path, statusCode, sw.ElapsedMilliseconds, correlationId, userId);
                }
                else if (statusCode >= 400)
                {
                    _logger.LogInformation(
                        "HTTP {Method} {Path} responded {StatusCode} in {ElapsedMs}ms (cid={CorrelationId}, user={UserId})",
                        context.Request.Method, path, statusCode, sw.ElapsedMilliseconds, correlationId, userId);
                }
            }
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            sw.Stop();
            if (!context.Response.HasStarted)
            {
                context.Response.StatusCode = 499;
            }
        }
        catch (Exception ex)
        {
            sw.Stop();
            var userId = context.User?.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonymous";
            _logger.LogError(
                ex,
                "Unhandled exception on {Method} {Path} after {ElapsedMs}ms (cid={CorrelationId}, user={UserId})",
                context.Request.Method, path, sw.ElapsedMilliseconds, correlationId, userId);

            if (context.Response.HasStarted)
            {
                throw;
            }

            context.Response.Clear();
            context.Response.StatusCode = StatusCodes.Status500InternalServerError;
            context.Response.ContentType = "application/problem+json";
            context.Response.Headers[CorrelationHeaderName] = correlationId;

            await context.Response.WriteAsJsonAsync(new
            {
                type = "https://tools.ietf.org/html/rfc7231#section-6.6.1",
                title = "Internal Server Error",
                status = StatusCodes.Status500InternalServerError,
                detail = _environment.IsDevelopment()
                    ? ex.Message
                    : "დაფიქსირდა სერვერის შიდა შეცდომა. გთხოვთ სცადოთ მოგვიანებით.",
                traceId = correlationId
            }, options: null, contentType: "application/problem+json");
        }
    }

    private static string ResolveCorrelationId(string? incoming)
    {
        if (!string.IsNullOrWhiteSpace(incoming) && incoming.Length <= 64)
        {
            return incoming.Trim();
        }
        return Guid.NewGuid().ToString("N");
    }
}

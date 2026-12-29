using System.Text.Json;
using Elearning.API.Middleware;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Elearning.UnitTests;

public class ObservabilityMiddlewareTests
{
    private sealed class FakeHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Production;
        public string ApplicationName { get; set; } = "Elearning.API";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    [Fact]
    public async Task PreservesIncomingCorrelationId()
    {
        var context = new DefaultHttpContext();
        context.Request.Path = "/api/courses";
        context.Request.Headers[ObservabilityMiddleware.CorrelationHeaderName] = "req-abc-123";

        var mw = new ObservabilityMiddleware(
            _ => Task.CompletedTask,
            NullLogger<ObservabilityMiddleware>.Instance,
            new FakeHostEnvironment());

        await mw.InvokeAsync(context);

        Assert.Equal("req-abc-123", context.TraceIdentifier);
    }

    [Fact]
    public async Task ReturnsProblemDetailsWithoutStackTraceInProduction()
    {
        var context = new DefaultHttpContext();
        context.Request.Path = "/api/boom";
        context.Response.Body = new MemoryStream();

        var mw = new ObservabilityMiddleware(
            _ => throw new InvalidOperationException("secret-db-password"),
            NullLogger<ObservabilityMiddleware>.Instance,
            new FakeHostEnvironment { EnvironmentName = Environments.Production });

        await mw.InvokeAsync(context);

        Assert.Equal(StatusCodes.Status500InternalServerError, context.Response.StatusCode);
        Assert.Equal("application/problem+json", context.Response.ContentType);

        context.Response.Body.Position = 0;
        using var doc = await JsonDocument.ParseAsync(context.Response.Body);
        var detail = doc.RootElement.GetProperty("detail").GetString();
        Assert.DoesNotContain("secret-db-password", detail);
        Assert.False(string.IsNullOrWhiteSpace(doc.RootElement.GetProperty("traceId").GetString()));
    }
}

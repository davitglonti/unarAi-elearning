namespace Elearning.API.Security;

/// <summary>
/// Extracts normalized Device ID, User-Agent, and real Client IP (respecting Nginx proxy headers).
/// </summary>
public static class HttpRequestContextHelper
{
    public static (string? DeviceId, string? UserAgent, string? IpAddress) Extract(HttpContext httpContext)
    {
        var req = httpContext.Request;

        var deviceId = req.Headers["X-Device-Id"].FirstOrDefault();
        if (!string.IsNullOrWhiteSpace(deviceId))
        {
            deviceId = deviceId.Trim();
            if (deviceId.Length > 128) deviceId = deviceId[..128];
        }
        else
        {
            deviceId = null;
        }

        var userAgent = req.Headers.UserAgent.FirstOrDefault();
        if (!string.IsNullOrWhiteSpace(userAgent))
        {
            userAgent = userAgent.Trim();
            if (userAgent.Length > 500) userAgent = userAgent[..500];
        }
        else
        {
            userAgent = null;
        }

        // Use Connection.RemoteIpAddress after ASP.NET Core ForwardedHeadersMiddleware validates trusted proxies
        var ipAddress = httpContext.Connection.RemoteIpAddress?.ToString();
        if (string.Equals(ipAddress, "::1", StringComparison.Ordinal))
        {
            ipAddress = "127.0.0.1";
        }
        else if (ipAddress != null && ipAddress.StartsWith("::ffff:", StringComparison.OrdinalIgnoreCase))
        {
            ipAddress = ipAddress[7..];
        }

        return (deviceId, userAgent, ipAddress);
    }
}

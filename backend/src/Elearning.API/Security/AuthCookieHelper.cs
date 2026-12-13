namespace Elearning.API.Security;

/// <summary>
/// Manages the HttpOnly session cookie used for native browser requests (protected media streams, downloads)
/// so full JWTs never appear in URL query strings.
/// </summary>
public static class AuthCookieHelper
{
    public const string CookieName = "unarai_auth";

    public static void AppendAuthCookie(HttpResponse response, HttpRequest request, string? token, int expiresInDays = 7)
    {
        if (string.IsNullOrWhiteSpace(token)) return;

        response.Cookies.Append(CookieName, token, new CookieOptions
        {
            HttpOnly = true,
            Secure = request.IsHttps,
            SameSite = SameSiteMode.Lax,
            Path = "/",
            IsEssential = true,
            Expires = DateTimeOffset.UtcNow.AddDays(expiresInDays)
        });
    }

    public static void ClearAuthCookie(HttpResponse response, HttpRequest request)
    {
        response.Cookies.Delete(CookieName, new CookieOptions
        {
            HttpOnly = true,
            Secure = request.IsHttps,
            SameSite = SameSiteMode.Lax,
            Path = "/"
        });
    }

    public static void SyncCookieFromBearerIfMissing(HttpRequest request, HttpResponse response)
    {
        if (request.Cookies.ContainsKey(CookieName)) return;

        var authHeader = request.Headers.Authorization.ToString();
        if (authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            var token = authHeader["Bearer ".Length..].Trim();
            if (!string.IsNullOrWhiteSpace(token))
            {
                AppendAuthCookie(response, request, token);
            }
        }
    }
}

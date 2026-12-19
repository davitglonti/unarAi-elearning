using System.Text.Json;
using System.Text.RegularExpressions;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Shared internal text, slug, and LLM JSON parsing helpers used across Infrastructure services
/// to avoid duplicating markdown-fence stripping, truncation, and slug generation logic.
/// </summary>
internal static class TextAndJsonHelpers
{
    private static readonly Regex MultiWhitespaceRegex = new(@"\s+", RegexOptions.Compiled);
    private static readonly Regex InvalidSlugCharsRegex = new(@"[^\p{L}\p{N}-]+", RegexOptions.Compiled);
    private static readonly Regex MultiHyphenRegex = new(@"--+", RegexOptions.Compiled);
    private static readonly Regex CodeFenceStartRegex = new(@"^```(?:json)?\s*", RegexOptions.IgnoreCase | RegexOptions.Compiled);
    private static readonly Regex CodeFenceEndRegex = new(@"\s*```$", RegexOptions.Compiled);

    public static string StripMarkdownCodeFences(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var cleaned = raw.Trim();
        if (cleaned.StartsWith("```", StringComparison.Ordinal))
        {
            cleaned = CodeFenceStartRegex.Replace(cleaned, string.Empty);
            cleaned = CodeFenceEndRegex.Replace(cleaned, string.Empty);
            cleaned = cleaned.Trim();
        }
        return cleaned;
    }

    public static T? ParseJsonPayload<T>(string rawText, JsonSerializerOptions options) where T : class
    {
        if (string.IsNullOrWhiteSpace(rawText)) return null;
        var cleaned = StripMarkdownCodeFences(rawText);
        try
        {
            return JsonSerializer.Deserialize<T>(cleaned, options);
        }
        catch
        {
            return null;
        }
    }

    public static string Truncate(string? raw, int maxLength, string suffix = "...", bool collapseWhitespace = true)
    {
        if (string.IsNullOrWhiteSpace(raw) || maxLength <= 0) return string.Empty;
        var clean = collapseWhitespace
            ? MultiWhitespaceRegex.Replace(raw.Trim(), " ")
            : raw.Trim();
        if (clean.Length <= maxLength) return clean;
        return string.IsNullOrEmpty(suffix)
            ? clean[..maxLength]
            : clean[..maxLength] + suffix;
    }

    public static string Slugify(string? text, Guid id, bool appendShortId = false)
    {
        var fallback = id.ToString("N")[..(appendShortId ? 6 : 8)];
        if (string.IsNullOrWhiteSpace(text)) return fallback;

        var clean = MultiWhitespaceRegex.Replace(text.Trim().ToLowerInvariant(), "-");
        clean = InvalidSlugCharsRegex.Replace(clean, appendShortId ? "-" : string.Empty);
        clean = MultiHyphenRegex.Replace(clean, "-").Trim('-');
        if (string.IsNullOrWhiteSpace(clean)) return fallback;
        return appendShortId ? $"{clean}-{fallback}" : clean;
    }
}

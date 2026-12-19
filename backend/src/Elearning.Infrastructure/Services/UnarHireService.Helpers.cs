using System.Text.Json;
using System.Text.RegularExpressions;
using Elearning.Application.DTOs;
using Elearning.Domain.Entities;

namespace Elearning.Infrastructure.Services;

public partial class UnarHireService
{
    private static readonly Regex InvalidSlugCharsRegex = new(
        @"[^a-z0-9\-]+",
        RegexOptions.Compiled);

    private static UnarHireInterviewDetailDto MapInterviewDto(UnarHireInterview i) => new()
    {
        Id = i.Id,
        CourseId = i.CourseId,
        CourseTitle = i.Course?.Title ?? "კურსი",
        Language = i.Language,
        Status = i.Status,
        AssessedLevel = i.AssessedLevel,
        ExperienceLevel = i.ExperienceLevel,
        ExperienceSummary = i.ExperienceSummary,
        ExperienceVerified = i.ExperienceVerified,
        OverallScore = i.OverallScore,
        TechnicalDepthScore = i.TechnicalDepthScore,
        PracticalThinkingScore = i.PracticalThinkingScore,
        CommunicationScore = i.CommunicationScore,
        DurationSeconds = i.DurationSeconds,
        StudentWordCount = i.StudentWordCount,
        TabSwitchCount = i.TabSwitchCount,
        LongPauseCount = i.LongPauseCount,
        Summary = i.Summary,
        Strengths = DeserializeList<string>(i.StrengthsJson),
        WeakTopics = DeserializeList<UnarHireWeakTopicDto>(i.WeakTopicsJson),
        Transcript = DeserializeTranscript(i.TranscriptJson),
        CreatedAt = i.CreatedAt,
        CompletedAt = i.CompletedAt
    };

    private static string GeneratePublicSlug(string? name, Guid userId)
    {
        var baseClean = InvalidSlugCharsRegex.Replace((name ?? string.Empty).Trim().ToLowerInvariant(), "-").Trim('-');
        if (string.IsNullOrWhiteSpace(baseClean)) baseClean = "unarpass";
        return $"{baseClean}-{userId.ToString("N")[..6]}";
    }

    private static string GetWsSessionCacheKey(Guid interviewId, string ticket) => $"unarhire:ws:{interviewId}:{ticket}";
    private static string GetInterviewPromptCacheKey(Guid interviewId) => $"unarhire:prompt:{interviewId}";
    private static string GetInterviewAudioCacheKey(Guid interviewId) => $"unarhire:audio:{interviewId}";

    private static string Truncate(string? raw, int maxLen)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var clean = Regex.Replace(raw.Trim(), @"\s+", " ");
        return clean.Length <= maxLen ? clean : clean[..maxLen] + "...";
    }

    private static int CountWords(string text) =>
        string.IsNullOrWhiteSpace(text)
            ? 0
            : text.Split(new[] { ' ', '\n', '\r', '\t' }, StringSplitOptions.RemoveEmptyEntries).Length;

    private static List<UnarHireTranscriptTurnDto> DeserializeTranscript(string? json) =>
        DeserializeList<UnarHireTranscriptTurnDto>(json);

    private static List<T> DeserializeList<T>(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<T>();
        try { return JsonSerializer.Deserialize<List<T>>(json, JsonOptions) ?? new List<T>(); }
        catch { return new List<T>(); }
    }

    private static string StripMarkdownCodeFences(string raw)
    {
        var cleaned = raw.Trim();
        if (cleaned.StartsWith("```", StringComparison.Ordinal))
        {
            cleaned = Regex.Replace(cleaned, @"^```(?:json)?\s*", "", RegexOptions.IgnoreCase);
            cleaned = Regex.Replace(cleaned, @"\s*```$", "");
        }
        return cleaned;
    }

    private static T? ParseJsonPayload<T>(string raw) where T : class
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var cleaned = StripMarkdownCodeFences(raw);
        try { return JsonSerializer.Deserialize<T>(cleaned, JsonOptions); }
        catch { return null; }
    }
}

using System.Text.Json;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Manages UnarHire adaptive live AI voice technical interviews, Readiness Scorecards,
/// and opt-in UnarPass / AI CV career profiles.
/// </summary>
public partial class UnarHireService : IUnarHireService
{
    public const string UnarHireConfigKey = "UnarHireConfigJson";
    private const string AiSettingsKey = "AiSettingsJson";
    private const int MaxInterviewSeconds = 600; // 10 minutes max per session
    private const int MinValidDurationSeconds = 25;
    private const int MinValidCandidateWords = 10;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private readonly ElearningDbContext _context;
    private readonly IMemoryCache _cache;
    private readonly IConfiguration _configuration;
    private readonly HttpClient _httpClient;
    private readonly ILogger<UnarHireService> _logger;

    public UnarHireService(
        ElearningDbContext context,
        IMemoryCache cache,
        IConfiguration configuration,
        HttpClient httpClient,
        ILogger<UnarHireService> logger)
    {
        _context = context;
        _cache = cache;
        _configuration = configuration;
        _httpClient = httpClient;
        _logger = logger;
    }

    public async Task<UnarHireConfigDto> GetConfigAsync()
    {
        var setting = await _context.SiteSettings.AsNoTracking()
            .FirstOrDefaultAsync(s => s.Key == UnarHireConfigKey);

        if (setting != null && !string.IsNullOrWhiteSpace(setting.Value))
        {
            try
            {
                var parsed = JsonSerializer.Deserialize<UnarHireConfigDto>(setting.Value, JsonOptions);
                if (parsed != null)
                {
                    parsed.PriceGel = Math.Max(0m, parsed.PriceGel);
                    parsed.AttemptsPerCourse = Math.Clamp(parsed.AttemptsPerCourse, 1, 10);
                    return parsed;
                }
            }
            catch { }
        }

        // Trial mode: free (0 GEL) with 2 attempts per completed course by default
        return new UnarHireConfigDto
        {
            PriceGel = 0m,
            AttemptsPerCourse = 2
        };
    }

    public async Task<UnarHireConfigDto> UpdateAdminConfigAsync(UpdateUnarHireAdminConfigDto dto)
    {
        var clean = new UnarHireConfigDto
        {
            PriceGel = Math.Max(0m, dto.PriceGel),
            AttemptsPerCourse = Math.Clamp(dto.AttemptsPerCourse, 1, 10)
        };

        var json = JsonSerializer.Serialize(clean, JsonOptions);
        var setting = await _context.SiteSettings.FirstOrDefaultAsync(s => s.Key == UnarHireConfigKey);
        if (setting == null)
        {
            setting = new SiteSetting { Key = UnarHireConfigKey, Value = json };
            _context.SiteSettings.Add(setting);
        }
        else
        {
            setting.Value = json;
        }

        await _context.SaveChangesAsync();
        return clean;
    }

    private async Task<(string Model, string ApiKey)> ResolveGeminiTextConfigAsync()
    {
        var defaultModel = (_configuration["Gemini:Model"] ?? "gemini-3.5-flash-lite").Trim();
        var envKey = (_configuration["Gemini:ApiKey"] ?? _configuration["GEMINI_API_KEY"] ?? string.Empty).Trim();

        var setting = await _context.SiteSettings.AsNoTracking().FirstOrDefaultAsync(s => s.Key == AiSettingsKey);
        if (setting != null && !string.IsNullOrWhiteSpace(setting.Value))
        {
            try
            {
                var parsed = JsonSerializer.Deserialize<GeminiStoredConfigSnippet>(setting.Value, JsonOptions);
                if (parsed != null)
                {
                    return (
                        string.IsNullOrWhiteSpace(parsed.Model) ? defaultModel : parsed.Model.Trim(),
                        string.IsNullOrWhiteSpace(parsed.ApiKey) ? envKey : parsed.ApiKey.Trim());
                }
            }
            catch { }
        }

        return (defaultModel, envKey);
    }

    private sealed class GeminiStoredConfigSnippet
    {
        public string? ApiKey { get; set; }
        public string? Model { get; set; }
    }

    private sealed record UnarHireLiveSessionInit(
        Guid InterviewId,
        Guid UserId,
        Guid CourseId,
        string CourseTitle,
        string Language,
        string SystemPrompt,
        List<string> CustomVocabulary);
}

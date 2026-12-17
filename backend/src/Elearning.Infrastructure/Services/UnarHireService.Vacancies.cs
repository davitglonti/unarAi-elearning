using System.Net.Http.Json;
using System.Text.Json;
using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

public partial class UnarHireService
{
    public async Task<bool> CanUserManageCvAsync(Guid userId)
    {
        var now = DateTime.UtcNow;
        var user = await _context.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return false;

        if (user.Role == Domain.Enums.UserRole.Admin)
            return true;

        if (user.IsSubscribed && (user.SubscriptionExpiresAt == null || user.SubscriptionExpiresAt > now))
            return true;

        var hasActiveOrg = await _context.OrganizationMembers.AsNoTracking()
            .AnyAsync(m => m.UserId == userId &&
                           (m.ConsumesSeat || m.OrgRole == Domain.Enums.OrganizationRole.OrgAdmin) &&
                           m.Organization != null &&
                           m.Organization.IsActive &&
                           m.Organization.SubscriptionEndAt > now);

        return hasActiveOrg;
    }

    public async Task<UnarPassProfileDto?> GetMyPassProfileAsync(Guid userId)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return null;

        var pass = await _context.UnarPassProfiles.AsNoTracking()
            .Include(p => p.LatestInterview).ThenInclude(i => i!.Course)
            .FirstOrDefaultAsync(p => p.UserId == userId);

        return pass == null ? null : MapPassProfileDto(user, pass);
    }

    public async Task<UnarPassProfileDto> SavePassCvAsync(Guid userId, SaveUnarPassCvDto dto)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new KeyNotFoundException("მომხმარებელი ვერ მოიძებნა.");

        var pass = await _context.UnarPassProfiles
            .Include(p => p.LatestInterview).ThenInclude(i => i!.Course)
            .FirstOrDefaultAsync(p => p.UserId == userId);

        var now = DateTime.UtcNow;
        var existingSkills = DeserializeList<string>(pass?.SkillsJson);
        var incomingSkills = (dto.Skills ?? new List<string>())
            .Select(s => s?.Trim())
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Cast<string>()
            .ToList();

        CvPdfAnalysisResult? pdfAnalysis = null;
        if (dto.FileBytes is { Length: > 0 } &&
            string.Equals(dto.FileContentType, "application/pdf", StringComparison.OrdinalIgnoreCase))
        {
            pdfAnalysis = await AnalyzeCvPdfWithGeminiAsync(dto.FileBytes);
        }

        var aiSkills = pdfAnalysis?.Skills ?? new List<string>();
        var mergedSkills = existingSkills
            .Concat(incomingSkills)
            .Concat(aiSkills)
            .Select(s => s.Trim())
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(25)
            .ToList();

        var effectiveHeadline = !string.IsNullOrWhiteSpace(dto.Headline)
            ? dto.Headline.Trim()
            : (!string.IsNullOrWhiteSpace(pass?.Headline) ? pass.Headline : pdfAnalysis?.Headline);

        var effectiveNotes = !string.IsNullOrWhiteSpace(dto.CustomCvNotes)
            ? dto.CustomCvNotes.Trim()
            : (!string.IsNullOrWhiteSpace(pdfAnalysis?.Summary) ? pdfAnalysis.Summary.Trim() : pass?.CustomCvNotes);

        var existingAiCv = !string.IsNullOrWhiteSpace(pass?.AiCvJson)
            ? ParseJsonPayload<UnarHireCvDto>(pass.AiCvJson)
            : null;
        if (pdfAnalysis != null)
        {
            existingAiCv ??= new UnarHireCvDto { FullName = user.FullName };
            if (!string.IsNullOrWhiteSpace(effectiveHeadline))
                existingAiCv.Headline = effectiveHeadline;
            if (!string.IsNullOrWhiteSpace(pdfAnalysis.Summary))
                existingAiCv.Summary = pdfAnalysis.Summary.Trim();
            if (!string.IsNullOrWhiteSpace(pdfAnalysis.ExperienceLevel))
                existingAiCv.ExperienceLevel = pdfAnalysis.ExperienceLevel.Trim();
            existingAiCv.Skills = mergedSkills;
        }
        var updatedAiCvJson = existingAiCv != null
            ? JsonSerializer.Serialize(existingAiCv, JsonOptions)
            : pass?.AiCvJson;

        if (pass == null)
        {
            pass = new UnarPassProfile
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                PublicSlug = GeneratePublicSlug(user.FullName, user.Id),
                Headline = effectiveHeadline,
                SkillsJson = JsonSerializer.Serialize(mergedSkills, JsonOptions),
                AiCvJson = updatedAiCvJson,
                UploadedCvUrl = dto.UploadedCvUrl,
                UploadedCvFileName = dto.UploadedCvFileName,
                CustomCvNotes = effectiveNotes,
                IsDiscoverableByEmployers = dto.IsDiscoverableByEmployers ?? false,
                CvUpdatedAt = now
            };
            _context.UnarPassProfiles.Add(pass);
        }
        else
        {
            if (!string.IsNullOrWhiteSpace(dto.UploadedCvUrl))
            {
                pass.UploadedCvUrl = dto.UploadedCvUrl;
                pass.UploadedCvFileName = dto.UploadedCvFileName;
            }
            if (effectiveNotes != null)
                pass.CustomCvNotes = effectiveNotes;
            if (!string.IsNullOrWhiteSpace(effectiveHeadline))
                pass.Headline = effectiveHeadline;
            if (mergedSkills.Count > 0)
                pass.SkillsJson = JsonSerializer.Serialize(mergedSkills, JsonOptions);
            if (updatedAiCvJson != null)
                pass.AiCvJson = updatedAiCvJson;
            if (dto.IsDiscoverableByEmployers.HasValue)
                pass.IsDiscoverableByEmployers = dto.IsDiscoverableByEmployers.Value;
            pass.CvUpdatedAt = now;
        }

        await _context.SaveChangesAsync();
        return MapPassProfileDto(user, pass);
    }

    private sealed class CvPdfAnalysisResult
    {
        public string? Headline { get; set; }
        public string? Summary { get; set; }
        public string? ExperienceLevel { get; set; }
        public List<string>? Skills { get; set; }
    }

    private async Task<CvPdfAnalysisResult?> AnalyzeCvPdfWithGeminiAsync(byte[] pdfBytes)
    {
        try
        {
            var (_, apiKey) = await ResolveGeminiTextConfigAsync();
            if (string.IsNullOrWhiteSpace(apiKey)) return null;

            var b64 = Convert.ToBase64String(pdfBytes);
            var prompt = """
                Analyze this uploaded candidate CV/Resume PDF accurately.
                Extract:
                - headline: concise professional role title (e.g., "Frontend Developer · React & TypeScript")
                - summary: 2-3 clear sentences in Georgian summarizing work experience, key projects, and education
                - experienceLevel: concise label (e.g., "გამოცდილების გარეშე", "6-12 თვე", "1-2 წელი", "3+ წელი")
                - skills: array of up to 20 concrete technical/professional skills, tools, frameworks, and languages found in the CV (e.g. ["React", "TypeScript", "SQL", "Figma"])
                Return strict JSON only:
                {
                  "headline": "...",
                  "summary": "...",
                  "experienceLevel": "...",
                  "skills": ["..."]
                }
                """;

            var models = new[] { "gemini-3.5-flash-lite", "gemini-3.8-flash" };
            foreach (var model in models)
            {
                var url = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:generateContent";
                var payload = new
                {
                    contents = new[]
                    {
                        new
                        {
                            role = "user",
                            parts = new object[]
                            {
                                new { text = prompt },
                                new { inlineData = new { mimeType = "application/pdf", data = b64 } }
                            }
                        }
                    },
                    generationConfig = new
                    {
                        temperature = 0.1,
                        maxOutputTokens = 800,
                        responseMimeType = "application/json"
                    }
                };

                using var req = new HttpRequestMessage(HttpMethod.Post, url);
                req.Headers.Add("x-goog-api-key", apiKey);
                req.Content = JsonContent.Create(payload);

                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(20));
                using var resp = await _httpClient.SendAsync(req, cts.Token);
                if (!resp.IsSuccessStatusCode) continue;

                var body = await resp.Content.ReadAsStringAsync(cts.Token);
                var jsonText = ExtractFirstNonThoughtText(body);
                var parsed = ParseJsonPayload<CvPdfAnalysisResult>(jsonText);
                if (parsed != null) return parsed;
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to analyze uploaded PDF CV with Gemini");
        }

        return null;
    }

    public async Task<List<UnarHireVacancyDto>> GetAdminVacanciesAsync()
    {
        var vacancies = await _context.UnarHireVacancies.AsNoTracking()
            .Include(v => v.PreferredCourse)
            .OrderByDescending(v => v.IsActive)
            .ThenByDescending(v => v.CreatedAt)
            .ToListAsync();

        return vacancies.Select(MapVacancyDto).ToList();
    }

    public async Task<UnarHireVacancyDto> CreateAdminVacancyAsync(UpsertUnarHireVacancyDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
            throw new ArgumentException("ვაკანსიის სათაური სავალდებულოა.");

        var vacancy = new UnarHireVacancy
        {
            Id = Guid.NewGuid(),
            Title = dto.Title.Trim(),
            CompanyName = string.IsNullOrWhiteSpace(dto.CompanyName) ? null : dto.CompanyName.Trim(),
            Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim(),
            RequiredSkillsJson = JsonSerializer.Serialize(
                (dto.RequiredSkills ?? new List<string>())
                    .Select(s => s?.Trim())
                    .Where(s => !string.IsNullOrWhiteSpace(s))
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .Take(25)
                    .ToList(),
                JsonOptions),
            MinLevel = NormalizeAssessedLevel(dto.MinLevel),
            MinScore = Math.Clamp(dto.MinScore, 0, 100),
            PreferredCourseId = dto.PreferredCourseId.HasValue && dto.PreferredCourseId.Value != Guid.Empty
                ? dto.PreferredCourseId
                : null,
            RequireUploadedCv = dto.RequireUploadedCv,
            IsActive = dto.IsActive
        };

        _context.UnarHireVacancies.Add(vacancy);
        await _context.SaveChangesAsync();

        if (vacancy.PreferredCourseId.HasValue)
        {
            vacancy.PreferredCourse = await _context.Courses.AsNoTracking()
                .FirstOrDefaultAsync(c => c.Id == vacancy.PreferredCourseId.Value);
        }

        return MapVacancyDto(vacancy);
    }

    public async Task<UnarHireVacancyDto> UpdateAdminVacancyAsync(Guid vacancyId, UpsertUnarHireVacancyDto dto)
    {
        var vacancy = await _context.UnarHireVacancies.FirstOrDefaultAsync(v => v.Id == vacancyId)
            ?? throw new KeyNotFoundException("ვაკანსია ვერ მოიძებნა.");

        if (!string.IsNullOrWhiteSpace(dto.Title))
            vacancy.Title = dto.Title.Trim();

        vacancy.CompanyName = string.IsNullOrWhiteSpace(dto.CompanyName) ? null : dto.CompanyName.Trim();
        vacancy.Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim();
        vacancy.RequiredSkillsJson = JsonSerializer.Serialize(
            (dto.RequiredSkills ?? new List<string>())
                .Select(s => s?.Trim())
                .Where(s => !string.IsNullOrWhiteSpace(s))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Take(25)
                .ToList(),
            JsonOptions);
        vacancy.MinLevel = NormalizeAssessedLevel(dto.MinLevel);
        vacancy.MinScore = Math.Clamp(dto.MinScore, 0, 100);
        vacancy.PreferredCourseId = dto.PreferredCourseId.HasValue && dto.PreferredCourseId.Value != Guid.Empty
            ? dto.PreferredCourseId
            : null;
        vacancy.RequireUploadedCv = dto.RequireUploadedCv;
        vacancy.IsActive = dto.IsActive;

        await _context.SaveChangesAsync();

        if (vacancy.PreferredCourseId.HasValue)
        {
            vacancy.PreferredCourse = await _context.Courses.AsNoTracking()
                .FirstOrDefaultAsync(c => c.Id == vacancy.PreferredCourseId.Value);
        }

        return MapVacancyDto(vacancy);
    }

    public async Task DeleteAdminVacancyAsync(Guid vacancyId)
    {
        var vacancy = await _context.UnarHireVacancies.FirstOrDefaultAsync(v => v.Id == vacancyId);
        if (vacancy == null) return;
        _context.UnarHireVacancies.Remove(vacancy);
        await _context.SaveChangesAsync();
    }

    public async Task<List<UnarHireRankedCandidateDto>> GetRankedCandidatesForVacancyAsync(
        Guid vacancyId,
        bool onlyWithCv = false,
        bool onlyOptIn = false)
    {
        var vacancy = await _context.UnarHireVacancies.AsNoTracking()
            .FirstOrDefaultAsync(v => v.Id == vacancyId)
            ?? throw new KeyNotFoundException("ვაკანსია ვერ მოიძებნა.");

        var requiredSkills = DeserializeList<string>(vacancy.RequiredSkillsJson);
        var minLevelRank = GetLevelRank(vacancy.MinLevel);

        var profiles = await _context.UnarPassProfiles.AsNoTracking()
            .Include(p => p.User)
            .Include(p => p.LatestInterview).ThenInclude(i => i!.Course)
            .Where(p => p.User != null)
            .ToListAsync();

        var userIds = profiles.Select(p => p.UserId).Distinct().ToList();
        var completedInterviews = await _context.UnarHireInterviews.AsNoTracking()
            .Include(i => i.Course)
            .Where(i => userIds.Contains(i.UserId) && i.Status == "Completed")
            .ToListAsync();

        var bestByUser = completedInterviews
            .GroupBy(i => i.UserId)
            .ToDictionary(
                g => g.Key,
                g => g.OrderByDescending(x => x.OverallScore).ThenByDescending(x => x.CompletedAt ?? x.CreatedAt).First());

        var userCourseIds = completedInterviews
            .GroupBy(i => i.UserId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.CourseId).ToHashSet());

        var ranked = new List<UnarHireRankedCandidateDto>();

        foreach (var pass in profiles)
        {
            if (pass.User == null) continue;
            var hasUploadedCv = !string.IsNullOrWhiteSpace(pass.UploadedCvUrl);
            var hasAnyCv = hasUploadedCv || !string.IsNullOrWhiteSpace(pass.CustomCvNotes) || !string.IsNullOrWhiteSpace(pass.AiCvJson);

            if ((onlyWithCv || vacancy.RequireUploadedCv) && !hasUploadedCv)
                continue;
            if (!hasAnyCv && pass.LatestInterviewId == null)
                continue;
            if (onlyOptIn && !pass.IsDiscoverableByEmployers)
                continue;

            bestByUser.TryGetValue(pass.UserId, out var bestInterview);
            var interview = bestInterview ?? pass.LatestInterview;
            var overallScore = interview?.Status == "Completed" ? interview.OverallScore : (int?)null;

            if (vacancy.MinScore > 0 && (overallScore ?? 0) < vacancy.MinScore)
                continue;

            var skills = DeserializeList<string>(pass.SkillsJson);
            var aiCv = !string.IsNullOrWhiteSpace(pass.AiCvJson)
                ? ParseJsonPayload<UnarHireCvDto>(pass.AiCvJson)
                : null;

            var searchableCorpus = string.Join(" ", new[]
            {
                pass.Headline ?? string.Empty,
                pass.CustomCvNotes ?? string.Empty,
                pass.UploadedCvFileName ?? string.Empty,
                aiCv?.Headline ?? string.Empty,
                aiCv?.Summary ?? string.Empty,
                string.Join(" ", aiCv?.VerifiedCourses ?? new List<string>()),
                string.Join(" ", skills),
                interview?.Course?.Title ?? string.Empty,
                interview?.ExperienceSummary ?? string.Empty
            });

            var matchedSkills = new List<string>();
            var missingSkills = new List<string>();

            foreach (var reqSkill in requiredSkills)
            {
                var found = skills.Any(s => s.Contains(reqSkill, StringComparison.OrdinalIgnoreCase) || reqSkill.Contains(s, StringComparison.OrdinalIgnoreCase)) ||
                            searchableCorpus.Contains(reqSkill, StringComparison.OrdinalIgnoreCase);
                if (found) matchedSkills.Add(reqSkill);
                else missingSkills.Add(reqSkill);
            }

            // 1) Skill & CV Match (0 - 40 pts)
            double skillPts = requiredSkills.Count > 0
                ? (matchedSkills.Count / (double)requiredSkills.Count) * 40.0
                : Math.Min(40.0, skills.Count * 5.0 + (hasUploadedCv ? 15.0 : 0.0));

            // 2) Verified UnarHire Interview Score (0 - 35 pts)
            double interviewPts = overallScore.HasValue ? (overallScore.Value / 100.0) * 35.0 : 0.0;

            // 3) Level & Verified Experience Fit (0 - 15 pts)
            var candidateLevelRank = GetLevelRank(interview?.AssessedLevel);
            double levelPts = 0.0;
            if (candidateLevelRank >= minLevelRank) levelPts += 10.0;
            else if (candidateLevelRank > 0) levelPts += 5.0;
            if (interview?.ExperienceVerified == true) levelPts += 5.0;

            // 4) Preferred Course & Uploaded CV Bonus (0 - 10 pts)
            double bonusPts = 0.0;
            if (hasUploadedCv) bonusPts += 5.0;
            if (vacancy.PreferredCourseId.HasValue &&
                userCourseIds.TryGetValue(pass.UserId, out var cIds) &&
                cIds.Contains(vacancy.PreferredCourseId.Value))
            {
                bonusPts += 5.0;
            }
            else if (!vacancy.PreferredCourseId.HasValue && !string.IsNullOrWhiteSpace(pass.CustomCvNotes))
            {
                bonusPts += 5.0;
            }

            var strengthScore = Math.Clamp((int)Math.Round(skillPts + interviewPts + levelPts + bonusPts), 0, 100);

            ranked.Add(new UnarHireRankedCandidateDto
            {
                StrengthScore = strengthScore,
                UserId = pass.UserId,
                InterviewId = interview?.Id,
                StudentName = pass.User.FullName,
                StudentEmail = pass.User.Email,
                AvatarUrl = pass.User.AvatarUrl,
                Headline = pass.Headline ?? aiCv?.Headline,
                AssessedLevel = interview?.AssessedLevel,
                OverallScore = overallScore,
                TechnicalDepthScore = interview?.TechnicalDepthScore,
                PracticalThinkingScore = interview?.PracticalThinkingScore,
                CommunicationScore = interview?.CommunicationScore,
                ExperienceLevel = interview?.ExperienceLevel,
                ExperienceVerified = interview?.ExperienceVerified ?? false,
                CourseTitle = interview?.Course?.Title,
                PublicSlug = pass.PublicSlug,
                IsDiscoverableByEmployers = pass.IsDiscoverableByEmployers,
                UploadedCvUrl = pass.UploadedCvUrl,
                UploadedCvFileName = pass.UploadedCvFileName,
                CustomCvNotes = pass.CustomCvNotes,
                Skills = skills,
                MatchedSkills = matchedSkills,
                MissingSkills = missingSkills,
                CvUpdatedAt = pass.CvUpdatedAt ?? pass.UpdatedAt ?? pass.CreatedAt
            });
        }

        var ordered = ranked
            .OrderByDescending(r => r.StrengthScore)
            .ThenByDescending(r => !string.IsNullOrWhiteSpace(r.UploadedCvUrl))
            .ThenByDescending(r => r.OverallScore ?? 0)
            .ToList();

        for (var i = 0; i < ordered.Count; i++)
        {
            ordered[i].Rank = i + 1;
        }

        return ordered;
    }

    private static int GetLevelRank(string? level) => (level ?? string.Empty).Trim().ToLowerInvariant() switch
    {
        "middle" => 4,
        "strong junior" => 3,
        "junior" => 2,
        "starter" => 1,
        _ => 0
    };

    private static UnarHireVacancyDto MapVacancyDto(UnarHireVacancy v) => new()
    {
        Id = v.Id,
        Title = v.Title,
        CompanyName = v.CompanyName,
        Description = v.Description,
        RequiredSkills = DeserializeList<string>(v.RequiredSkillsJson),
        MinLevel = v.MinLevel,
        MinScore = v.MinScore,
        PreferredCourseId = v.PreferredCourseId,
        PreferredCourseTitle = v.PreferredCourse?.Title,
        RequireUploadedCv = v.RequireUploadedCv,
        IsActive = v.IsActive,
        CreatedAt = v.CreatedAt
    };
}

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
                           m.Status == Domain.Enums.OrganizationMemberStatus.Active &&
                           !m.IsDeleted &&
                           (m.ConsumesSeat || m.OrgRole == Domain.Enums.OrganizationRole.OrgAdmin) &&
                           m.Organization != null &&
                           !m.Organization.IsDeleted &&
                           m.Organization.IsActive &&
                           m.Organization.SubscriptionStartAt <= now &&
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

        if (pass == null) return null;
        var verifiedInterviews = await LoadVerifiedInterviewsForUserAsync(userId);
        return MapPassProfileDto(user, pass, verifiedInterviews);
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
            .Take(30)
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
            if (pdfAnalysis.TargetRoles is { Count: > 0 })
                existingAiCv.TargetRoles = pdfAnalysis.TargetRoles
                    .Where(r => !string.IsNullOrWhiteSpace(r))
                    .Select(r => r.Trim())
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .Take(5)
                    .ToList();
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
        public List<string>? TargetRoles { get; set; }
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
                - targetRoles: array of 2-4 specific vacancy/job types in Georgian or English that best fit this candidate (e.g. ["Junior Frontend Developer", "React სტაჟირება", "Web Markup Specialist"])
                Return strict JSON only:
                {
                  "headline": "...",
                  "summary": "...",
                  "experienceLevel": "...",
                  "skills": ["..."],
                  "targetRoles": ["..."]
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
            .Where(p => p.User != null)
            .ToListAsync();

        var userIds = profiles.Select(p => p.UserId).Distinct().ToList();

        // Check completed/certified courses directly from Certificates (independent of UnarHire interviews)
        var certifiedCoursesByUser = await _context.Certificates.AsNoTracking()
            .Where(c => userIds.Contains(c.UserId))
            .Select(c => new { c.UserId, c.CourseId, Title = c.Course != null ? c.Course.Title : string.Empty })
            .ToListAsync();

        var userCourseIds = new Dictionary<Guid, HashSet<Guid>>();
        var userCourseTitles = new Dictionary<Guid, List<string>>();
        foreach (var item in certifiedCoursesByUser)
        {
            if (!userCourseIds.TryGetValue(item.UserId, out var idSet))
            {
                idSet = new HashSet<Guid>();
                userCourseIds[item.UserId] = idSet;
            }
            idSet.Add(item.CourseId);

            if (!string.IsNullOrWhiteSpace(item.Title))
            {
                if (!userCourseTitles.TryGetValue(item.UserId, out var titleList))
                {
                    titleList = new List<string>();
                    userCourseTitles[item.UserId] = titleList;
                }
                if (!titleList.Contains(item.Title, StringComparer.OrdinalIgnoreCase))
                    titleList.Add(item.Title);
            }
        }

        var completedInterviewsList = await _context.UnarHireInterviews.AsNoTracking()
            .Where(i => userIds.Contains(i.UserId) && i.Status == "Completed")
            .ToListAsync();
        var interviewsByUser = completedInterviewsList
            .GroupBy(i => i.UserId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var ranked = new List<UnarHireRankedCandidateDto>();

        foreach (var pass in profiles)
        {
            if (pass.User == null) continue;
            var hasUploadedCv = !string.IsNullOrWhiteSpace(pass.UploadedCvUrl);
            var hasAnyCv = hasUploadedCv || !string.IsNullOrWhiteSpace(pass.CustomCvNotes) || !string.IsNullOrWhiteSpace(pass.AiCvJson);

            if ((onlyWithCv || vacancy.RequireUploadedCv) && !hasUploadedCv)
                continue;
            if (!hasAnyCv)
                continue;
            if (onlyOptIn && !pass.IsDiscoverableByEmployers)
                continue;

            var skills = DeserializeList<string>(pass.SkillsJson);
            var aiCv = !string.IsNullOrWhiteSpace(pass.AiCvJson)
                ? ParseJsonPayload<UnarHireCvDto>(pass.AiCvJson)
                : null;
            userCourseTitles.TryGetValue(pass.UserId, out var completedCourseTitles);
            userCourseIds.TryGetValue(pass.UserId, out var cIds);
            interviewsByUser.TryGetValue(pass.UserId, out var candidateInterviews);
            var relevantInterview = SelectRelevantInterview(vacancy, candidateInterviews);

            var (strengthScore, matchedSkills, missingSkills) = ComputeVacancyMatch(
                vacancy,
                requiredSkills,
                minLevelRank,
                pass,
                aiCv,
                skills,
                cIds,
                completedCourseTitles,
                relevantInterview);

            if (vacancy.MinScore > 0 && strengthScore < vacancy.MinScore)
                continue;

            ranked.Add(new UnarHireRankedCandidateDto
            {
                StrengthScore = strengthScore,
                UserId = pass.UserId,
                StudentName = pass.User.FullName,
                StudentEmail = pass.User.Email,
                AvatarUrl = pass.User.AvatarUrl,
                Headline = pass.Headline ?? aiCv?.Headline,
                ExperienceLevel = aiCv?.ExperienceLevel,
                CourseTitle = completedCourseTitles?.FirstOrDefault(),
                PublicSlug = pass.PublicSlug,
                IsDiscoverableByEmployers = pass.IsDiscoverableByEmployers,
                UploadedCvUrl = NormalizeCvDownloadUrl(pass.UploadedCvUrl),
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
            .ThenByDescending(r => r.MatchedSkills.Count)
            .ThenByDescending(r => r.CvUpdatedAt)
            .ToList();

        for (var i = 0; i < ordered.Count; i++)
        {
            ordered[i].Rank = i + 1;
        }

        return ordered;
    }

    private static int ParseExperienceRankFromCv(string? expLevel, string? notes, string? headline)
    {
        var combined = $"{expLevel} {notes} {headline}".ToLowerInvariant();
        if (combined.Contains("senior") || combined.Contains("5+") || combined.Contains("4+") || combined.Contains("3+"))
            return 5;
        if (combined.Contains("middle") || combined.Contains("2 წ") || combined.Contains("3 წ") || combined.Contains("2+"))
            return 4;
        if (combined.Contains("strong junior") || combined.Contains("1-2 წ"))
            return 3;
        if (combined.Contains("junior") || combined.Contains("6-12") || combined.Contains("1 წ") || combined.Contains("თვე") || combined.Contains("month"))
            return 2;
        if (!string.IsNullOrWhiteSpace(expLevel) || !string.IsNullOrWhiteSpace(notes))
            return 1;
        return 0;
    }

    public async Task<List<UnarHireMatchedVacancyDto>> GetMatchingVacanciesForUserAsync(Guid userId)
    {
        var pass = await _context.UnarPassProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId);
        if (pass == null) return new List<UnarHireMatchedVacancyDto>();

        var vacancies = await _context.UnarHireVacancies.AsNoTracking()
            .Include(v => v.PreferredCourse)
            .Where(v => v.IsActive)
            .OrderByDescending(v => v.CreatedAt)
            .ToListAsync();
        if (vacancies.Count == 0) return new List<UnarHireMatchedVacancyDto>();

        var certifiedCourses = await _context.Certificates.AsNoTracking()
            .Where(c => c.UserId == userId)
            .Select(c => new { c.CourseId, Title = c.Course != null ? c.Course.Title : string.Empty })
            .ToListAsync();
        var userCourseIds = certifiedCourses.Select(c => c.CourseId).ToHashSet();
        var completedCourseTitles = certifiedCourses
            .Select(c => c.Title)
            .Where(t => !string.IsNullOrWhiteSpace(t))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var skills = DeserializeList<string>(pass.SkillsJson);
        var aiCv = !string.IsNullOrWhiteSpace(pass.AiCvJson)
            ? ParseJsonPayload<UnarHireCvDto>(pass.AiCvJson)
            : null;

        var userCompletedInterviews = await _context.UnarHireInterviews.AsNoTracking()
            .Where(i => i.UserId == userId && i.Status == "Completed")
            .ToListAsync();

        var results = new List<UnarHireMatchedVacancyDto>();
        foreach (var v in vacancies)
        {
            var requiredSkills = DeserializeList<string>(v.RequiredSkillsJson);
            var minLevelRank = GetLevelRank(v.MinLevel);
            var relevantInterview = SelectRelevantInterview(v, userCompletedInterviews);
            var (score, matched, missing) = ComputeVacancyMatch(
                v,
                requiredSkills,
                minLevelRank,
                pass,
                aiCv,
                skills,
                userCourseIds,
                completedCourseTitles,
                relevantInterview);

            results.Add(new UnarHireMatchedVacancyDto
            {
                VacancyId = v.Id,
                Title = v.Title,
                CompanyName = v.CompanyName,
                MinLevel = v.MinLevel,
                Description = v.Description,
                PreferredCourseTitle = v.PreferredCourse?.Title,
                MatchScore = score,
                MatchedSkills = matched,
                MissingSkills = missing
            });
        }

        return results
            .OrderByDescending(r => r.MatchScore)
            .ThenByDescending(r => r.MatchedSkills.Count)
            .ToList();
    }

    private static UnarHireInterview? SelectRelevantInterview(
        UnarHireVacancy vacancy,
        List<UnarHireInterview>? interviews)
    {
        if (interviews == null || interviews.Count == 0)
            return null;

        if (vacancy.PreferredCourseId.HasValue)
        {
            var exact = interviews
                .Where(i => i.CourseId == vacancy.PreferredCourseId.Value)
                .OrderByDescending(i => i.OverallScore)
                .ThenByDescending(i => i.CompletedAt ?? i.CreatedAt)
                .FirstOrDefault();
            if (exact != null)
                return exact;
        }

        return interviews
            .OrderByDescending(i => i.OverallScore)
            .ThenByDescending(i => i.CompletedAt ?? i.CreatedAt)
            .FirstOrDefault();
    }

    private static (int Score, List<string> MatchedSkills, List<string> MissingSkills) ComputeVacancyMatch(
        UnarHireVacancy vacancy,
        List<string> requiredSkills,
        int minLevelRank,
        UnarPassProfile pass,
        UnarHireCvDto? aiCv,
        List<string> skills,
        HashSet<Guid>? userCourseIds,
        List<string>? completedCourseTitles,
        UnarHireInterview? relevantInterview = null)
    {
        var hasUploadedCv = !string.IsNullOrWhiteSpace(pass.UploadedCvUrl);
        var searchableCorpus = string.Join(" ", new[]
        {
            pass.Headline ?? string.Empty,
            pass.CustomCvNotes ?? string.Empty,
            pass.UploadedCvFileName ?? string.Empty,
            aiCv?.Headline ?? string.Empty,
            aiCv?.Summary ?? string.Empty,
            aiCv?.ExperienceLevel ?? string.Empty,
            string.Join(" ", aiCv?.VerifiedCourses ?? new List<string>()),
            string.Join(" ", completedCourseTitles ?? new List<string>()),
            string.Join(" ", skills)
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

        // 1) Skill & CV Content Match (0 - 50 pts)
        double skillPts = requiredSkills.Count > 0
            ? (matchedSkills.Count / (double)requiredSkills.Count) * 50.0
            : Math.Min(50.0, skills.Count * 6.0 + (hasUploadedCv ? 15.0 : 0.0));

        // 2) Real Experience Level & Practical Projects (0 - 35 pts)
        var effectiveExpLevel = !string.IsNullOrWhiteSpace(aiCv?.ExperienceLevel)
            ? aiCv!.ExperienceLevel
            : relevantInterview?.ExperienceLevel;
        var candidateExpRank = ParseExperienceRankFromCv(effectiveExpLevel, pass.CustomCvNotes, pass.Headline);
        double expPts = 0.0;
        if (candidateExpRank >= minLevelRank) expPts += 25.0;
        else if (candidateExpRank > 0) expPts += 10.0;
        if (!string.IsNullOrWhiteSpace(pass.CustomCvNotes) || (aiCv?.Summary?.Length ?? 0) >= 30)
            expPts += 10.0;

        // 3) Uploaded CV File & Recency (0 - 10 pts)
        double cvQualityPts = 0.0;
        if (hasUploadedCv) cvQualityPts += 6.0;
        var cvDate = pass.CvUpdatedAt ?? pass.UpdatedAt ?? pass.CreatedAt;
        if ((DateTime.UtcNow - cvDate).TotalDays <= 90) cvQualityPts += 4.0;

        // 4) UnarAi Certificate Bonus (0 - 5 pts, pure tie-breaker / plus)
        double certBonusPts = 0.0;
        if (vacancy.PreferredCourseId.HasValue &&
            userCourseIds != null &&
            userCourseIds.Contains(vacancy.PreferredCourseId.Value))
        {
            certBonusPts = 5.0;
        }
        else if ((completedCourseTitles?.Count ?? 0) > 0)
        {
            certBonusPts = 2.0;
        }

        // 5) Course-Relevant Verified AI Interview Bonus (0 - 10 pts)
        double interviewBonusPts = 0.0;
        if (relevantInterview != null)
        {
            interviewBonusPts = (relevantInterview.OverallScore / 100.0) * 8.0;
            if (vacancy.PreferredCourseId.HasValue && relevantInterview.CourseId == vacancy.PreferredCourseId.Value)
                interviewBonusPts += 2.0;
        }

        var rawScore = (int)Math.Round(skillPts + expPts + cvQualityPts + certBonusPts + interviewBonusPts);
        // Mismatch Cap: if vacancy specifies required skills and candidate matches 0%, cap total at 35
        if (requiredSkills.Count > 0 && matchedSkills.Count == 0)
            rawScore = Math.Min(rawScore, 35);

        return (Math.Clamp(rawScore, 0, 100), matchedSkills, missingSkills);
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

using System.Text.Json;
using Elearning.Application.DTOs;
using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public partial class UnarHireService
{
    public async Task<UnarPassProfileDto> UpdatePassOptInAsync(Guid userId, UpdateUnarPassOptInDto dto)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new UnauthorizedAccessException("მომხმარებელი ვერ მოიძებნა.");

        var pass = await _context.UnarPassProfiles
            .Include(p => p.LatestInterview)
                .ThenInclude(i => i!.Course)
            .FirstOrDefaultAsync(p => p.UserId == userId);

        if (pass == null)
        {
            pass = new UnarPassProfile
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                PublicSlug = GeneratePublicSlug(user.FullName, user.Id),
                IsDiscoverableByEmployers = dto.IsDiscoverableByEmployers,
                Headline = dto.Headline?.Trim()
            };
            _context.UnarPassProfiles.Add(pass);
        }
        else
        {
            pass.IsDiscoverableByEmployers = dto.IsDiscoverableByEmployers;
            if (dto.Headline != null)
            {
                pass.Headline = string.IsNullOrWhiteSpace(dto.Headline) ? null : dto.Headline.Trim();
            }
        }

        await _context.SaveChangesAsync();
        return MapPassProfileDto(user, pass);
    }

    public async Task<UnarPassProfileDto> GetPublicPassAsync(string slug, Guid? viewerUserId = null, bool viewerIsAdmin = false)
    {
        var cleanSlug = (slug ?? string.Empty).Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(cleanSlug))
            throw new KeyNotFoundException("UnarPass პროფილი ვერ მოიძებნა.");

        var pass = await _context.UnarPassProfiles.AsNoTracking()
            .Include(p => p.User)
            .Include(p => p.LatestInterview)
                .ThenInclude(i => i!.Course)
            .FirstOrDefaultAsync(p => p.PublicSlug.ToLower() == cleanSlug)
            ?? throw new KeyNotFoundException("UnarPass პროფილი ვერ მოიძებნა.");

        var isOwner = viewerUserId.HasValue && pass.UserId == viewerUserId.Value;
        if (!pass.IsDiscoverableByEmployers && !isOwner && !viewerIsAdmin)
        {
            throw new KeyNotFoundException("ეს UnarPass პროფილი დახურულია და მხოლოდ მფლობელის თანხმობის შემდეგ გაიხსნება.");
        }

        var verifiedInterviews = await LoadVerifiedInterviewsForUserAsync(pass.UserId);
        return MapPassProfileDto(pass.User!, pass, verifiedInterviews);
    }

    public async Task<(bool Found, bool Allowed, string? DownloadFileName)> ResolveAuthorizedCvFileAsync(
        string fileName,
        Guid? viewerUserId = null,
        bool viewerIsAdmin = false)
    {
        var cleanName = Path.GetFileName((fileName ?? string.Empty).Trim());
        if (string.IsNullOrWhiteSpace(cleanName))
            return (false, false, null);

        var protectedSuffix = $"/api/hire/pass/cv/{cleanName}";
        var legacySuffix = $"/uploads/cv/{cleanName}";

        var pass = await _context.UnarPassProfiles.AsNoTracking()
            .Where(p => p.UploadedCvUrl != null && (p.UploadedCvUrl == protectedSuffix || p.UploadedCvUrl == legacySuffix))
            .Select(p => new { p.UserId, p.IsDiscoverableByEmployers, p.UploadedCvFileName })
            .FirstOrDefaultAsync();

        if (pass == null)
            return (false, false, null);

        var isOwner = viewerUserId.HasValue && pass.UserId == viewerUserId.Value;
        var allowed = isOwner || viewerIsAdmin || pass.IsDiscoverableByEmployers;
        return (true, allowed, string.IsNullOrWhiteSpace(pass.UploadedCvFileName) ? cleanName : pass.UploadedCvFileName);
    }

    private async Task UpsertUnarPassProfileAsync(
        User user,
        Course course,
        UnarHireInterview interview,
        ScoringPayload parsed)
    {
        var completedCourses = await _context.Certificates.AsNoTracking()
            .Include(c => c.Course)
            .Where(c => c.UserId == user.Id)
            .Select(c => c.Course!.Title)
            .Distinct()
            .ToListAsync();
        if (!completedCourses.Contains(course.Title))
            completedCourses.Insert(0, course.Title);

        var projects = await _context.StudentCourseProjects.AsNoTracking()
            .Where(p => p.UserId == user.Id)
            .Select(p => p.ProjectTitle)
            .Take(5)
            .ToListAsync();

        var skills = (parsed.Skills ?? new List<string>()).Where(s => !string.IsNullOrWhiteSpace(s)).Distinct().Take(12).ToList();
        if (skills.Count == 0 && !string.IsNullOrWhiteSpace(course.Category?.Name))
            skills.Add(course.Category.Name);

        var pass = await _context.UnarPassProfiles.FirstOrDefaultAsync(p => p.UserId == user.Id);
        var existingSkills = DeserializeList<string>(pass?.SkillsJson);
        var mergedSkills = existingSkills
            .Concat(skills)
            .Select(s => s.Trim())
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(30)
            .ToList();

        var existingAiCv = !string.IsNullOrWhiteSpace(pass?.AiCvJson)
            ? ParseJsonPayload<UnarHireCvDto>(pass.AiCvJson)
            : null;

        var cvDto = new UnarHireCvDto
        {
            FullName = user.FullName,
            Headline = !string.IsNullOrWhiteSpace(parsed.CvHeadline)
                ? parsed.CvHeadline.Trim()
                : $"{interview.AssessedLevel} · {course.Title}",
            Summary = !string.IsNullOrWhiteSpace(parsed.CvSummary)
                ? parsed.CvSummary.Trim()
                : interview.Summary ?? string.Empty,
            Skills = mergedSkills,
            VerifiedCourses = completedCourses,
            PracticalProjects = projects,
            TargetRoles = existingAiCv?.TargetRoles ?? new List<string>(),
            AssessedLevel = interview.AssessedLevel,
            VerifiedScore = interview.OverallScore,
            ExperienceLevel = interview.ExperienceLevel,
            ExperienceSummary = interview.ExperienceSummary,
            ExperienceVerified = interview.ExperienceVerified
        };

        if (pass == null)
        {
            pass = new UnarPassProfile
            {
                Id = Guid.NewGuid(),
                UserId = user.Id,
                PublicSlug = GeneratePublicSlug(user.FullName, user.Id),
                LatestInterviewId = interview.Id,
                Headline = cvDto.Headline,
                SkillsJson = JsonSerializer.Serialize(mergedSkills, JsonOptions),
                AiCvJson = JsonSerializer.Serialize(cvDto, JsonOptions),
                IsDiscoverableByEmployers = false // Strict opt-in by default
            };
            _context.UnarPassProfiles.Add(pass);
        }
        else
        {
            pass.LatestInterviewId = interview.Id;
            if (string.IsNullOrWhiteSpace(pass.Headline))
                pass.Headline = cvDto.Headline;
            pass.SkillsJson = JsonSerializer.Serialize(mergedSkills, JsonOptions);
            pass.AiCvJson = JsonSerializer.Serialize(cvDto, JsonOptions);
        }
    }

    public async Task<List<UnarHireAdminCandidateDto>> GetAdminCandidatesAsync(
        Guid? courseId = null,
        int? minScore = null,
        string? level = null,
        bool? onlyOptIn = null,
        string? search = null)
    {
        var query = _context.UnarHireInterviews.AsNoTracking()
            .Include(i => i.User)
            .Include(i => i.Course)
            .Where(i => i.Status == "Completed" && !i.IsPracticeMode);

        if (courseId.HasValue && courseId.Value != Guid.Empty)
            query = query.Where(i => i.CourseId == courseId.Value);

        if (minScore.HasValue && minScore.Value > 0)
            query = query.Where(i => i.OverallScore >= minScore.Value);

        if (!string.IsNullOrWhiteSpace(level))
        {
            var normalizedLevel = level.Trim();
            query = query.Where(i => i.AssessedLevel == normalizedLevel);
        }

        var completed = await query
            .OrderByDescending(i => i.OverallScore)
            .ThenByDescending(i => i.CompletedAt ?? i.CreatedAt)
            .ToListAsync();

        // Keep highest-scoring interview per (UserId, CourseId)
        var bestPerPair = completed
            .GroupBy(i => new { i.UserId, i.CourseId })
            .Select(g => g
                .OrderByDescending(x => x.OverallScore)
                .ThenByDescending(x => x.CompletedAt ?? x.CreatedAt)
                .First())
            .ToList();

        var userIds = bestPerPair.Select(i => i.UserId).Distinct().ToList();
        var passes = await _context.UnarPassProfiles.AsNoTracking()
            .Where(p => userIds.Contains(p.UserId))
            .ToDictionaryAsync(p => p.UserId);

        var needle = (search ?? string.Empty).Trim();
        var results = new List<UnarHireAdminCandidateDto>();

        foreach (var interview in bestPerPair)
        {
            passes.TryGetValue(interview.UserId, out var pass);
            var isOptIn = pass?.IsDiscoverableByEmployers ?? false;
            if (onlyOptIn == true && !isOptIn)
                continue;

            var skills = DeserializeList<string>(pass?.SkillsJson);
            var dto = new UnarHireAdminCandidateDto
            {
                InterviewId = interview.Id,
                UserId = interview.UserId,
                StudentName = interview.User?.FullName ?? "სტუდენტი",
                StudentEmail = interview.User?.Email ?? string.Empty,
                AvatarUrl = interview.User?.AvatarUrl,
                CourseId = interview.CourseId,
                CourseTitle = interview.Course?.Title ?? "კურსი",
                Language = interview.Language,
                AssessedLevel = interview.AssessedLevel,
                OverallScore = interview.OverallScore,
                TechnicalDepthScore = interview.TechnicalDepthScore,
                PracticalThinkingScore = interview.PracticalThinkingScore,
                CommunicationScore = interview.CommunicationScore,
                ExperienceLevel = interview.ExperienceLevel,
                ExperienceSummary = interview.ExperienceSummary,
                ExperienceVerified = interview.ExperienceVerified,
                DurationSeconds = interview.DurationSeconds,
                TabSwitchCount = interview.TabSwitchCount,
                LongPauseCount = interview.LongPauseCount,
                Summary = interview.Summary,
                Skills = skills,
                Transcript = DeserializeTranscript(interview.TranscriptJson),
                PublicSlug = pass?.PublicSlug,
                IsDiscoverableByEmployers = isOptIn,
                Headline = pass?.Headline,
                UploadedCvUrl = NormalizeCvDownloadUrl(pass?.UploadedCvUrl),
                UploadedCvFileName = pass?.UploadedCvFileName,
                CustomCvNotes = pass?.CustomCvNotes,
                CompletedAt = interview.CompletedAt ?? interview.CreatedAt
            };

            if (!string.IsNullOrEmpty(needle))
            {
                var matches =
                    dto.StudentName.Contains(needle, StringComparison.OrdinalIgnoreCase) ||
                    dto.StudentEmail.Contains(needle, StringComparison.OrdinalIgnoreCase) ||
                    dto.CourseTitle.Contains(needle, StringComparison.OrdinalIgnoreCase) ||
                    (dto.ExperienceLevel?.Contains(needle, StringComparison.OrdinalIgnoreCase) ?? false) ||
                    (dto.Headline?.Contains(needle, StringComparison.OrdinalIgnoreCase) ?? false) ||
                    dto.Skills.Any(s => s.Contains(needle, StringComparison.OrdinalIgnoreCase));
                if (!matches)
                    continue;
            }

            results.Add(dto);
        }

        return results
            .OrderByDescending(r => r.OverallScore)
            .ThenByDescending(r => r.CompletedAt)
            .ToList();
    }

    private async Task<List<UnarPassVerifiedInterviewDto>> LoadVerifiedInterviewsForUserAsync(Guid userId)
    {
        var completed = await _context.UnarHireInterviews.AsNoTracking()
            .Include(i => i.Course)
            .Where(i => i.UserId == userId && i.Status == "Completed" && !i.IsPracticeMode)
            .ToListAsync();

        return completed
            .GroupBy(i => i.CourseId)
            .Select(g => g
                .OrderByDescending(x => x.OverallScore)
                .ThenByDescending(x => x.CompletedAt ?? x.CreatedAt)
                .First())
            .OrderByDescending(i => i.OverallScore)
            .ThenByDescending(i => i.CompletedAt ?? i.CreatedAt)
            .Select(i => new UnarPassVerifiedInterviewDto
            {
                InterviewId = i.Id,
                CourseId = i.CourseId,
                CourseTitle = i.Course?.Title ?? "კურსი",
                AssessedLevel = i.AssessedLevel ?? string.Empty,
                OverallScore = i.OverallScore,
                TechnicalDepthScore = i.TechnicalDepthScore,
                PracticalThinkingScore = i.PracticalThinkingScore,
                CommunicationScore = i.CommunicationScore,
                ExperienceLevel = i.ExperienceLevel,
                CompletedAt = i.CompletedAt ?? i.CreatedAt
            })
            .ToList();
    }

    private static UnarPassProfileDto MapPassProfileDto(
        User user,
        UnarPassProfile p,
        List<UnarPassVerifiedInterviewDto>? verifiedInterviews = null) => new()
    {
        Id = p.Id,
        PublicSlug = p.PublicSlug,
        StudentName = user.FullName,
        AvatarUrl = user.AvatarUrl,
        Headline = p.Headline,
        IsDiscoverableByEmployers = p.IsDiscoverableByEmployers,
        AssessedLevel = p.LatestInterview?.AssessedLevel,
        VerifiedScore = p.LatestInterview?.OverallScore,
        TechnicalDepthScore = p.LatestInterview?.TechnicalDepthScore,
        PracticalThinkingScore = p.LatestInterview?.PracticalThinkingScore,
        CommunicationScore = p.LatestInterview?.CommunicationScore,
        ExperienceLevel = p.LatestInterview?.ExperienceLevel,
        ExperienceSummary = p.LatestInterview?.ExperienceSummary,
        ExperienceVerified = p.LatestInterview?.ExperienceVerified ?? false,
        VerifiedCourseTitle = p.LatestInterview?.Course?.Title,
        Skills = DeserializeList<string>(p.SkillsJson),
        VerifiedInterviews = verifiedInterviews ?? new List<UnarPassVerifiedInterviewDto>(),
        AiCv = !string.IsNullOrWhiteSpace(p.AiCvJson)
            ? ParseJsonPayload<UnarHireCvDto>(p.AiCvJson)
            : null,
        UploadedCvUrl = NormalizeCvDownloadUrl(p.UploadedCvUrl),
        UploadedCvFileName = p.UploadedCvFileName,
        CustomCvNotes = p.CustomCvNotes,
        CvUpdatedAt = p.CvUpdatedAt,
        UpdatedAt = p.UpdatedAt ?? p.CreatedAt
    };

    private static string? NormalizeCvDownloadUrl(string? rawUrl)
    {
        if (string.IsNullOrWhiteSpace(rawUrl))
            return null;

        var trimmed = rawUrl.Trim();
        if (trimmed.StartsWith("/uploads/cv/", StringComparison.OrdinalIgnoreCase))
        {
            var fileName = Path.GetFileName(trimmed);
            if (!string.IsNullOrWhiteSpace(fileName))
                return $"/api/hire/pass/cv/{fileName}";
        }

        return trimmed;
    }
}

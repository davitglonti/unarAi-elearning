using System.Text.Json;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

public class InstructorMediaService : IInstructorMediaService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly ElearningDbContext _context;
    private readonly IBunnyStreamService _bunnyService;
    private readonly IInstructorMediaAnalysisQueue _queue;

    public InstructorMediaService(
        ElearningDbContext context,
        IBunnyStreamService bunnyService,
        IInstructorMediaAnalysisQueue queue)
    {
        _context = context;
        _bunnyService = bunnyService;
        _queue = queue;
    }

    public async Task<CheckMediaHashResponseDto> CheckHashAsync(Guid instructorId, CheckMediaHashRequestDto dto)
    {
        var hash = (dto.FileHash ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(hash))
            return new CheckMediaHashResponseDto { Found = false };

        var existing = await _context.InstructorMediaAssets
            .AsNoTracking()
            .Where(a => a.InstructorId == instructorId
                        && a.FileHash == hash
                        && !string.IsNullOrWhiteSpace(a.VideoUrl)
                        && a.AnalysisStatus != "Uploading")
            .OrderByDescending(a => a.AnalysisStatus == "Ready")
            .ThenByDescending(a => a.CreatedAt)
            .FirstOrDefaultAsync();

        if (existing == null)
            return new CheckMediaHashResponseDto { Found = false };

        return new CheckMediaHashResponseDto
        {
            Found = true,
            Asset = MapDto(existing)
        };
    }

    public async Task<InitTusUploadResponseDto> InitTusUploadAsync(Guid instructorId, InitTusUploadRequestDto dto)
    {
        var hash = (dto.FileHash ?? string.Empty).Trim();
        var fileName = string.IsNullOrWhiteSpace(dto.OriginalFileName) ? "video.mp4" : dto.OriginalFileName.Trim();

        // 1. Fingerprint deduplication: reuse existing completed upload with 0 Bunny & 0 AI cost
        if (!string.IsNullOrWhiteSpace(hash))
        {
            var existing = await _context.InstructorMediaAssets
                .Where(a => a.InstructorId == instructorId
                            && a.FileHash == hash
                            && !string.IsNullOrWhiteSpace(a.VideoUrl)
                            && a.AnalysisStatus != "Uploading")
                .OrderByDescending(a => a.AnalysisStatus == "Ready")
                .ThenByDescending(a => a.CreatedAt)
                .FirstOrDefaultAsync();

            if (existing != null)
            {
                // If instructor previously skipped AI quiz and now wants AI quiz, re-queue only if missing
                if (dto.GenerateAiQuiz && existing.AnalysisStatus == "Ready" && !existing.GenerateAiQuiz)
                {
                    var parsed = TryDeserializeAnalysis(existing.AiAnalysisJson);
                    if (parsed?.GeneratedQuiz?.Questions == null || parsed.GeneratedQuiz.Questions.Count == 0)
                    {
                        existing.GenerateAiQuiz = true;
                        existing.AnalysisStatus = "Queued";
                        existing.AiAnalysisJson = null;
                        await _context.SaveChangesAsync();
                        await _queue.EnqueueAsync(existing.Id);
                    }
                }

                return new InitTusUploadResponseDto
                {
                    Deduplicated = true,
                    Asset = MapDto(existing),
                    Tus = null
                };
            }
        }

        // 2. Create Bunny Stream TUS direct upload session
        var tus = await _bunnyService.CreateTusUploadSessionAsync(fileName);

        var asset = new InstructorMediaAsset
        {
            InstructorId = instructorId,
            FileHash = string.IsNullOrWhiteSpace(hash) ? $"nohash-{Guid.NewGuid():N}" : hash,
            OriginalFileName = fileName,
            FileSizeBytes = Math.Max(0, dto.FileSizeBytes),
            DurationMinutes = Math.Max(0, dto.DurationMinutes),
            BunnyVideoId = tus.IsBunnyConfigured ? tus.VideoId : null,
            VideoUrl = tus.IsBunnyConfigured ? tus.EmbedUrl : string.Empty,
            AnalysisStatus = "Uploading",
            GenerateAiQuiz = dto.GenerateAiQuiz
        };

        _context.InstructorMediaAssets.Add(asset);
        await _context.SaveChangesAsync();

        return new InitTusUploadResponseDto
        {
            Deduplicated = false,
            Asset = MapDto(asset),
            Tus = tus
        };
    }

    public async Task<InstructorMediaAssetDto> CompleteUploadAsync(Guid instructorId, Guid assetId, CompleteMediaUploadRequestDto dto)
    {
        var asset = await _context.InstructorMediaAssets
            .FirstOrDefaultAsync(a => a.Id == assetId && a.InstructorId == instructorId)
            ?? throw new KeyNotFoundException("ვიდეო ჩანაწერი ვერ მოიძებნა.");

        if (!string.IsNullOrWhiteSpace(dto.VideoUrl))
            asset.VideoUrl = dto.VideoUrl.Trim();
        if (dto.DurationMinutes > 0)
            asset.DurationMinutes = dto.DurationMinutes;
        if (dto.GenerateAiQuiz.HasValue)
            asset.GenerateAiQuiz = dto.GenerateAiQuiz.Value;

        if (string.IsNullOrWhiteSpace(asset.VideoUrl))
            throw new InvalidOperationException("ვიდეოს მისამართი ცარიელია.");

        if (asset.AnalysisStatus != "Ready")
        {
            asset.AnalysisStatus = "Queued";
            asset.ErrorMessage = null;
            await _context.SaveChangesAsync();
            await _queue.EnqueueAsync(asset.Id);
        }
        else
        {
            await _context.SaveChangesAsync();
        }

        return MapDto(asset);
    }

    public async Task<InstructorMediaAssetDto> RegisterUploadedAsync(Guid instructorId, RegisterUploadedMediaRequestDto dto)
    {
        var videoUrl = (dto.VideoUrl ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(videoUrl))
            throw new ArgumentException("ვიდეოს მისამართი სავალდებულოა.");

        var hash = string.IsNullOrWhiteSpace(dto.FileHash) ? $"url-{Guid.NewGuid():N}" : dto.FileHash.Trim();

        var existing = await _context.InstructorMediaAssets
            .FirstOrDefaultAsync(a => a.InstructorId == instructorId && a.FileHash == hash && a.AnalysisStatus != "Uploading");

        if (existing != null)
            return MapDto(existing);

        var asset = new InstructorMediaAsset
        {
            InstructorId = instructorId,
            FileHash = hash,
            OriginalFileName = string.IsNullOrWhiteSpace(dto.OriginalFileName) ? "video.mp4" : dto.OriginalFileName.Trim(),
            FileSizeBytes = Math.Max(0, dto.FileSizeBytes),
            DurationMinutes = Math.Max(0, dto.DurationMinutes),
            BunnyVideoId = dto.BunnyVideoId?.Trim(),
            VideoUrl = videoUrl,
            AnalysisStatus = "Queued",
            GenerateAiQuiz = dto.GenerateAiQuiz
        };

        _context.InstructorMediaAssets.Add(asset);
        await _context.SaveChangesAsync();
        await _queue.EnqueueAsync(asset.Id);

        return MapDto(asset);
    }

    public async Task<List<InstructorMediaAssetDto>> GetMyAssetsAsync(Guid instructorId, int limit = 50)
    {
        var safeLimit = Math.Clamp(limit, 1, 150);
        var assets = await _context.InstructorMediaAssets
            .AsNoTracking()
            .Where(a => a.InstructorId == instructorId && !string.IsNullOrWhiteSpace(a.VideoUrl) && a.AnalysisStatus != "Uploading")
            .OrderByDescending(a => a.CreatedAt)
            .Take(safeLimit)
            .ToListAsync();

        return assets.Select(MapDto).ToList();
    }

    public async Task<InstructorMediaAssetDto?> GetAssetByIdAsync(Guid instructorId, Guid assetId, bool isAdmin = false)
    {
        var asset = await _context.InstructorMediaAssets
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == assetId && (isAdmin || a.InstructorId == instructorId));

        return asset == null ? null : MapDto(asset);
    }

    public async Task<InstructorMediaAssetDto> RetryAnalysisAsync(Guid instructorId, Guid assetId, RetryMediaAnalysisRequestDto dto, bool isAdmin = false)
    {
        var asset = await _context.InstructorMediaAssets
            .FirstOrDefaultAsync(a => a.Id == assetId && (isAdmin || a.InstructorId == instructorId))
            ?? throw new KeyNotFoundException("ვიდეო ჩანაწერი ვერ მოიძებნა.");

        if (string.IsNullOrWhiteSpace(asset.VideoUrl))
            throw new InvalidOperationException("ვიდეოს ატვირთვა ჯერ არ დასრულებულა.");

        asset.GenerateAiQuiz = dto.GenerateAiQuiz;
        asset.AnalysisStatus = "Queued";
        asset.AiAnalysisJson = null;
        asset.ErrorMessage = null;
        await _context.SaveChangesAsync();
        await _queue.EnqueueAsync(asset.Id);

        return MapDto(asset);
    }

    private static LessonAiAnalysisDto? TryDeserializeAnalysis(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            return JsonSerializer.Deserialize<LessonAiAnalysisDto>(json, JsonOptions);
        }
        catch
        {
            return null;
        }
    }

    private static InstructorMediaAssetDto MapDto(InstructorMediaAsset a) => new()
    {
        Id = a.Id,
        FileHash = a.FileHash,
        OriginalFileName = a.OriginalFileName,
        FileSizeBytes = a.FileSizeBytes,
        DurationMinutes = a.DurationMinutes,
        BunnyVideoId = a.BunnyVideoId,
        VideoUrl = a.VideoUrl,
        AnalysisStatus = a.AnalysisStatus,
        GenerateAiQuiz = a.GenerateAiQuiz,
        SuggestedTitle = a.SuggestedTitle,
        SuggestedDescription = a.SuggestedDescription,
        Analysis = TryDeserializeAnalysis(a.AiAnalysisJson),
        ErrorMessage = a.ErrorMessage,
        CreatedAt = a.CreatedAt,
        AnalyzedAt = a.AnalyzedAt
    };
}

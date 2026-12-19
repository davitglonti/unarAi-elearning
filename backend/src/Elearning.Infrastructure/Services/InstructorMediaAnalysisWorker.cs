using System.Text.Json;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// BackgroundService that processes uploaded instructor video assets asynchronously via Channel&lt;Guid&gt;.
/// Persists AI analysis (title, description, transcript, and optional 20-30 quiz bank) directly to PostgreSQL
/// so results survive browser disconnects and are never recomputed twice.
/// </summary>
public class InstructorMediaAnalysisWorker : BackgroundService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly IInstructorMediaAnalysisQueue _queue;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<InstructorMediaAnalysisWorker> _logger;

    public InstructorMediaAnalysisWorker(
        IInstructorMediaAnalysisQueue queue,
        IServiceScopeFactory scopeFactory,
        ILogger<InstructorMediaAnalysisWorker> logger)
    {
        _queue = queue;
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Recover any assets left in Queued/Analyzing across server restarts
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(3), stoppingToken);
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ElearningDbContext>();
            var pendingIds = await db.InstructorMediaAssets
                .AsNoTracking()
                .Where(a => a.AnalysisStatus == "Queued" || a.AnalysisStatus == "Analyzing")
                .OrderBy(a => a.CreatedAt)
                .Select(a => a.Id)
                .ToListAsync(stoppingToken);

            foreach (var id in pendingIds)
            {
                await _queue.EnqueueAsync(id, stoppingToken);
            }
        }
        catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
        {
            _logger.LogWarning(ex, "[MediaAnalysisWorker] Startup recovery scan skipped.");
        }

        await foreach (var assetId in _queue.ReadAllAsync(stoppingToken))
        {
            try
            {
                await ProcessAssetAsync(assetId, stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                _logger.LogError(ex, "[MediaAnalysisWorker] Unhandled error processing asset {AssetId}", assetId);
            }
        }
    }

    private async Task ProcessAssetAsync(Guid assetId, CancellationToken ct)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ElearningDbContext>();
        var aiService = scope.ServiceProvider.GetRequiredService<IAiAssistantService>();

        var asset = await db.InstructorMediaAssets.FirstOrDefaultAsync(a => a.Id == assetId, ct);
        if (asset == null || string.IsNullOrWhiteSpace(asset.VideoUrl))
            return;

        if (asset.AnalysisStatus == "Ready" && !string.IsNullOrWhiteSpace(asset.AiAnalysisJson))
            return;

        // Deduplicate concurrent identical uploads: if another asset with same InstructorId + FileHash is already Ready, copy it (0 AI tokens!)
        if (!string.IsNullOrWhiteSpace(asset.FileHash) && !asset.FileHash.StartsWith("nohash-"))
        {
            var readySibling = await db.InstructorMediaAssets
                .AsNoTracking()
                .Where(a => a.Id != asset.Id
                            && a.InstructorId == asset.InstructorId
                            && a.FileHash == asset.FileHash
                            && a.AnalysisStatus == "Ready"
                            && !string.IsNullOrWhiteSpace(a.AiAnalysisJson)
                            && (!asset.GenerateAiQuiz || a.GenerateAiQuiz))
                .OrderByDescending(a => a.AnalyzedAt)
                .FirstOrDefaultAsync(ct);

            if (readySibling != null)
            {
                asset.SuggestedTitle = readySibling.SuggestedTitle;
                asset.SuggestedDescription = readySibling.SuggestedDescription;
                asset.AiAnalysisJson = readySibling.AiAnalysisJson;
                asset.AnalysisStatus = "Ready";
                asset.AnalyzedAt = DateTime.UtcNow;
                asset.ErrorMessage = null;
                await db.SaveChangesAsync(ct);
                return;
            }
        }

        asset.AnalysisStatus = "Analyzing";
        asset.ErrorMessage = null;
        await db.SaveChangesAsync(ct);

        // Retry loop handles Bunny Stream post-TUS transcoding delay (up to ~60s)
        var maxAttempts = !string.IsNullOrWhiteSpace(asset.BunnyVideoId) ? 5 : 2;
        Exception? lastErr = null;

        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            try
            {
                var result = await aiService.AnalyzeVideoUrlAsync(
                    asset.InstructorId,
                    new ExtractVideoUrlRequestDto
                    {
                        VideoUrl = asset.VideoUrl,
                        LessonTitle = asset.SuggestedTitle,
                        DurationMinutes = asset.DurationMinutes > 0 ? asset.DurationMinutes : 10,
                        GenerateQuizBank = asset.GenerateAiQuiz
                    });

                asset.SuggestedTitle = result.SuggestedTitle;
                asset.SuggestedDescription = result.SuggestedDescription ?? result.Summary;
                asset.AiAnalysisJson = JsonSerializer.Serialize(result, JsonOptions);
                asset.AnalysisStatus = "Ready";
                asset.AnalyzedAt = DateTime.UtcNow;
                asset.ErrorMessage = null;
                await db.SaveChangesAsync(ct);
                return;
            }
            catch (Exception ex) when (!ct.IsCancellationRequested)
            {
                lastErr = ex;
                _logger.LogWarning(
                    ex,
                    "[MediaAnalysisWorker] Attempt {Attempt}/{Max} failed for asset {AssetId}",
                    attempt,
                    maxAttempts,
                    assetId);

                if (attempt < maxAttempts)
                {
                    await Task.Delay(TimeSpan.FromSeconds(attempt * 5), ct);
                }
            }
        }

        asset.AnalysisStatus = "Failed";
        asset.ErrorMessage = lastErr?.Message ?? "AI ანალიზი ვერ დასრულდა.";
        await db.SaveChangesAsync(ct);
    }
}

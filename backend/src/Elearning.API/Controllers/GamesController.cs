using System.Text.Json;
using Elearning.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Elearning.API.Controllers;

/// <summary>
/// Endpoints serving database-backed endless mini-game question pools for Blitz and Smart Practice.
/// </summary>
public class GamesController : BaseApiController
{
    private readonly ElearningDbContext _context;

    public GamesController(ElearningDbContext context)
    {
        _context = context;
    }

    public sealed class BlitzQuestionDto
    {
        public Guid Id { get; set; }
        public string Category { get; set; } = "general";
        public string Difficulty { get; set; } = "beginner";
        public string Badge { get; set; } = "ზოგადი";
        public string Question { get; set; } = string.Empty;
        public List<string> Options { get; set; } = [];
        public int CorrectIndex { get; set; }
        public string Explanation { get; set; } = string.Empty;
    }

    public sealed class BlitzQuestionsResponseDto
    {
        public List<BlitzQuestionDto> Questions { get; set; } = [];
        public int TotalInPool { get; set; }
        public int RemainingUnseen { get; set; }
        public bool PoolReset { get; set; }
    }

    /// <summary>
    /// Returns a randomized batch of active questions from GeneralQuizQuestions.
    /// Excludes already-seen IDs and seamlessly wraps around when the entire pool has been played.
    /// </summary>
    [AllowAnonymous]
    [HttpGet("blitz/questions")]
    [ProducesResponseType(typeof(BlitzQuestionsResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBlitzQuestions(
        [FromQuery] int count = 15,
        [FromQuery] string? category = null,
        [FromQuery] string? difficulty = null,
        [FromQuery] string? excludeIds = null)
    {
        var safeCount = Math.Clamp(count, 1, 40);
        var normalizedCategory =
            string.IsNullOrWhiteSpace(category) ||
            string.Equals(category.Trim(), "all", StringComparison.OrdinalIgnoreCase)
                ? null
                : category.Trim().ToLowerInvariant();
        var normalizedDifficulty = string.IsNullOrWhiteSpace(difficulty)
            ? null
            : difficulty.Trim().ToLowerInvariant();

        var excludedSet = new HashSet<Guid>();
        if (!string.IsNullOrWhiteSpace(excludeIds))
        {
            foreach (var part in excludeIds.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                if (Guid.TryParse(part, out var id))
                    excludedSet.Add(id);
            }
        }

        var allActive = await _context.GeneralQuizQuestions
            .AsNoTracking()
            .Where(q => q.IsActive)
            .ToListAsync();

        var totalInPool = allActive.Count;
        if (totalInPool == 0)
        {
            return Ok(new BlitzQuestionsResponseDto
            {
                Questions = [],
                TotalInPool = 0,
                RemainingUnseen = 0,
                PoolReset = false,
            });
        }

        var unseen = allActive.Where(q => !excludedSet.Contains(q.Id)).ToList();
        var poolReset = false;
        if (unseen.Count == 0)
        {
            unseen = allActive;
            poolReset = true;
        }

        // Prioritize matching category & difficulty first, then mix in general/trivia/other categories
        var rng = Random.Shared;
        var ranked = unseen
            .Select(q =>
            {
                var catMatch = normalizedCategory != null && q.Category == normalizedCategory;
                var generalMatch =
                    q.Category is "general" or "flags" or "georgia_history" or "geography" or "logic" or "science" or "history";
                var diffMatch = normalizedDifficulty != null && q.Difficulty == normalizedDifficulty;

                var tier = (catMatch && diffMatch) ? 0
                    : catMatch ? 1
                    : (generalMatch && diffMatch) ? 2
                    : diffMatch ? 3
                    : generalMatch ? 4
                    : 5;

                return new { Item = q, Tier = tier, Rand = rng.Next() };
            })
            .OrderBy(x => x.Tier)
            .ThenBy(x => x.Rand)
            .Take(safeCount)
            .Select(x => x.Item)
            .ToList();

        var dtos = new List<BlitzQuestionDto>(ranked.Count);
        foreach (var q in ranked)
        {
            string[] rawOptions;
            try
            {
                rawOptions = JsonSerializer.Deserialize<string[]>(q.OptionsJson) ?? [];
            }
            catch
            {
                rawOptions = [];
            }

            if (rawOptions.Length < 2)
                continue;

            var indexed = rawOptions
                .Select((text, idx) => new { Text = text, IsCorrect = idx == q.CorrectOptionIndex, Rand = rng.Next() })
                .OrderBy(x => x.Rand)
                .ToList();

            var correctIdx = indexed.FindIndex(x => x.IsCorrect);
            if (correctIdx < 0) correctIdx = 0;

            dtos.Add(new BlitzQuestionDto
            {
                Id = q.Id,
                Category = q.Category,
                Difficulty = q.Difficulty,
                Badge = q.Badge,
                Question = q.QuestionText,
                Options = indexed.Select(x => x.Text).ToList(),
                CorrectIndex = correctIdx,
                Explanation = q.Explanation,
            });
        }

        var remainingUnseen = poolReset
            ? Math.Max(0, totalInPool - dtos.Count)
            : Math.Max(0, unseen.Count - dtos.Count);

        return Ok(new BlitzQuestionsResponseDto
        {
            Questions = dtos,
            TotalInPool = totalInPool,
            RemainingUnseen = remainingUnseen,
            PoolReset = poolReset,
        });
    }

    /// <summary>
    /// Returns live counts of active Blitz questions in the database by category.
    /// </summary>
    [AllowAnonymous]
    [HttpGet("blitz/stats")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBlitzStats()
    {
        var grouped = await _context.GeneralQuizQuestions
            .AsNoTracking()
            .Where(q => q.IsActive)
            .GroupBy(q => q.Category)
            .Select(g => new { category = g.Key, count = g.Count() })
            .OrderByDescending(x => x.count)
            .ToListAsync();

        return Ok(new
        {
            totalQuestions = grouped.Sum(x => x.count),
            categories = grouped,
        });
    }

    public sealed class MatchPairDto
    {
        public Guid Id { get; set; }
        public string Category { get; set; } = "general";
        public string Difficulty { get; set; } = "beginner";
        public string Badge { get; set; } = "ზოგადი";
        public string Term { get; set; } = string.Empty;
        public string Definition { get; set; } = string.Empty;
    }

    public sealed class MatchPairsResponseDto
    {
        public List<MatchPairDto> Pairs { get; set; } = [];
        public int TotalInPool { get; set; }
        public int RemainingUnseen { get; set; }
        public bool PoolReset { get; set; }
    }

    /// <summary>
    /// Returns a randomized batch of active term-definition pairs from GeneralMatchPairs.
    /// Excludes already-seen IDs and wraps seamlessly when the pool is exhausted.
    /// </summary>
    [AllowAnonymous]
    [HttpGet("match/pairs")]
    [ProducesResponseType(typeof(MatchPairsResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMatchPairs(
        [FromQuery] int count = 5,
        [FromQuery] string? category = null,
        [FromQuery] string? difficulty = null,
        [FromQuery] string? excludeIds = null)
    {
        var safeCount = Math.Clamp(count, 1, 20);
        var normalizedCategory = NormalizeCategory(category);
        var normalizedDifficulty = string.IsNullOrWhiteSpace(difficulty)
            ? null
            : difficulty.Trim().ToLowerInvariant();
        var excludedSet = ParseExcludedIds(excludeIds);

        var allActive = await _context.GeneralMatchPairs
            .AsNoTracking()
            .Where(p => p.IsActive)
            .ToListAsync();

        var totalInPool = allActive.Count;
        if (totalInPool == 0)
        {
            return Ok(new MatchPairsResponseDto());
        }

        var unseen = allActive.Where(p => !excludedSet.Contains(p.Id)).ToList();
        var poolReset = false;
        if (unseen.Count < Math.Min(safeCount, totalInPool))
        {
            unseen = allActive;
            poolReset = true;
        }

        var rng = Random.Shared;
        var ranked = unseen
            .Select(p =>
            {
                var catMatch = normalizedCategory != null && p.Category == normalizedCategory;
                var diffMatch = normalizedDifficulty != null && p.Difficulty == normalizedDifficulty;
                var tier = (catMatch && diffMatch) ? 0
                    : catMatch ? 1
                    : diffMatch ? 2
                    : 3;
                return new { Item = p, Tier = tier, Rand = rng.Next() };
            })
            .OrderBy(x => x.Tier)
            .ThenBy(x => x.Rand)
            .Select(x => x.Item)
            .ToList();

        // Deduplicate by Term inside a single round so left-column cards are always unambiguous
        var picked = new List<MatchPairDto>(safeCount);
        var usedTerms = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var p in ranked)
        {
            if (picked.Count >= safeCount) break;
            if (!usedTerms.Add(p.Term)) continue;
            picked.Add(new MatchPairDto
            {
                Id = p.Id,
                Category = p.Category,
                Difficulty = p.Difficulty,
                Badge = p.Badge,
                Term = p.Term,
                Definition = p.Definition,
            });
        }

        var remainingUnseen = poolReset
            ? Math.Max(0, totalInPool - picked.Count)
            : Math.Max(0, unseen.Count - picked.Count);

        return Ok(new MatchPairsResponseDto
        {
            Pairs = picked,
            TotalInPool = totalInPool,
            RemainingUnseen = remainingUnseen,
            PoolReset = poolReset,
        });
    }

    public sealed class OrderChallengeDto
    {
        public Guid Id { get; set; }
        public string Category { get; set; } = "general";
        public string Difficulty { get; set; } = "beginner";
        public string Badge { get; set; } = "ზოგადი";
        public string Title { get; set; } = string.Empty;
        public List<string> Steps { get; set; } = [];
        public string Explanation { get; set; } = string.Empty;
    }

    public sealed class OrderChallengesResponseDto
    {
        public List<OrderChallengeDto> Challenges { get; set; } = [];
        public int TotalInPool { get; set; }
        public int RemainingUnseen { get; set; }
        public bool PoolReset { get; set; }
    }

    /// <summary>
    /// Returns a randomized batch of active sequence challenges from GeneralOrderChallenges.
    /// Excludes already-seen IDs and wraps seamlessly when the pool is exhausted.
    /// </summary>
    [AllowAnonymous]
    [HttpGet("order/challenges")]
    [ProducesResponseType(typeof(OrderChallengesResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOrderChallenges(
        [FromQuery] int count = 5,
        [FromQuery] string? category = null,
        [FromQuery] string? difficulty = null,
        [FromQuery] string? excludeIds = null)
    {
        var safeCount = Math.Clamp(count, 1, 20);
        var normalizedCategory = NormalizeCategory(category);
        var normalizedDifficulty = string.IsNullOrWhiteSpace(difficulty)
            ? null
            : difficulty.Trim().ToLowerInvariant();
        var excludedSet = ParseExcludedIds(excludeIds);

        var allActive = await _context.GeneralOrderChallenges
            .AsNoTracking()
            .Where(c => c.IsActive)
            .ToListAsync();

        var totalInPool = allActive.Count;
        if (totalInPool == 0)
        {
            return Ok(new OrderChallengesResponseDto());
        }

        var unseen = allActive.Where(c => !excludedSet.Contains(c.Id)).ToList();
        var poolReset = false;
        if (unseen.Count == 0)
        {
            unseen = allActive;
            poolReset = true;
        }

        var rng = Random.Shared;
        var ranked = unseen
            .Select(c =>
            {
                var catMatch = normalizedCategory != null && c.Category == normalizedCategory;
                var diffMatch = normalizedDifficulty != null && c.Difficulty == normalizedDifficulty;
                var tier = (catMatch && diffMatch) ? 0
                    : catMatch ? 1
                    : diffMatch ? 2
                    : 3;
                return new { Item = c, Tier = tier, Rand = rng.Next() };
            })
            .OrderBy(x => x.Tier)
            .ThenBy(x => x.Rand)
            .Take(safeCount)
            .Select(x => x.Item)
            .ToList();

        var dtos = new List<OrderChallengeDto>(ranked.Count);
        foreach (var c in ranked)
        {
            string[] steps;
            try
            {
                steps = JsonSerializer.Deserialize<string[]>(c.StepsJson) ?? [];
            }
            catch
            {
                steps = [];
            }

            if (steps.Length < 3) continue;

            dtos.Add(new OrderChallengeDto
            {
                Id = c.Id,
                Category = c.Category,
                Difficulty = c.Difficulty,
                Badge = c.Badge,
                Title = c.Title,
                Steps = steps.ToList(),
                Explanation = c.Explanation,
            });
        }

        var remainingUnseen = poolReset
            ? Math.Max(0, totalInPool - dtos.Count)
            : Math.Max(0, unseen.Count - dtos.Count);

        return Ok(new OrderChallengesResponseDto
        {
            Challenges = dtos,
            TotalInPool = totalInPool,
            RemainingUnseen = remainingUnseen,
            PoolReset = poolReset,
        });
    }

    private static string? NormalizeCategory(string? category) =>
        string.IsNullOrWhiteSpace(category) ||
        string.Equals(category.Trim(), "all", StringComparison.OrdinalIgnoreCase)
            ? null
            : category.Trim().ToLowerInvariant();

    private static HashSet<Guid> ParseExcludedIds(string? excludeIds)
    {
        var excludedSet = new HashSet<Guid>();
        if (string.IsNullOrWhiteSpace(excludeIds))
            return excludedSet;

        foreach (var part in excludeIds.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (Guid.TryParse(part, out var id))
                excludedSet.Add(id);
        }
        return excludedSet;
    }
}

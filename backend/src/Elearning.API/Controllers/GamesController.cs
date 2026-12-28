using System.Text.Json;
using Elearning.Domain.Entities;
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

    private const int FreeDailyAttemptLimit = 3;
    private static readonly TimeSpan GeorgiaOffset = TimeSpan.FromHours(4);

    public sealed class BestScoreEntryDto
    {
        public int Score { get; set; }
        public int BestStreak { get; set; }
        public DateTime PlayedAt { get; set; }
        public bool IsMine { get; set; }
        public string? PlayerName { get; set; }
    }

    public sealed class GameSummaryResponseDto
    {
        public string GameType { get; set; } = "blitz";
        public string DayKey { get; set; } = string.Empty;
        public int DailyLimit { get; set; } = FreeDailyAttemptLimit;
        public bool IsPro { get; set; }
        public int AttemptsUsedToday { get; set; }
        public int? AttemptsRemainingToday { get; set; }
        public BestScoreEntryDto? AllTimeBest { get; set; }
        public BestScoreEntryDto? WeeklyBest { get; set; }
        public BestScoreEntryDto? MonthlyBest { get; set; }
        public int MyAllTimeBest { get; set; }
        public int MyWeeklyBest { get; set; }
        public int MyMonthlyBest { get; set; }
        public bool IsNewAllTimeBest { get; set; }
        public bool IsNewWeeklyBest { get; set; }
        public bool IsNewMonthlyBest { get; set; }
    }

    public sealed class StartGameAttemptResponseDto
    {
        public Guid AttemptId { get; set; }
        public string DayKey { get; set; } = string.Empty;
        public int DailyLimit { get; set; } = FreeDailyAttemptLimit;
        public bool IsPro { get; set; }
        public int AttemptsUsedToday { get; set; }
        public int? AttemptsRemainingToday { get; set; }
    }

    public sealed class SubmitGameScoreRequestDto
    {
        public Guid? AttemptId { get; set; }
        public string? Category { get; set; }
        public int Score { get; set; }
        public int BestStreak { get; set; }
        public int CorrectCount { get; set; }
        public int AnsweredCount { get; set; }
        public int DurationSeconds { get; set; }
    }

    /// <summary>
    /// Returns all-time, weekly, and monthly best scores (plus current user's daily attempt usage).
    /// </summary>
    [AllowAnonymous]
    [HttpGet("{gameType}/summary")]
    [ProducesResponseType(typeof(GameSummaryResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetGameSummary(string gameType)
    {
        var normalizedType = NormalizeGameType(gameType);
        if (normalizedType == null)
            return BadRequest(new { message = "უცნობი თამაშის ტიპი." });

        var summary = await BuildSummaryAsync(normalizedType, CurrentUserId);
        return Ok(summary);
    }

    /// <summary>
    /// Starts a game attempt and enforces 3/day limit for non-Pro users (unlimited for Pro).
    /// </summary>
    [Authorize]
    [HttpPost("{gameType}/attempts/start")]
    [ProducesResponseType(typeof(StartGameAttemptResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> StartGameAttempt(string gameType)
    {
        if (!CurrentUserId.HasValue)
            return Unauthorized();

        var normalizedType = NormalizeGameType(gameType);
        if (normalizedType == null)
            return BadRequest(new { message = "უცნობი თამაშის ტიპი." });

        var userId = CurrentUserId.Value;
        var nowUtc = DateTime.UtcNow;
        var dayKey = GetGeorgiaDayKey(nowUtc);
        var isPro = await HasProAccessAsync(userId, nowUtc);

        var usedToday = await _context.GameScoreRecords
            .AsNoTracking()
            .CountAsync(r => r.UserId == userId && r.DayKey == dayKey);

        if (!isPro && usedToday >= FreeDailyAttemptLimit)
        {
            return StatusCode(StatusCodes.Status429TooManyRequests, new
            {
                code = "DAILY_LIMIT_REACHED",
                message = $"დღევანდელი {FreeDailyAttemptLimit} უფასო მცდელობა (ყველა თამაშზე ჯამში) ამოიწურა. Pro გამოწერით შეგიძლია ითამაშო ულიმიტოდ!",
                attemptsUsedToday = usedToday,
                attemptsRemainingToday = 0,
                dailyLimit = FreeDailyAttemptLimit,
                isPro = false,
                dayKey,
            });
        }

        var record = new GameScoreRecord
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            GameType = normalizedType,
            Category = "all",
            Score = 0,
            IsCompleted = false,
            PlayedAt = nowUtc,
            DayKey = dayKey,
        };

        await _context.GameScoreRecords.AddAsync(record);
        await _context.SaveChangesAsync();

        var nextUsed = usedToday + 1;
        return Ok(new StartGameAttemptResponseDto
        {
            AttemptId = record.Id,
            DayKey = dayKey,
            DailyLimit = FreeDailyAttemptLimit,
            IsPro = isPro,
            AttemptsUsedToday = nextUsed,
            AttemptsRemainingToday = isPro ? null : Math.Max(0, FreeDailyAttemptLimit - nextUsed),
        });
    }

    /// <summary>
    /// Saves the final score for a mini-game attempt and returns updated all-time/weekly/monthly bests.
    /// </summary>
    [Authorize]
    [HttpPost("{gameType}/scores")]
    [ProducesResponseType(typeof(GameSummaryResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> SubmitGameScore(string gameType, [FromBody] SubmitGameScoreRequestDto req)
    {
        if (!CurrentUserId.HasValue)
            return Unauthorized();

        var normalizedType = NormalizeGameType(gameType);
        if (normalizedType == null)
            return BadRequest(new { message = "უცნობი თამაშის ტიპი." });

        var userId = CurrentUserId.Value;
        var nowUtc = DateTime.UtcNow;
        var dayKey = GetGeorgiaDayKey(nowUtc);

        var safeScore = Math.Clamp(req.Score, 0, 10000);
        var safeStreak = Math.Clamp(req.BestStreak, 0, 500);
        var safeCorrect = Math.Clamp(req.CorrectCount, 0, 500);
        var safeAnswered = Math.Clamp(req.AnsweredCount, 0, 500);
        var safeDuration = Math.Clamp(req.DurationSeconds, 0, 3600);
        var safeCategory = NormalizeCategory(req.Category) ?? "all";

        // Snapshot previous personal bests to detect new records
        var prev = await BuildSummaryAsync(normalizedType, userId);

        GameScoreRecord? record = null;
        if (req.AttemptId.HasValue && req.AttemptId.Value != Guid.Empty)
        {
            record = await _context.GameScoreRecords
                .FirstOrDefaultAsync(r => r.Id == req.AttemptId.Value && r.UserId == userId && r.GameType == normalizedType);
        }

        if (record == null)
        {
            record = new GameScoreRecord
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                GameType = normalizedType,
                DayKey = dayKey,
                PlayedAt = nowUtc,
            };
            await _context.GameScoreRecords.AddAsync(record);
        }

        record.Category = safeCategory;
        record.Score = safeScore;
        record.BestStreak = safeStreak;
        record.CorrectCount = safeCorrect;
        record.AnsweredCount = safeAnswered;
        record.DurationSeconds = safeDuration;
        record.IsCompleted = true;
        record.PlayedAt = nowUtc;

        await _context.SaveChangesAsync();

        var updated = await BuildSummaryAsync(normalizedType, userId);
        updated.IsNewAllTimeBest = safeScore > 0 && safeScore > prev.MyAllTimeBest;
        updated.IsNewWeeklyBest = safeScore > 0 && safeScore > prev.MyWeeklyBest;
        updated.IsNewMonthlyBest = safeScore > 0 && safeScore > prev.MyMonthlyBest;
        return Ok(updated);
    }

    private async Task<GameSummaryResponseDto> BuildSummaryAsync(string gameType, Guid? userId)
    {
        var nowUtc = DateTime.UtcNow;
        var dayKey = GetGeorgiaDayKey(nowUtc);
        var weekStartUtc = GetGeorgiaWeekStartUtc(nowUtc);
        var monthStartUtc = GetGeorgiaMonthStartUtc(nowUtc);

        var completedQuery = _context.GameScoreRecords
            .AsNoTracking()
            .Where(r => r.GameType == gameType && r.IsCompleted);

        var allTimeRow = await completedQuery
            .OrderByDescending(r => r.Score)
            .ThenByDescending(r => r.BestStreak)
            .ThenByDescending(r => r.PlayedAt)
            .Select(r => new
            {
                r.Score,
                r.BestStreak,
                r.PlayedAt,
                r.UserId,
                PlayerName = r.User != null ? r.User.FullName : null,
            })
            .FirstOrDefaultAsync();

        var weeklyRow = await completedQuery
            .Where(r => r.PlayedAt >= weekStartUtc)
            .OrderByDescending(r => r.Score)
            .ThenByDescending(r => r.BestStreak)
            .ThenByDescending(r => r.PlayedAt)
            .Select(r => new
            {
                r.Score,
                r.BestStreak,
                r.PlayedAt,
                r.UserId,
                PlayerName = r.User != null ? r.User.FullName : null,
            })
            .FirstOrDefaultAsync();

        var monthlyRow = await completedQuery
            .Where(r => r.PlayedAt >= monthStartUtc)
            .OrderByDescending(r => r.Score)
            .ThenByDescending(r => r.BestStreak)
            .ThenByDescending(r => r.PlayedAt)
            .Select(r => new
            {
                r.Score,
                r.BestStreak,
                r.PlayedAt,
                r.UserId,
                PlayerName = r.User != null ? r.User.FullName : null,
            })
            .FirstOrDefaultAsync();

        var isPro = false;
        var usedToday = 0;
        var myAll = 0;
        var myWeek = 0;
        var myMonth = 0;

        if (userId.HasValue)
        {
            var uid = userId.Value;
            isPro = await HasProAccessAsync(uid, nowUtc);
            usedToday = await _context.GameScoreRecords
                .AsNoTracking()
                .CountAsync(r => r.UserId == uid && r.DayKey == dayKey);

            var mine = completedQuery.Where(r => r.UserId == uid);
            myAll = await mine.Select(r => (int?)r.Score).MaxAsync() ?? 0;
            myWeek = await mine.Where(r => r.PlayedAt >= weekStartUtc).Select(r => (int?)r.Score).MaxAsync() ?? 0;
            myMonth = await mine.Where(r => r.PlayedAt >= monthStartUtc).Select(r => (int?)r.Score).MaxAsync() ?? 0;
        }

        return new GameSummaryResponseDto
        {
            GameType = gameType,
            DayKey = dayKey,
            DailyLimit = FreeDailyAttemptLimit,
            IsPro = isPro,
            AttemptsUsedToday = usedToday,
            AttemptsRemainingToday = isPro ? null : Math.Max(0, FreeDailyAttemptLimit - usedToday),
            AllTimeBest = allTimeRow == null ? null : new BestScoreEntryDto
            {
                Score = allTimeRow.Score,
                BestStreak = allTimeRow.BestStreak,
                PlayedAt = allTimeRow.PlayedAt,
                IsMine = userId.HasValue && allTimeRow.UserId == userId.Value,
                PlayerName = MaskPlayerName(allTimeRow.PlayerName),
            },
            WeeklyBest = weeklyRow == null ? null : new BestScoreEntryDto
            {
                Score = weeklyRow.Score,
                BestStreak = weeklyRow.BestStreak,
                PlayedAt = weeklyRow.PlayedAt,
                IsMine = userId.HasValue && weeklyRow.UserId == userId.Value,
                PlayerName = MaskPlayerName(weeklyRow.PlayerName),
            },
            MonthlyBest = monthlyRow == null ? null : new BestScoreEntryDto
            {
                Score = monthlyRow.Score,
                BestStreak = monthlyRow.BestStreak,
                PlayedAt = monthlyRow.PlayedAt,
                IsMine = userId.HasValue && monthlyRow.UserId == userId.Value,
                PlayerName = MaskPlayerName(monthlyRow.PlayerName),
            },
            MyAllTimeBest = myAll,
            MyWeeklyBest = myWeek,
            MyMonthlyBest = myMonth,
        };
    }

    private async Task<bool> HasProAccessAsync(Guid userId, DateTime nowUtc)
    {
        var user = await _context.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new
            {
                u.IsSubscribed,
                u.SubscriptionExpiresAt,
                u.Role,
            })
            .FirstOrDefaultAsync();

        if (user == null) return false;
        if (user.Role == Domain.Enums.UserRole.Admin) return true;
        if (user.IsSubscribed && (user.SubscriptionExpiresAt == null || user.SubscriptionExpiresAt > nowUtc))
            return true;

        var hasOrgAccess = await _context.OrganizationMembers
            .AsNoTracking()
            .AnyAsync(m => m.UserId == userId && m.Status == Domain.Enums.OrganizationMemberStatus.Active && m.RevokedAt == null);

        return hasOrgAccess;
    }

    private static string? NormalizeGameType(string? gameType)
    {
        var v = gameType?.Trim().ToLowerInvariant();
        if (v == "bughunter") return "bug-hunter";
        return v is "blitz" or "match" or "order" or "bug-hunter" or "daily" ? v : null;
    }

    private static string NormalizePeriod(string? period)
    {
        var v = period?.Trim().ToLowerInvariant();
        return v is "week" or "month" or "all" ? v : "week";
    }

    private static string GetInitials(string? fullName)
    {
        if (string.IsNullOrWhiteSpace(fullName)) return "U";
        var parts = fullName.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 1) return parts[0][..1].ToUpperInvariant();
        return $"{parts[0][..1]}{parts[1][..1]}".ToUpperInvariant();
    }

    public sealed class LeaderboardEntryDto
    {
        public int Rank { get; set; }
        public string PlayerName { get; set; } = "მოთამაშე";
        public string Initials { get; set; } = "U";
        public int Score { get; set; }
        public int BestStreak { get; set; }
        public DateTime PlayedAt { get; set; }
        public bool IsMine { get; set; }
    }

    public sealed class GameLeaderboardResponseDto
    {
        public string GameType { get; set; } = "blitz";
        public string Period { get; set; } = "week";
        public int TotalPlayers { get; set; }
        public List<LeaderboardEntryDto> Entries { get; set; } = new();
        public LeaderboardEntryDto? MyEntry { get; set; }
        public int? PointsToTop10 { get; set; }
    }

    public sealed class GameChampionEntryDto
    {
        public string GameType { get; set; } = "blitz";
        public string? PlayerName { get; set; }
        public string? Initials { get; set; }
        public int Score { get; set; }
        public int BestStreak { get; set; }
        public bool IsMine { get; set; }
    }

    /// <summary>
    /// Returns the top leaderboard entries for a specific game (1 best score per user).
    /// Period: week | month | all. Privacy-safe masked player names.
    /// </summary>
    [HttpGet("{gameType}/leaderboard")]
    [ProducesResponseType(typeof(GameLeaderboardResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLeaderboard(
        string gameType,
        [FromQuery] string? period = "week",
        [FromQuery] int limit = 10)
    {
        var normalizedType = NormalizeGameType(gameType);
        if (normalizedType == null)
            return BadRequest(new { message = "Unsupported game type." });

        var safePeriod = NormalizePeriod(period);
        var safeLimit = Math.Clamp(limit, 3, 50);
        var nowUtc = DateTime.UtcNow;

        var query = _context.GameScoreRecords
            .AsNoTracking()
            .Where(r => r.GameType == normalizedType && r.IsCompleted && r.Score > 0);

        if (safePeriod == "week")
        {
            var weekStart = GetGeorgiaWeekStartUtc(nowUtc);
            query = query.Where(r => r.PlayedAt >= weekStart);
        }
        else if (safePeriod == "month")
        {
            var monthStart = GetGeorgiaMonthStartUtc(nowUtc);
            query = query.Where(r => r.PlayedAt >= monthStart);
        }

        var rows = await query
            .Select(r => new
            {
                r.UserId,
                r.Score,
                r.BestStreak,
                r.PlayedAt,
                FullName = r.User != null ? r.User.FullName : null,
            })
            .ToListAsync();

        var ranked = rows
            .GroupBy(r => r.UserId)
            .Select(g => g
                .OrderByDescending(x => x.Score)
                .ThenByDescending(x => x.BestStreak)
                .ThenBy(x => x.PlayedAt)
                .First())
            .OrderByDescending(x => x.Score)
            .ThenByDescending(x => x.BestStreak)
            .ThenBy(x => x.PlayedAt)
            .ToList();

        var currentUserId = CurrentUserId;
        var entries = ranked
            .Take(safeLimit)
            .Select((item, idx) => new LeaderboardEntryDto
            {
                Rank = idx + 1,
                PlayerName = MaskPlayerName(item.FullName) ?? "მოთამაშე",
                Initials = GetInitials(item.FullName),
                Score = item.Score,
                BestStreak = item.BestStreak,
                PlayedAt = item.PlayedAt,
                IsMine = currentUserId.HasValue && item.UserId == currentUserId.Value,
            })
            .ToList();

        LeaderboardEntryDto? myEntry = null;
        int? pointsToTop10 = null;
        if (currentUserId.HasValue)
        {
            var myIdx = ranked.FindIndex(x => x.UserId == currentUserId.Value);
            if (myIdx >= 0)
            {
                var mine = ranked[myIdx];
                myEntry = new LeaderboardEntryDto
                {
                    Rank = myIdx + 1,
                    PlayerName = MaskPlayerName(mine.FullName) ?? "შენ",
                    Initials = GetInitials(mine.FullName),
                    Score = mine.Score,
                    BestStreak = mine.BestStreak,
                    PlayedAt = mine.PlayedAt,
                    IsMine = true,
                };
                if (myIdx >= 10 && ranked.Count >= 10)
                {
                    pointsToTop10 = Math.Max(1, ranked[9].Score - mine.Score + 1);
                }
            }
        }

        return Ok(new GameLeaderboardResponseDto
        {
            GameType = normalizedType,
            Period = safePeriod,
            TotalPlayers = ranked.Count,
            Entries = entries,
            MyEntry = myEntry,
            PointsToTop10 = pointsToTop10,
        });
    }

    /// <summary>
    /// Returns the #1 champion for every game in the requested period (week | month | all).
    /// </summary>
    [HttpGet("champions")]
    [ProducesResponseType(typeof(List<GameChampionEntryDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetChampions([FromQuery] string? period = "week")
    {
        var safePeriod = NormalizePeriod(period);
        var nowUtc = DateTime.UtcNow;
        var allTypes = new[] { "blitz", "match", "order", "bug-hunter", "daily" };

        var query = _context.GameScoreRecords
            .AsNoTracking()
            .Where(r => allTypes.Contains(r.GameType) && r.IsCompleted && r.Score > 0);

        if (safePeriod == "week")
        {
            var weekStart = GetGeorgiaWeekStartUtc(nowUtc);
            query = query.Where(r => r.PlayedAt >= weekStart);
        }
        else if (safePeriod == "month")
        {
            var monthStart = GetGeorgiaMonthStartUtc(nowUtc);
            query = query.Where(r => r.PlayedAt >= monthStart);
        }

        var rows = await query
            .Select(r => new
            {
                r.GameType,
                r.UserId,
                r.Score,
                r.BestStreak,
                r.PlayedAt,
                FullName = r.User != null ? r.User.FullName : null,
            })
            .ToListAsync();

        var currentUserId = CurrentUserId;
        var result = allTypes.Select(gt =>
        {
            var top = rows
                .Where(r => r.GameType == gt)
                .OrderByDescending(r => r.Score)
                .ThenByDescending(r => r.BestStreak)
                .ThenBy(r => r.PlayedAt)
                .FirstOrDefault();

            return new GameChampionEntryDto
            {
                GameType = gt,
                PlayerName = top == null ? null : MaskPlayerName(top.FullName) ?? "მოთამაშე",
                Initials = top == null ? null : GetInitials(top.FullName),
                Score = top?.Score ?? 0,
                BestStreak = top?.BestStreak ?? 0,
                IsMine = top != null && currentUserId.HasValue && top.UserId == currentUserId.Value,
            };
        }).ToList();

        return Ok(result);
    }

    private static string GetGeorgiaDayKey(DateTime utcNow) =>
        utcNow.Add(GeorgiaOffset).ToString("yyyy-MM-dd");

    private static DateTime GetGeorgiaWeekStartUtc(DateTime utcNow)
    {
        var local = utcNow.Add(GeorgiaOffset).Date;
        var diff = ((int)local.DayOfWeek + 6) % 7; // Monday = 0
        var mondayLocal = local.AddDays(-diff);
        return DateTime.SpecifyKind(mondayLocal.Subtract(GeorgiaOffset), DateTimeKind.Utc);
    }

    private static DateTime GetGeorgiaMonthStartUtc(DateTime utcNow)
    {
        var local = utcNow.Add(GeorgiaOffset);
        var firstLocal = new DateTime(local.Year, local.Month, 1);
        return DateTime.SpecifyKind(firstLocal.Subtract(GeorgiaOffset), DateTimeKind.Utc);
    }

    private static string? MaskPlayerName(string? fullName)
    {
        if (string.IsNullOrWhiteSpace(fullName)) return null;
        var parts = fullName.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 1) return parts[0];
        return $"{parts[0]} {parts[1][0]}.";
    }
}

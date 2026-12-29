using System.Text.Json;
using Elearning.Application.DTOs;
using Elearning.Application.Interfaces;
using Elearning.Domain.Entities;
using Elearning.Domain.Enums;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Elearning.Infrastructure.Services;

/// <summary>
/// Implements mini-game question pools, attempt quotas, score submission, and leaderboards.
/// </summary>
public sealed class GamesService : IGamesService
{
    public const int FreeDailyAttemptLimit = 3;
    private static readonly TimeSpan GeorgiaOffset = TimeSpan.FromHours(4);
    private static readonly string[] AllGameTypes = ["blitz", "match", "order", "bug-hunter", "daily"];

    private readonly ElearningDbContext _context;

    public GamesService(ElearningDbContext context)
    {
        _context = context;
    }

    public async Task<BlitzQuestionsResponseDto> GetBlitzQuestionsAsync(
        int count,
        string? category,
        string? difficulty,
        string? excludeIds)
    {
        var safeCount = Math.Clamp(count, 1, 40);
        var normalizedCategory = NormalizeCategory(category);
        var normalizedDifficulty = string.IsNullOrWhiteSpace(difficulty)
            ? null
            : difficulty.Trim().ToLowerInvariant();
        var excludedSet = ParseExcludedIds(excludeIds);

        var allActive = await _context.GeneralQuizQuestions
            .AsNoTracking()
            .Where(q => q.IsActive)
            .ToListAsync();

        var totalInPool = allActive.Count;
        if (totalInPool == 0)
            return new BlitzQuestionsResponseDto();

        var unseen = allActive.Where(q => !excludedSet.Contains(q.Id)).ToList();
        var poolReset = false;
        if (unseen.Count == 0)
        {
            unseen = allActive;
            poolReset = true;
        }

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

        return new BlitzQuestionsResponseDto
        {
            Questions = dtos,
            TotalInPool = totalInPool,
            RemainingUnseen = remainingUnseen,
            PoolReset = poolReset,
        };
    }

    public async Task<BlitzStatsResponseDto> GetBlitzStatsAsync()
    {
        var grouped = await _context.GeneralQuizQuestions
            .AsNoTracking()
            .Where(q => q.IsActive)
            .GroupBy(q => q.Category)
            .Select(g => new BlitzCategoryStatDto { Category = g.Key, Count = g.Count() })
            .OrderByDescending(x => x.Count)
            .ToListAsync();

        return new BlitzStatsResponseDto
        {
            TotalQuestions = grouped.Sum(x => x.Count),
            Categories = grouped,
        };
    }

    public async Task<MatchPairsResponseDto> GetMatchPairsAsync(
        int count,
        string? category,
        string? difficulty,
        string? excludeIds)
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
            return new MatchPairsResponseDto();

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

        return new MatchPairsResponseDto
        {
            Pairs = picked,
            TotalInPool = totalInPool,
            RemainingUnseen = remainingUnseen,
            PoolReset = poolReset,
        };
    }

    public async Task<OrderChallengesResponseDto> GetOrderChallengesAsync(
        int count,
        string? category,
        string? difficulty,
        string? excludeIds)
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
            return new OrderChallengesResponseDto();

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

        return new OrderChallengesResponseDto
        {
            Challenges = dtos,
            TotalInPool = totalInPool,
            RemainingUnseen = remainingUnseen,
            PoolReset = poolReset,
        };
    }

    public async Task<GameSummaryResponseDto?> GetGameSummaryAsync(string gameType, Guid? userId)
    {
        var normalizedType = NormalizeGameType(gameType);
        if (normalizedType == null) return null;
        return await BuildSummaryAsync(normalizedType, userId);
    }

    public async Task<(bool InvalidGameType, StartGameAttemptResult? Result)> StartGameAttemptAsync(string gameType, Guid userId)
    {
        var normalizedType = NormalizeGameType(gameType);
        if (normalizedType == null) return (true, null);

        var nowUtc = DateTime.UtcNow;
        var dayKey = GetGeorgiaDayKey(nowUtc);
        var isPro = await HasProAccessAsync(userId, nowUtc);

        var usedToday = await _context.GameScoreRecords
            .AsNoTracking()
            .CountAsync(r => r.UserId == userId && r.DayKey == dayKey);

        if (!isPro && usedToday >= FreeDailyAttemptLimit)
        {
            return (false, new StartGameAttemptResult
            {
                LimitReached = true,
                AttemptsUsedToday = usedToday,
                DailyLimit = FreeDailyAttemptLimit,
                DayKey = dayKey,
                ErrorMessage = $"დღევანდელი {FreeDailyAttemptLimit} უფასო მცდელობა (ყველა თამაშზე ჯამში) ამოიწურა. Pro გამოწერით შეგიძლია ითამაშო ულიმიტოდ!",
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
        return (false, new StartGameAttemptResult
        {
            LimitReached = false,
            AttemptsUsedToday = nextUsed,
            DailyLimit = FreeDailyAttemptLimit,
            DayKey = dayKey,
            Attempt = new StartGameAttemptResponseDto
            {
                AttemptId = record.Id,
                DayKey = dayKey,
                DailyLimit = FreeDailyAttemptLimit,
                IsPro = isPro,
                AttemptsUsedToday = nextUsed,
                AttemptsRemainingToday = isPro ? null : Math.Max(0, FreeDailyAttemptLimit - nextUsed),
            },
        });
    }

    public async Task<GameSummaryResponseDto?> SubmitGameScoreAsync(string gameType, Guid userId, SubmitGameScoreRequestDto req)
    {
        var normalizedType = NormalizeGameType(gameType);
        if (normalizedType == null) return null;

        var nowUtc = DateTime.UtcNow;
        var dayKey = GetGeorgiaDayKey(nowUtc);

        var safeScore = Math.Clamp(req.Score, 0, 10000);
        var safeStreak = Math.Clamp(req.BestStreak, 0, 500);
        var safeCorrect = Math.Clamp(req.CorrectCount, 0, 500);
        var safeAnswered = Math.Clamp(req.AnsweredCount, 0, 500);
        var safeDuration = Math.Clamp(req.DurationSeconds, 0, 3600);
        var safeCategory = NormalizeCategory(req.Category) ?? "all";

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
        return updated;
    }

    public async Task<GameLeaderboardResponseDto?> GetLeaderboardAsync(string gameType, string? period, int limit, Guid? currentUserId)
    {
        var normalizedType = NormalizeGameType(gameType);
        if (normalizedType == null) return null;

        var safePeriod = NormalizePeriod(period);
        var safeLimit = Math.Clamp(limit, 3, 50);
        var nowUtc = DateTime.UtcNow;

        var query = _context.GameScoreRecords
            .AsNoTracking()
            .Where(r => r.GameType == normalizedType && r.IsCompleted && r.Score > 0);

        if (safePeriod == "week")
            query = query.Where(r => r.PlayedAt >= GetGeorgiaWeekStartUtc(nowUtc));
        else if (safePeriod == "month")
            query = query.Where(r => r.PlayedAt >= GetGeorgiaMonthStartUtc(nowUtc));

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
                    pointsToTop10 = Math.Max(1, ranked[9].Score - mine.Score + 1);
            }
        }

        return new GameLeaderboardResponseDto
        {
            GameType = normalizedType,
            Period = safePeriod,
            TotalPlayers = ranked.Count,
            Entries = entries,
            MyEntry = myEntry,
            PointsToTop10 = pointsToTop10,
        };
    }

    public async Task<List<GameChampionEntryDto>> GetChampionsAsync(string? period, Guid? currentUserId)
    {
        var safePeriod = NormalizePeriod(period);
        var nowUtc = DateTime.UtcNow;

        var query = _context.GameScoreRecords
            .AsNoTracking()
            .Where(r => AllGameTypes.Contains(r.GameType) && r.IsCompleted && r.Score > 0);

        if (safePeriod == "week")
            query = query.Where(r => r.PlayedAt >= GetGeorgiaWeekStartUtc(nowUtc));
        else if (safePeriod == "month")
            query = query.Where(r => r.PlayedAt >= GetGeorgiaMonthStartUtc(nowUtc));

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

        return AllGameTypes.Select(gt =>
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

        var allTimeRow = await QueryTopRowAsync(completedQuery);
        var weeklyRow = await QueryTopRowAsync(completedQuery.Where(r => r.PlayedAt >= weekStartUtc));
        var monthlyRow = await QueryTopRowAsync(completedQuery.Where(r => r.PlayedAt >= monthStartUtc));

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
            AllTimeBest = MapBest(allTimeRow, userId),
            WeeklyBest = MapBest(weeklyRow, userId),
            MonthlyBest = MapBest(monthlyRow, userId),
            MyAllTimeBest = myAll,
            MyWeeklyBest = myWeek,
            MyMonthlyBest = myMonth,
        };
    }

    private sealed record TopScoreRow(int Score, int BestStreak, DateTime PlayedAt, Guid UserId, string? PlayerName);

    private static Task<TopScoreRow?> QueryTopRowAsync(IQueryable<GameScoreRecord> query) =>
        query
            .OrderByDescending(r => r.Score)
            .ThenByDescending(r => r.BestStreak)
            .ThenByDescending(r => r.PlayedAt)
            .Select(r => new TopScoreRow(
                r.Score,
                r.BestStreak,
                r.PlayedAt,
                r.UserId,
                r.User != null ? r.User.FullName : null))
            .FirstOrDefaultAsync();

    private static BestScoreEntryDto? MapBest(TopScoreRow? row, Guid? userId) =>
        row == null
            ? null
            : new BestScoreEntryDto
            {
                Score = row.Score,
                BestStreak = row.BestStreak,
                PlayedAt = row.PlayedAt,
                IsMine = userId.HasValue && row.UserId == userId.Value,
                PlayerName = MaskPlayerName(row.PlayerName),
            };

    private async Task<bool> HasProAccessAsync(Guid userId, DateTime nowUtc)
    {
        var user = await _context.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.IsSubscribed, u.SubscriptionExpiresAt, u.Role })
            .FirstOrDefaultAsync();

        if (user == null) return false;
        if (user.Role == UserRole.Admin) return true;
        if (user.IsSubscribed && (user.SubscriptionExpiresAt == null || user.SubscriptionExpiresAt > nowUtc))
            return true;

        return await _context.OrganizationMembers
            .AsNoTracking()
            .AnyAsync(m => m.UserId == userId && m.Status == OrganizationMemberStatus.Active && m.RevokedAt == null);
    }

    private static string? NormalizeCategory(string? category) =>
        string.IsNullOrWhiteSpace(category) ||
        string.Equals(category.Trim(), "all", StringComparison.OrdinalIgnoreCase)
            ? null
            : category.Trim().ToLowerInvariant();

    private static HashSet<Guid> ParseExcludedIds(string? excludeIds)
    {
        var excludedSet = new HashSet<Guid>();
        if (string.IsNullOrWhiteSpace(excludeIds)) return excludedSet;

        foreach (var part in excludeIds.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (Guid.TryParse(part, out var id))
                excludedSet.Add(id);
        }
        return excludedSet;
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

    private static string GetGeorgiaDayKey(DateTime utcNow) =>
        utcNow.Add(GeorgiaOffset).ToString("yyyy-MM-dd");

    private static DateTime GetGeorgiaWeekStartUtc(DateTime utcNow)
    {
        var local = utcNow.Add(GeorgiaOffset).Date;
        var diff = ((int)local.DayOfWeek + 6) % 7;
        return DateTime.SpecifyKind(local.AddDays(-diff).Subtract(GeorgiaOffset), DateTimeKind.Utc);
    }

    private static DateTime GetGeorgiaMonthStartUtc(DateTime utcNow)
    {
        var local = utcNow.Add(GeorgiaOffset);
        return DateTime.SpecifyKind(new DateTime(local.Year, local.Month, 1).Subtract(GeorgiaOffset), DateTimeKind.Utc);
    }

    private static string? MaskPlayerName(string? fullName)
    {
        if (string.IsNullOrWhiteSpace(fullName)) return null;
        var parts = fullName.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 1) return parts[0];
        return $"{parts[0]} {parts[1][0]}.";
    }
}

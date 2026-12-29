using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text.Json;
using Elearning.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Elearning.Infrastructure.Services;

public sealed record DuelQuestionDto(
    Guid Id,
    string Category,
    string Difficulty,
    string Badge,
    string QuestionText,
    List<string> Options
);

public sealed record DuelPlayerDto(
    Guid UserId,
    string DisplayName,
    int Score,
    int Streak,
    int BestStreak,
    int AnsweredCount,
    int CorrectCount,
    bool IsFinished
);

public sealed record DuelRoomDto(
    string Code,
    string Status, // "waiting" | "active" | "finished"
    int DurationMinutes,
    int DurationSeconds,
    int RemainingSeconds,
    string? Category,
    Guid CreatorUserId,
    DateTime CreatedAtUtc,
    DateTime? StartedAtUtc,
    DateTime? EndsAtUtc,
    List<DuelPlayerDto> Players,
    List<DuelQuestionDto> Questions,
    Guid? WinnerUserId,
    bool IsDraw
);

public sealed record DuelAnswerResultDto(
    bool IsCorrect,
    int CorrectOptionIndex,
    string Explanation,
    int PointsAwarded,
    DuelRoomDto Duel
);

public sealed class BlitzDuelException : Exception
{
    public int StatusCode { get; }
    public BlitzDuelException(string message, int statusCode = 400) : base(message) => StatusCode = statusCode;
}

internal sealed class DuelPlayerState
{
    public Guid UserId { get; init; }
    public string DisplayName { get; set; } = "მოთამაშე";
    public int Score { get; set; }
    public int Streak { get; set; }
    public int BestStreak { get; set; }
    public int AnsweredCount { get; set; }
    public int CorrectCount { get; set; }
    public HashSet<Guid> AnsweredQuestionIds { get; } = new();
    public bool IsFinished { get; set; }
}

internal sealed class DuelQuestionInternal
{
    public Guid Id { get; init; }
    public string Category { get; init; } = "general";
    public string Difficulty { get; init; } = "beginner";
    public string Badge { get; init; } = "ზოგადი";
    public string QuestionText { get; init; } = string.Empty;
    public List<string> Options { get; init; } = new();
    public int CorrectOptionIndex { get; init; }
    public string Explanation { get; init; } = string.Empty;
}

internal sealed class DuelRoomInternal
{
    public object SyncLock { get; } = new();
    public string Code { get; init; } = string.Empty;
    public Guid CreatorUserId { get; init; }
    public int DurationMinutes { get; init; }
    public string? Category { get; init; }
    public DateTime CreatedAtUtc { get; init; }
    public DateTime? StartedAtUtc { get; set; }
    public DateTime? EndsAtUtc { get; set; }
    public bool ManuallyFinished { get; set; }
    public List<DuelPlayerState> Players { get; } = new();
    public List<DuelQuestionInternal> Questions { get; init; } = new();
}

/// <summary>
/// Thread-safe in-memory 1v1 Blitz Duel engine supporting 3-minute and 5-minute competitive rounds
/// where both players race through the exact same question sequence.
/// </summary>
public sealed class BlitzDuelService
{
    private const string CodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private readonly ConcurrentDictionary<string, DuelRoomInternal> _rooms = new(StringComparer.OrdinalIgnoreCase);
    private readonly IServiceScopeFactory _scopeFactory;

    public BlitzDuelService(IServiceScopeFactory scopeFactory)
    {
        _scopeFactory = scopeFactory;
    }

    public static string NormalizeCode(string? raw) =>
        new string((raw ?? string.Empty).Trim().ToUpperInvariant().Where(char.IsLetterOrDigit).ToArray());

    private void PruneOldRooms()
    {
        var cutoff = DateTime.UtcNow.AddHours(-12);
        foreach (var kv in _rooms)
        {
            if (kv.Value.CreatedAtUtc < cutoff)
                _rooms.TryRemove(kv.Key, out _);
        }
    }

    private string GenerateCode()
    {
        Span<char> chars = stackalloc char[6];
        for (var attempt = 0; attempt < 20; attempt++)
        {
            for (var i = 0; i < chars.Length; i++)
                chars[i] = CodeAlphabet[RandomNumberGenerator.GetInt32(CodeAlphabet.Length)];
            var candidate = new string(chars);
            if (!_rooms.ContainsKey(candidate))
                return candidate;
        }
        return Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();
    }

    public async Task<DuelRoomDto> CreateDuelAsync(Guid userId, string displayName, int durationMinutes, string? category)
    {
        PruneOldRooms();
        var safeMinutes = durationMinutes == 5 ? 5 : 3;
        var questionCount = safeMinutes == 5 ? 60 : 40;
        var cleanCategory = string.IsNullOrWhiteSpace(category) || category.Equals("all", StringComparison.OrdinalIgnoreCase)
            ? null
            : category.Trim().ToLowerInvariant();

        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ElearningDbContext>();

        var query = db.GeneralQuizQuestions.AsNoTracking().Where(q => q.IsActive);
        if (cleanCategory != null)
            query = query.Where(q => q.Category == cleanCategory);

        var rows = await query.ToListAsync();
        if (rows.Count < 10 && cleanCategory != null)
        {
            rows = await db.GeneralQuizQuestions.AsNoTracking().Where(q => q.IsActive).ToListAsync();
            cleanCategory = null;
        }
        if (rows.Count == 0)
            throw new BlitzDuelException("კითხვების ბანკი ცარიელია.", 500);

        // Deterministic shared shuffle for both players
        var rng = Random.Shared;
        var selected = rows
            .OrderBy(_ => rng.Next())
            .Take(Math.Min(questionCount, rows.Count))
            .Select(q =>
            {
                List<string> opts;
                try
                {
                    opts = JsonSerializer.Deserialize<List<string>>(q.OptionsJson) ?? new List<string>();
                }
                catch
                {
                    opts = new List<string>();
                }
                return new DuelQuestionInternal
                {
                    Id = q.Id,
                    Category = q.Category,
                    Difficulty = q.Difficulty,
                    Badge = q.Badge,
                    QuestionText = q.QuestionText,
                    Options = opts,
                    CorrectOptionIndex = q.CorrectOptionIndex,
                    Explanation = q.Explanation ?? string.Empty
                };
            })
            .Where(q => q.Options.Count >= 2)
            .ToList();

        var code = GenerateCode();
        var room = new DuelRoomInternal
        {
            Code = code,
            CreatorUserId = userId,
            DurationMinutes = safeMinutes,
            Category = cleanCategory,
            CreatedAtUtc = DateTime.UtcNow,
            Questions = selected,
        };
        room.Players.Add(new DuelPlayerState
        {
            UserId = userId,
            DisplayName = string.IsNullOrWhiteSpace(displayName) ? "მოთამაშე 1" : displayName.Trim(),
        });

        _rooms[code] = room;
        return ToDto(room);
    }

    public DuelRoomDto GetDuel(string rawCode)
    {
        var code = NormalizeCode(rawCode);
        if (!_rooms.TryGetValue(code, out var room))
            throw new BlitzDuelException("დუელი ვერ მოიძებნა ან ვადა გაუვიდა.", 404);

        lock (room.SyncLock)
        {
            return ToDto(room);
        }
    }

    public DuelRoomDto JoinDuel(string rawCode, Guid userId, string displayName)
    {
        var code = NormalizeCode(rawCode);
        if (!_rooms.TryGetValue(code, out var room))
            throw new BlitzDuelException("დუელი ვერ მოიძებნა ან ვადა გაუვიდა.", 404);

        lock (room.SyncLock)
        {
            if (room.Players.Any(p => p.UserId == userId))
                return ToDto(room);

            if (room.Players.Count >= 2)
                throw new BlitzDuelException("დუელში უკვე 2 მოთამაშეა.", 409);

            room.Players.Add(new DuelPlayerState
            {
                UserId = userId,
                DisplayName = string.IsNullOrWhiteSpace(displayName) ? "მოთამაშე 2" : displayName.Trim(),
            });

            var now = DateTime.UtcNow;
            room.StartedAtUtc = now;
            room.EndsAtUtc = now.AddMinutes(room.DurationMinutes);
            return ToDto(room);
        }
    }

    public DuelAnswerResultDto SubmitAnswer(string rawCode, Guid userId, Guid questionId, int selectedIndex)
    {
        var code = NormalizeCode(rawCode);
        if (!_rooms.TryGetValue(code, out var room))
            throw new BlitzDuelException("დუელი ვერ მოიძებნა ან ვადა გაუვიდა.", 404);

        lock (room.SyncLock)
        {
            var player = room.Players.FirstOrDefault(p => p.UserId == userId)
                ?? throw new BlitzDuelException("ჯერ უნდა შემოხვიდე დუელში.", 403);

            var status = ComputeStatus(room);
            if (status == "waiting")
                throw new BlitzDuelException("დაელოდე მეტოქის შემოსვლას.", 400);

            var q = room.Questions.FirstOrDefault(x => x.Id == questionId)
                ?? throw new BlitzDuelException("კითხვა ვერ მოიძებნა.", 404);

            var isCorrect = selectedIndex == q.CorrectOptionIndex;
            var pointsAwarded = 0;

            if (status == "active" && !player.AnsweredQuestionIds.Contains(questionId))
            {
                player.AnsweredQuestionIds.Add(questionId);
                player.AnsweredCount += 1;

                if (isCorrect)
                {
                    player.CorrectCount += 1;
                    player.Streak += 1;
                    if (player.Streak > player.BestStreak) player.BestStreak = player.Streak;
                    var streakBonus = Math.Min(100, player.Streak * 20);
                    pointsAwarded = 100 + streakBonus;
                    player.Score += pointsAwarded;
                }
                else
                {
                    player.Streak = 0;
                }

                if (player.AnsweredCount >= room.Questions.Count)
                    player.IsFinished = true;

                if (room.Players.Count >= 2 && room.Players.All(p => p.IsFinished))
                    room.ManuallyFinished = true;
            }

            return new DuelAnswerResultDto(
                IsCorrect: isCorrect,
                CorrectOptionIndex: q.CorrectOptionIndex,
                Explanation: q.Explanation,
                PointsAwarded: pointsAwarded,
                Duel: ToDto(room)
            );
        }
    }

    private static string ComputeStatus(DuelRoomInternal room)
    {
        if (room.Players.Count < 2) return "waiting";
        if (room.ManuallyFinished) return "finished";
        if (room.EndsAtUtc.HasValue && DateTime.UtcNow >= room.EndsAtUtc.Value) return "finished";
        return "active";
    }

    private static DuelRoomDto ToDto(DuelRoomInternal room)
    {
        var status = ComputeStatus(room);
        var durationSec = room.DurationMinutes * 60;
        var remainingSec = status == "waiting"
            ? durationSec
            : status == "finished"
                ? 0
                : Math.Max(0, (int)Math.Ceiling((room.EndsAtUtc!.Value - DateTime.UtcNow).TotalSeconds));

        Guid? winnerId = null;
        var isDraw = false;
        if (status == "finished" && room.Players.Count >= 2)
        {
            var p1 = room.Players[0];
            var p2 = room.Players[1];
            if (p1.Score > p2.Score) winnerId = p1.UserId;
            else if (p2.Score > p1.Score) winnerId = p2.UserId;
            else isDraw = true;
        }

        return new DuelRoomDto(
            Code: room.Code,
            Status: status,
            DurationMinutes: room.DurationMinutes,
            DurationSeconds: durationSec,
            RemainingSeconds: remainingSec,
            Category: room.Category,
            CreatorUserId: room.CreatorUserId,
            CreatedAtUtc: room.CreatedAtUtc,
            StartedAtUtc: room.StartedAtUtc,
            EndsAtUtc: room.EndsAtUtc,
            Players: room.Players.Select(p => new DuelPlayerDto(
                p.UserId, p.DisplayName, p.Score, p.Streak, p.BestStreak, p.AnsweredCount, p.CorrectCount, p.IsFinished
            )).ToList(),
            Questions: room.Questions.Select(q => new DuelQuestionDto(
                q.Id, q.Category, q.Difficulty, q.Badge, q.QuestionText, q.Options
            )).ToList(),
            WinnerUserId: winnerId,
            IsDraw: isDraw
        );
    }
}

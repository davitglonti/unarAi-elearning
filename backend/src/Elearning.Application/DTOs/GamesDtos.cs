namespace Elearning.Application.DTOs;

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

public sealed class BlitzCategoryStatDto
{
    public string Category { get; set; } = string.Empty;
    public int Count { get; set; }
}

public sealed class BlitzStatsResponseDto
{
    public int TotalQuestions { get; set; }
    public List<BlitzCategoryStatDto> Categories { get; set; } = [];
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
    public int DailyLimit { get; set; } = 3;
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
    public int DailyLimit { get; set; } = 3;
    public bool IsPro { get; set; }
    public int AttemptsUsedToday { get; set; }
    public int? AttemptsRemainingToday { get; set; }
}

public sealed class StartGameAttemptResult
{
    public bool LimitReached { get; set; }
    public StartGameAttemptResponseDto? Attempt { get; set; }
    public int AttemptsUsedToday { get; set; }
    public int DailyLimit { get; set; } = 3;
    public string DayKey { get; set; } = string.Empty;
    public string? ErrorMessage { get; set; }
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
    public List<LeaderboardEntryDto> Entries { get; set; } = [];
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

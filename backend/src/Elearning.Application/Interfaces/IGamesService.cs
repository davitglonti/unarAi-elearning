using Elearning.Application.DTOs;

namespace Elearning.Application.Interfaces;

/// <summary>
/// Business logic for mini-game question pools, attempt limits, score recording, and leaderboards.
/// </summary>
public interface IGamesService
{
    Task<BlitzQuestionsResponseDto> GetBlitzQuestionsAsync(int count, string? category, string? difficulty, string? excludeIds);
    Task<BlitzStatsResponseDto> GetBlitzStatsAsync();
    Task<MatchPairsResponseDto> GetMatchPairsAsync(int count, string? category, string? difficulty, string? excludeIds);
    Task<OrderChallengesResponseDto> GetOrderChallengesAsync(int count, string? category, string? difficulty, string? excludeIds);
    Task<GameSummaryResponseDto?> GetGameSummaryAsync(string gameType, Guid? userId);
    Task<(bool InvalidGameType, StartGameAttemptResult? Result)> StartGameAttemptAsync(string gameType, Guid userId);
    Task<GameSummaryResponseDto?> SubmitGameScoreAsync(string gameType, Guid userId, SubmitGameScoreRequestDto req);
    Task<GameLeaderboardResponseDto?> GetLeaderboardAsync(string gameType, string? period, int limit, Guid? currentUserId);
    Task<List<GameChampionEntryDto>> GetChampionsAsync(string? period, Guid? currentUserId);
}

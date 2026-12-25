using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// General knowledge sequence challenge stored in the database for the randomized Order the Steps mini-game.
/// StepsJson holds a JSON array of steps in the correct chronological/logical order.
/// </summary>
public class GeneralOrderChallenge : BaseEntity
{
    public string Category { get; set; } = "general"; // georgia_history | history | geography | science | general
    public string Difficulty { get; set; } = "beginner"; // beginner | intermediate | advanced
    public string Badge { get; set; } = "ზოგადი";
    public string Title { get; set; } = string.Empty;
    public string StepsJson { get; set; } = "[]";
    public string Explanation { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

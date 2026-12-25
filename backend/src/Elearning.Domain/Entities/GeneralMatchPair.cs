using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// General knowledge term-definition pair stored in the database for the randomized Match mini-game.
/// </summary>
public class GeneralMatchPair : BaseEntity
{
    public string Category { get; set; } = "general"; // flags | georgia_history | geography | science | general
    public string Difficulty { get; set; } = "beginner"; // beginner | intermediate | advanced
    public string Badge { get; set; } = "ზოგადი";
    public string Term { get; set; } = string.Empty;
    public string Definition { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

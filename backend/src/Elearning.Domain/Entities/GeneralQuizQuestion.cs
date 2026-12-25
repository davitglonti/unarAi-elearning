using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// General knowledge and domain-specific multiple-choice question stored in the database for the endless Blitz mini-game.
/// </summary>
public class GeneralQuizQuestion : BaseEntity
{
    public string Category { get; set; } = "general"; // general | ai | programming | cloud | design | business | photography | science | history | logic
    public string Difficulty { get; set; } = "beginner"; // beginner | intermediate | advanced
    public string Badge { get; set; } = "ზოგადი";
    public string QuestionText { get; set; } = string.Empty;
    public string OptionsJson { get; set; } = "[]";
    public int CorrectOptionIndex { get; set; }
    public string Explanation { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

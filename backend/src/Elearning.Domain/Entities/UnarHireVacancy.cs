using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Admin/partner vacancy definition used to rank candidates by strength
/// across uploaded CVs, skills, and verified UnarHire interview scores.
/// </summary>
public class UnarHireVacancy : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string? CompanyName { get; set; }
    public string? Description { get; set; }
    public string RequiredSkillsJson { get; set; } = "[]";
    public string MinLevel { get; set; } = "Starter";
    public int MinScore { get; set; }
    public Guid? PreferredCourseId { get; set; }
    public Course? PreferredCourse { get; set; }
    public bool RequireUploadedCv { get; set; }
    public bool IsActive { get; set; } = true;
}

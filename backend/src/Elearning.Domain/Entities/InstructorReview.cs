using Elearning.Domain.Common;

namespace Elearning.Domain.Entities;

/// <summary>
/// Direct student rating and review for an instructor, allowed only after completing at least one of the instructor's courses.
/// </summary>
public class InstructorReview : BaseEntity
{
    public Guid InstructorId { get; set; }
    public User? Instructor { get; set; }

    public Guid StudentId { get; set; }
    public User? Student { get; set; }

    public int Rating { get; set; } // 1 to 5
    public string Comment { get; set; } = string.Empty;
}

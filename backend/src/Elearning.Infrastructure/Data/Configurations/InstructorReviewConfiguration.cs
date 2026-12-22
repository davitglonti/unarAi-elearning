using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Elearning.Infrastructure.Data.Configurations;

internal sealed class InstructorReviewConfiguration : IEntityTypeConfiguration<InstructorReview>
{
    public void Configure(EntityTypeBuilder<InstructorReview> entity)
    {
        entity.Property(r => r.Comment).IsRequired().HasMaxLength(1500);
        entity.HasIndex(r => new { r.InstructorId, r.StudentId }).IsUnique();
        entity.HasIndex(r => new { r.InstructorId, r.CreatedAt });

        entity.HasOne(r => r.Instructor)
              .WithMany()
              .HasForeignKey(r => r.InstructorId)
              .OnDelete(DeleteBehavior.Cascade);

        entity.HasOne(r => r.Student)
              .WithMany()
              .HasForeignKey(r => r.StudentId)
              .OnDelete(DeleteBehavior.Cascade);
    }
}

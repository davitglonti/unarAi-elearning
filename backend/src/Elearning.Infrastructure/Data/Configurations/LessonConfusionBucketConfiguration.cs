using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Elearning.Infrastructure.Data.Configurations;

public class LessonConfusionBucketConfiguration : IEntityTypeConfiguration<LessonConfusionBucket>
{
    public void Configure(EntityTypeBuilder<LessonConfusionBucket> builder)
    {
        builder.ToTable("LessonConfusionBuckets");
        builder.HasKey(b => b.Id);
        builder.HasIndex(b => new { b.LessonId, b.BucketStartSec }).IsUnique();
        builder.Property(b => b.SeenUserIdsJson).IsRequired().HasDefaultValue("[]");

        builder.HasOne(b => b.Lesson)
            .WithMany()
            .HasForeignKey(b => b.LessonId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

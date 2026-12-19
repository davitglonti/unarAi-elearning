using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Elearning.Infrastructure.Data.Configurations;

public class InstructorMediaAssetConfiguration : IEntityTypeConfiguration<InstructorMediaAsset>
{
    public void Configure(EntityTypeBuilder<InstructorMediaAsset> builder)
    {
        builder.HasKey(x => x.Id);
        builder.Property(x => x.FileHash).HasMaxLength(200).IsRequired();
        builder.Property(x => x.OriginalFileName).HasMaxLength(300).IsRequired();
        builder.Property(x => x.BunnyVideoId).HasMaxLength(128);
        builder.Property(x => x.VideoUrl).HasMaxLength(1000).IsRequired();
        builder.Property(x => x.AnalysisStatus).HasMaxLength(32).IsRequired();
        builder.Property(x => x.SuggestedTitle).HasMaxLength(300);
        builder.Property(x => x.SuggestedDescription).HasMaxLength(1500);
        builder.Property(x => x.ErrorMessage).HasMaxLength(1000);

        builder.HasIndex(x => new { x.InstructorId, x.FileHash });
        builder.HasIndex(x => new { x.InstructorId, x.CreatedAt });
        builder.HasIndex(x => x.AnalysisStatus);

        builder.HasOne(x => x.Instructor)
            .WithMany()
            .HasForeignKey(x => x.InstructorId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

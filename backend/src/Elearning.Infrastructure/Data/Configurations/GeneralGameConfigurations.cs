using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Elearning.Infrastructure.Data.Configurations;

internal sealed class GeneralMatchPairConfiguration : IEntityTypeConfiguration<GeneralMatchPair>
{
    public void Configure(EntityTypeBuilder<GeneralMatchPair> entity)
    {
        entity.ToTable("GeneralMatchPairs");
        entity.Property(p => p.Category).IsRequired().HasMaxLength(64);
        entity.Property(p => p.Difficulty).IsRequired().HasMaxLength(32);
        entity.Property(p => p.Badge).IsRequired().HasMaxLength(64);
        entity.Property(p => p.Term).IsRequired().HasMaxLength(160);
        entity.Property(p => p.Definition).IsRequired().HasMaxLength(280);
        entity.Property(p => p.IsActive).HasDefaultValue(true);

        entity.HasIndex(p => new { p.Category, p.Difficulty, p.IsActive });
        entity.HasIndex(p => new { p.Term, p.Definition }).IsUnique();
    }
}

internal sealed class GeneralOrderChallengeConfiguration : IEntityTypeConfiguration<GeneralOrderChallenge>
{
    public void Configure(EntityTypeBuilder<GeneralOrderChallenge> entity)
    {
        entity.ToTable("GeneralOrderChallenges");
        entity.Property(c => c.Category).IsRequired().HasMaxLength(64);
        entity.Property(c => c.Difficulty).IsRequired().HasMaxLength(32);
        entity.Property(c => c.Badge).IsRequired().HasMaxLength(64);
        entity.Property(c => c.Title).IsRequired().HasMaxLength(280);
        entity.Property(c => c.StepsJson).IsRequired().HasMaxLength(2000);
        entity.Property(c => c.Explanation).IsRequired().HasMaxLength(800);
        entity.Property(c => c.IsActive).HasDefaultValue(true);

        entity.HasIndex(c => new { c.Category, c.Difficulty, c.IsActive });
        entity.HasIndex(c => c.Title).IsUnique();
    }
}

internal sealed class GameScoreRecordConfiguration : IEntityTypeConfiguration<GameScoreRecord>
{
    public void Configure(EntityTypeBuilder<GameScoreRecord> entity)
    {
        entity.ToTable("GameScoreRecords");
        entity.Property(r => r.GameType).IsRequired().HasMaxLength(32);
        entity.Property(r => r.Category).IsRequired().HasMaxLength(64);
        entity.Property(r => r.DayKey).IsRequired().HasMaxLength(16);

        entity.HasOne(r => r.User)
            .WithMany()
            .HasForeignKey(r => r.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        entity.HasIndex(r => new { r.GameType, r.UserId, r.DayKey });
        entity.HasIndex(r => new { r.GameType, r.IsCompleted, r.PlayedAt });
        entity.HasIndex(r => new { r.GameType, r.IsCompleted, r.Score });
    }
}

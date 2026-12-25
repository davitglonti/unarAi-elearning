using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Elearning.Infrastructure.Data.Configurations;

internal sealed class GeneralQuizQuestionConfiguration : IEntityTypeConfiguration<GeneralQuizQuestion>
{
    public void Configure(EntityTypeBuilder<GeneralQuizQuestion> entity)
    {
        entity.ToTable("GeneralQuizQuestions");
        entity.Property(q => q.Category).IsRequired().HasMaxLength(64);
        entity.Property(q => q.Difficulty).IsRequired().HasMaxLength(32);
        entity.Property(q => q.Badge).IsRequired().HasMaxLength(64);
        entity.Property(q => q.QuestionText).IsRequired().HasMaxLength(500);
        entity.Property(q => q.OptionsJson).IsRequired().HasMaxLength(2000);
        entity.Property(q => q.Explanation).IsRequired().HasMaxLength(800);
        entity.Property(q => q.IsActive).HasDefaultValue(true);

        entity.HasIndex(q => new { q.Category, q.Difficulty, q.IsActive });
        entity.HasIndex(q => q.QuestionText).IsUnique();
    }
}

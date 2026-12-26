using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Elearning.Infrastructure.Data.Configurations;

public class StudyPartyRoomConfiguration : IEntityTypeConfiguration<StudyPartyRoom>
{
    public void Configure(EntityTypeBuilder<StudyPartyRoom> builder)
    {
        builder.ToTable("StudyPartyRooms");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.Code).IsRequired().HasMaxLength(16);
        builder.HasIndex(r => r.Code).IsUnique();
        builder.HasIndex(r => new { r.HostUserId, r.IsActive });

        builder.HasOne(r => r.HostUser)
            .WithMany()
            .HasForeignKey(r => r.HostUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(r => r.Course)
            .WithMany()
            .HasForeignKey(r => r.CourseId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(r => r.Lesson)
            .WithMany()
            .HasForeignKey(r => r.LessonId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class StudyPartyMemberConfiguration : IEntityTypeConfiguration<StudyPartyMember>
{
    public void Configure(EntityTypeBuilder<StudyPartyMember> builder)
    {
        builder.ToTable("StudyPartyMembers");
        builder.HasKey(m => m.Id);
        builder.Property(m => m.Role).IsRequired().HasMaxLength(16);
        builder.Property(m => m.MonthKey).IsRequired().HasMaxLength(16);

        builder.HasIndex(m => new { m.RoomId, m.UserId }).IsUnique();
        builder.HasIndex(m => new { m.UserId, m.MonthKey, m.UsedFreeGuestPass });

        builder.HasOne(m => m.Room)
            .WithMany(r => r.Members)
            .HasForeignKey(m => m.RoomId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(m => m.User)
            .WithMany()
            .HasForeignKey(m => m.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class StudyPartyMessageConfiguration : IEntityTypeConfiguration<StudyPartyMessage>
{
    public void Configure(EntityTypeBuilder<StudyPartyMessage> builder)
    {
        builder.ToTable("StudyPartyMessages");
        builder.HasKey(m => m.Id);
        builder.Property(m => m.SenderName).IsRequired().HasMaxLength(128);
        builder.Property(m => m.MessageType).IsRequired().HasMaxLength(24);
        builder.Property(m => m.Content).IsRequired().HasMaxLength(8000);

        builder.HasIndex(m => new { m.RoomId, m.SentAtUtc });

        builder.HasOne(m => m.Room)
            .WithMany(r => r.Messages)
            .HasForeignKey(m => m.RoomId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(m => m.User)
            .WithMany()
            .HasForeignKey(m => m.UserId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

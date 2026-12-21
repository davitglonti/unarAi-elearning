using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Elearning.Infrastructure.Data.Configurations;

public class CareerTrackConfiguration : IEntityTypeConfiguration<CareerTrack>
{
    public void Configure(EntityTypeBuilder<CareerTrack> builder)
    {
        builder.HasIndex(t => t.Slug).IsUnique().HasFilter("\"IsDeleted\" = false");
        builder.Property(t => t.Title).HasMaxLength(200).IsRequired();
        builder.Property(t => t.Slug).HasMaxLength(160).IsRequired();
        builder.Property(t => t.Subtitle).HasMaxLength(400);
        builder.Property(t => t.Level).HasMaxLength(50);
        builder.Property(t => t.TargetRole).HasMaxLength(160);
        builder.Property(t => t.CapstoneTitle).HasMaxLength(200);
    }
}

public class CareerTrackCourseConfiguration : IEntityTypeConfiguration<CareerTrackCourse>
{
    public void Configure(EntityTypeBuilder<CareerTrackCourse> builder)
    {
        builder.HasIndex(tc => new { tc.TrackId, tc.CourseId }).IsUnique().HasFilter("\"IsDeleted\" = false");
        builder.HasOne(tc => tc.Track)
            .WithMany(t => t.Courses)
            .HasForeignKey(tc => tc.TrackId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(tc => tc.Course)
            .WithMany()
            .HasForeignKey(tc => tc.CourseId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class CareerTrackEnrollmentConfiguration : IEntityTypeConfiguration<CareerTrackEnrollment>
{
    public void Configure(EntityTypeBuilder<CareerTrackEnrollment> builder)
    {
        builder.HasIndex(e => new { e.UserId, e.TrackId }).IsUnique().HasFilter("\"IsDeleted\" = false");
        builder.HasOne(e => e.Track)
            .WithMany(t => t.Enrollments)
            .HasForeignKey(e => e.TrackId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(e => e.User)
            .WithMany()
            .HasForeignKey(e => e.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class TrackCapstoneSubmissionConfiguration : IEntityTypeConfiguration<TrackCapstoneSubmission>
{
    public void Configure(EntityTypeBuilder<TrackCapstoneSubmission> builder)
    {
        builder.HasIndex(s => new { s.UserId, s.TrackId });
        builder.Property(s => s.ProjectUrl).HasMaxLength(500).IsRequired();
        builder.Property(s => s.Status).HasMaxLength(40).IsRequired();

        builder.HasOne(s => s.Track)
            .WithMany(t => t.CapstoneSubmissions)
            .HasForeignKey(s => s.TrackId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(s => s.User)
            .WithMany()
            .HasForeignKey(s => s.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class TrackCertificateConfiguration : IEntityTypeConfiguration<TrackCertificate>
{
    public void Configure(EntityTypeBuilder<TrackCertificate> builder)
    {
        builder.HasIndex(c => new { c.UserId, c.TrackId }).IsUnique();
        builder.HasIndex(c => c.CertificateNumber).IsUnique();
        builder.HasIndex(c => c.VerificationHash).IsUnique();

        builder.Property(c => c.CertificateNumber).HasMaxLength(80).IsRequired();
        builder.Property(c => c.VerificationHash).HasMaxLength(128).IsRequired();

        builder.HasOne(c => c.Track)
            .WithMany(t => t.Certificates)
            .HasForeignKey(c => c.TrackId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(c => c.User)
            .WithMany()
            .HasForeignKey(c => c.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

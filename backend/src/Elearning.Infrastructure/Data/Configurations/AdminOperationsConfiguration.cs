using Elearning.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Elearning.Infrastructure.Data.Configurations;

public class AdminAuditLogConfiguration : IEntityTypeConfiguration<AdminAuditLog>
{
    public void Configure(EntityTypeBuilder<AdminAuditLog> builder)
    {
        builder.HasKey(x => x.Id);
        builder.Property(x => x.AdminEmail).HasMaxLength(256).IsRequired();
        builder.Property(x => x.Action).HasMaxLength(100).IsRequired();
        builder.Property(x => x.TargetType).HasMaxLength(80).IsRequired();
        builder.Property(x => x.TargetId).HasMaxLength(128);
        builder.Property(x => x.TargetLabel).HasMaxLength(256);
        builder.Property(x => x.Details).HasMaxLength(2000);
        builder.Property(x => x.IpAddress).HasMaxLength(64);
        builder.HasIndex(x => x.CreatedAt);
        builder.HasIndex(x => x.Action);
        builder.HasIndex(x => x.AdminUserId);
    }
}

public class InstructorPayoutRecordConfiguration : IEntityTypeConfiguration<InstructorPayoutRecord>
{
    public void Configure(EntityTypeBuilder<InstructorPayoutRecord> builder)
    {
        builder.HasKey(x => x.Id);
        builder.Property(x => x.PeriodMonth).HasMaxLength(7).IsRequired();
        builder.Property(x => x.AmountGel).HasPrecision(18, 2);
        builder.Property(x => x.Status).HasMaxLength(32).IsRequired();
        builder.Property(x => x.BankIban).HasMaxLength(64);
        builder.Property(x => x.TransferReference).HasMaxLength(128);
        builder.Property(x => x.AdminNote).HasMaxLength(1000);
        builder.HasIndex(x => new { x.InstructorId, x.PeriodMonth }).IsUnique();
        builder.HasOne(x => x.Instructor)
            .WithMany()
            .HasForeignKey(x => x.InstructorId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

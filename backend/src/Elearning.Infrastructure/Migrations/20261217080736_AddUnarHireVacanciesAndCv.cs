using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Elearning.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddUnarHireVacanciesAndCv : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CustomCvNotes",
                table: "UnarPassProfiles",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "CvUpdatedAt",
                table: "UnarPassProfiles",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "UploadedCvFileName",
                table: "UnarPassProfiles",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "UploadedCvUrl",
                table: "UnarPassProfiles",
                type: "text",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "UnarHireVacancies",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    CompanyName = table.Column<string>(type: "text", nullable: true),
                    Description = table.Column<string>(type: "text", nullable: true),
                    RequiredSkillsJson = table.Column<string>(type: "text", nullable: false),
                    MinLevel = table.Column<string>(type: "text", nullable: false),
                    MinScore = table.Column<int>(type: "integer", nullable: false),
                    PreferredCourseId = table.Column<Guid>(type: "uuid", nullable: true),
                    RequireUploadedCv = table.Column<bool>(type: "boolean", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    DeletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ConcurrencyStamp = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UnarHireVacancies", x => x.Id);
                    table.ForeignKey(
                        name: "FK_UnarHireVacancies_Courses_PreferredCourseId",
                        column: x => x.PreferredCourseId,
                        principalTable: "Courses",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateIndex(
                name: "IX_UnarHireVacancies_PreferredCourseId",
                table: "UnarHireVacancies",
                column: "PreferredCourseId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "UnarHireVacancies");

            migrationBuilder.DropColumn(
                name: "CustomCvNotes",
                table: "UnarPassProfiles");

            migrationBuilder.DropColumn(
                name: "CvUpdatedAt",
                table: "UnarPassProfiles");

            migrationBuilder.DropColumn(
                name: "UploadedCvFileName",
                table: "UnarPassProfiles");

            migrationBuilder.DropColumn(
                name: "UploadedCvUrl",
                table: "UnarPassProfiles");
        }
    }
}

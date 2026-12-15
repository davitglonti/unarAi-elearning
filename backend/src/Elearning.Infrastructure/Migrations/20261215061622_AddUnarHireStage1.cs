using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Elearning.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddUnarHireStage1 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "UnarHireInterviews",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    CourseId = table.Column<Guid>(type: "uuid", nullable: false),
                    Language = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    AssessedLevel = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    OverallScore = table.Column<int>(type: "integer", nullable: false),
                    TechnicalDepthScore = table.Column<int>(type: "integer", nullable: false),
                    PracticalThinkingScore = table.Column<int>(type: "integer", nullable: false),
                    CommunicationScore = table.Column<int>(type: "integer", nullable: false),
                    DurationSeconds = table.Column<int>(type: "integer", nullable: false),
                    StudentWordCount = table.Column<int>(type: "integer", nullable: false),
                    TranscriptJson = table.Column<string>(type: "text", nullable: true),
                    StrengthsJson = table.Column<string>(type: "text", nullable: true),
                    WeakTopicsJson = table.Column<string>(type: "text", nullable: true),
                    Summary = table.Column<string>(type: "text", nullable: true),
                    StartedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CompletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    DeletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ConcurrencyStamp = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UnarHireInterviews", x => x.Id);
                    table.ForeignKey(
                        name: "FK_UnarHireInterviews_Courses_CourseId",
                        column: x => x.CourseId,
                        principalTable: "Courses",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_UnarHireInterviews_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "UnarPassProfiles",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    PublicSlug = table.Column<string>(type: "character varying(140)", maxLength: 140, nullable: false),
                    LatestInterviewId = table.Column<Guid>(type: "uuid", nullable: true),
                    Headline = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    SkillsJson = table.Column<string>(type: "text", nullable: true),
                    AiCvJson = table.Column<string>(type: "text", nullable: true),
                    IsDiscoverableByEmployers = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    DeletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ConcurrencyStamp = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UnarPassProfiles", x => x.Id);
                    table.ForeignKey(
                        name: "FK_UnarPassProfiles_UnarHireInterviews_LatestInterviewId",
                        column: x => x.LatestInterviewId,
                        principalTable: "UnarHireInterviews",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_UnarPassProfiles_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_UnarHireInterviews_CourseId",
                table: "UnarHireInterviews",
                column: "CourseId");

            migrationBuilder.CreateIndex(
                name: "IX_UnarHireInterviews_UserId_CourseId",
                table: "UnarHireInterviews",
                columns: new[] { "UserId", "CourseId" });

            migrationBuilder.CreateIndex(
                name: "IX_UnarHireInterviews_UserId_CreatedAt",
                table: "UnarHireInterviews",
                columns: new[] { "UserId", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_UnarPassProfiles_LatestInterviewId",
                table: "UnarPassProfiles",
                column: "LatestInterviewId");

            migrationBuilder.CreateIndex(
                name: "IX_UnarPassProfiles_PublicSlug",
                table: "UnarPassProfiles",
                column: "PublicSlug",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UnarPassProfiles_UserId",
                table: "UnarPassProfiles",
                column: "UserId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "UnarPassProfiles");

            migrationBuilder.DropTable(
                name: "UnarHireInterviews");
        }
    }
}

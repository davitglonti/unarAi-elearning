using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Elearning.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddLessonConfusionBuckets : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "LessonConfusionBuckets",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    LessonId = table.Column<Guid>(type: "uuid", nullable: false),
                    BucketStartSec = table.Column<int>(type: "integer", nullable: false),
                    RewindCount = table.Column<int>(type: "integer", nullable: false),
                    PauseCount = table.Column<int>(type: "integer", nullable: false),
                    AiAskCount = table.Column<int>(type: "integer", nullable: false),
                    UniqueUsersCount = table.Column<int>(type: "integer", nullable: false),
                    SeenUserIdsJson = table.Column<string>(type: "text", nullable: false, defaultValue: "[]"),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    DeletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ConcurrencyStamp = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LessonConfusionBuckets", x => x.Id);
                    table.ForeignKey(
                        name: "FK_LessonConfusionBuckets_Lessons_LessonId",
                        column: x => x.LessonId,
                        principalTable: "Lessons",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LessonConfusionBuckets_LessonId_BucketStartSec",
                table: "LessonConfusionBuckets",
                columns: new[] { "LessonId", "BucketStartSec" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "LessonConfusionBuckets");
        }
    }
}

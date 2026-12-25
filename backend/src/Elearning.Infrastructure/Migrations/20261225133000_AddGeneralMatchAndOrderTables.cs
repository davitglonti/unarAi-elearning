using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Elearning.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddGeneralMatchAndOrderTables : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "GeneralMatchPairs",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Category = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Difficulty = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    Badge = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Term = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    Definition = table.Column<string>(type: "character varying(280)", maxLength: 280, nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    DeletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ConcurrencyStamp = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GeneralMatchPairs", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "GeneralOrderChallenges",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Category = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Difficulty = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    Badge = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Title = table.Column<string>(type: "character varying(280)", maxLength: 280, nullable: false),
                    StepsJson = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    Explanation = table.Column<string>(type: "character varying(800)", maxLength: 800, nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    DeletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ConcurrencyStamp = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GeneralOrderChallenges", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_GeneralMatchPairs_Category_Difficulty_IsActive",
                table: "GeneralMatchPairs",
                columns: new[] { "Category", "Difficulty", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_GeneralMatchPairs_Term_Definition",
                table: "GeneralMatchPairs",
                columns: new[] { "Term", "Definition" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_GeneralOrderChallenges_Category_Difficulty_IsActive",
                table: "GeneralOrderChallenges",
                columns: new[] { "Category", "Difficulty", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_GeneralOrderChallenges_Title",
                table: "GeneralOrderChallenges",
                column: "Title",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "GeneralMatchPairs");

            migrationBuilder.DropTable(
                name: "GeneralOrderChallenges");
        }
    }
}

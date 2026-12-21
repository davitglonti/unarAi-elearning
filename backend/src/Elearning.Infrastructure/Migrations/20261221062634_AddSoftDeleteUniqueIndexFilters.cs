using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Elearning.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddSoftDeleteUniqueIndexFilters : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Users_Email",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Users_ReferralCode",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_UserDevices_UserId_DeviceId",
                table: "UserDevices");

            migrationBuilder.DropIndex(
                name: "IX_UserCourseStarts_UserId_CourseId",
                table: "UserCourseStarts");

            migrationBuilder.DropIndex(
                name: "IX_Reviews_UserId_CourseId",
                table: "Reviews");

            migrationBuilder.DropIndex(
                name: "IX_PromoCodes_Code",
                table: "PromoCodes");

            migrationBuilder.DropIndex(
                name: "IX_Enrollments_UserId_CourseId",
                table: "Enrollments");

            migrationBuilder.DropIndex(
                name: "IX_Certificates_UserId_CourseId",
                table: "Certificates");

            migrationBuilder.DropIndex(
                name: "IX_Categories_Slug",
                table: "Categories");

            migrationBuilder.DropIndex(
                name: "IX_CareerTracks_Slug",
                table: "CareerTracks");

            migrationBuilder.DropIndex(
                name: "IX_CareerTrackEnrollments_UserId_TrackId",
                table: "CareerTrackEnrollments");

            migrationBuilder.DropIndex(
                name: "IX_CareerTrackCourses_TrackId_CourseId",
                table: "CareerTrackCourses");

            migrationBuilder.DropIndex(
                name: "IX_BlogPostLikes_PostSlug_UserId",
                table: "BlogPostLikes");

            migrationBuilder.CreateIndex(
                name: "IX_Users_Email",
                table: "Users",
                column: "Email",
                unique: true,
                filter: "\"IsDeleted\" = false");

            migrationBuilder.CreateIndex(
                name: "IX_Users_ReferralCode",
                table: "Users",
                column: "ReferralCode",
                unique: true,
                filter: "\"ReferralCode\" IS NOT NULL AND \"IsDeleted\" = false");

            migrationBuilder.CreateIndex(
                name: "IX_UserDevices_UserId_DeviceId",
                table: "UserDevices",
                columns: new[] { "UserId", "DeviceId" },
                unique: true,
                filter: "\"IsDeleted\" = false");

            migrationBuilder.CreateIndex(
                name: "IX_UserCourseStarts_UserId_CourseId",
                table: "UserCourseStarts",
                columns: new[] { "UserId", "CourseId" },
                unique: true,
                filter: "\"IsDeleted\" = false");

            migrationBuilder.CreateIndex(
                name: "IX_Reviews_UserId_CourseId",
                table: "Reviews",
                columns: new[] { "UserId", "CourseId" },
                unique: true,
                filter: "\"IsDeleted\" = false");

            migrationBuilder.CreateIndex(
                name: "IX_PromoCodes_Code",
                table: "PromoCodes",
                column: "Code",
                unique: true,
                filter: "\"IsDeleted\" = false");

            migrationBuilder.CreateIndex(
                name: "IX_Enrollments_UserId_CourseId",
                table: "Enrollments",
                columns: new[] { "UserId", "CourseId" },
                unique: true,
                filter: "\"IsDeleted\" = false");

            migrationBuilder.CreateIndex(
                name: "IX_Certificates_UserId_CourseId",
                table: "Certificates",
                columns: new[] { "UserId", "CourseId" },
                unique: true,
                filter: "\"IsDeleted\" = false");

            migrationBuilder.CreateIndex(
                name: "IX_Categories_Slug",
                table: "Categories",
                column: "Slug",
                unique: true,
                filter: "\"IsDeleted\" = false");

            migrationBuilder.CreateIndex(
                name: "IX_CareerTracks_Slug",
                table: "CareerTracks",
                column: "Slug",
                unique: true,
                filter: "\"IsDeleted\" = false");

            migrationBuilder.CreateIndex(
                name: "IX_CareerTrackEnrollments_UserId_TrackId",
                table: "CareerTrackEnrollments",
                columns: new[] { "UserId", "TrackId" },
                unique: true,
                filter: "\"IsDeleted\" = false");

            migrationBuilder.CreateIndex(
                name: "IX_CareerTrackCourses_TrackId_CourseId",
                table: "CareerTrackCourses",
                columns: new[] { "TrackId", "CourseId" },
                unique: true,
                filter: "\"IsDeleted\" = false");

            migrationBuilder.CreateIndex(
                name: "IX_BlogPostLikes_PostSlug_UserId",
                table: "BlogPostLikes",
                columns: new[] { "PostSlug", "UserId" },
                unique: true,
                filter: "\"IsDeleted\" = false");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Users_Email",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Users_ReferralCode",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_UserDevices_UserId_DeviceId",
                table: "UserDevices");

            migrationBuilder.DropIndex(
                name: "IX_UserCourseStarts_UserId_CourseId",
                table: "UserCourseStarts");

            migrationBuilder.DropIndex(
                name: "IX_Reviews_UserId_CourseId",
                table: "Reviews");

            migrationBuilder.DropIndex(
                name: "IX_PromoCodes_Code",
                table: "PromoCodes");

            migrationBuilder.DropIndex(
                name: "IX_Enrollments_UserId_CourseId",
                table: "Enrollments");

            migrationBuilder.DropIndex(
                name: "IX_Certificates_UserId_CourseId",
                table: "Certificates");

            migrationBuilder.DropIndex(
                name: "IX_Categories_Slug",
                table: "Categories");

            migrationBuilder.DropIndex(
                name: "IX_CareerTracks_Slug",
                table: "CareerTracks");

            migrationBuilder.DropIndex(
                name: "IX_CareerTrackEnrollments_UserId_TrackId",
                table: "CareerTrackEnrollments");

            migrationBuilder.DropIndex(
                name: "IX_CareerTrackCourses_TrackId_CourseId",
                table: "CareerTrackCourses");

            migrationBuilder.DropIndex(
                name: "IX_BlogPostLikes_PostSlug_UserId",
                table: "BlogPostLikes");

            migrationBuilder.CreateIndex(
                name: "IX_Users_Email",
                table: "Users",
                column: "Email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Users_ReferralCode",
                table: "Users",
                column: "ReferralCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserDevices_UserId_DeviceId",
                table: "UserDevices",
                columns: new[] { "UserId", "DeviceId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserCourseStarts_UserId_CourseId",
                table: "UserCourseStarts",
                columns: new[] { "UserId", "CourseId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Reviews_UserId_CourseId",
                table: "Reviews",
                columns: new[] { "UserId", "CourseId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PromoCodes_Code",
                table: "PromoCodes",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Enrollments_UserId_CourseId",
                table: "Enrollments",
                columns: new[] { "UserId", "CourseId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Certificates_UserId_CourseId",
                table: "Certificates",
                columns: new[] { "UserId", "CourseId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Categories_Slug",
                table: "Categories",
                column: "Slug",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CareerTracks_Slug",
                table: "CareerTracks",
                column: "Slug",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CareerTrackEnrollments_UserId_TrackId",
                table: "CareerTrackEnrollments",
                columns: new[] { "UserId", "TrackId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CareerTrackCourses_TrackId_CourseId",
                table: "CareerTrackCourses",
                columns: new[] { "TrackId", "CourseId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_BlogPostLikes_PostSlug_UserId",
                table: "BlogPostLikes",
                columns: new[] { "PostSlug", "UserId" },
                unique: true);
        }
    }
}

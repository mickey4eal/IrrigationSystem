using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace IrrigationSystem.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class SeedSensors : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "Sensors",
                columns: new[] { "Id", "AlertThresholdMax", "AlertThresholdMin", "Name", "Type", "ZoneId" },
                values: new object[,]
                {
                    { 1, null, 30.0, "Front Lawn Moisture", 0, 1 },
                    { 2, null, 30.0, "Back Garden Moisture", 0, 2 },
                    { 3, null, 30.0, "Vegetable Patch Moisture", 0, 3 }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "Sensors",
                keyColumn: "Id",
                keyValue: 1);

            migrationBuilder.DeleteData(
                table: "Sensors",
                keyColumn: "Id",
                keyValue: 2);

            migrationBuilder.DeleteData(
                table: "Sensors",
                keyColumn: "Id",
                keyValue: 3);
        }
    }
}

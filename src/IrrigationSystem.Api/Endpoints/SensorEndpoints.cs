using IrrigationSystem.Domain.Entities;
using IrrigationSystem.Domain.Enums;
using IrrigationSystem.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IrrigationSystem.Api.Endpoints;

public static class SensorEndpoints
{
    public static void MapSensorEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/sensors").WithTags("Sensors");

        group.MapGet("/", async (int? zoneId, IrrigationDbContext db) =>
        {
            var query = db.Sensors.AsQueryable();
            if (zoneId is { } z) query = query.Where(s => s.ZoneId == z);
            return await query.OrderBy(s => s.ZoneId).ThenBy(s => s.Type).ToListAsync();
        });

        group.MapGet("/{id:int}", async (int id, IrrigationDbContext db) =>
            await db.Sensors.FindAsync(id) is { } sensor ? Results.Ok(sensor) : Results.NotFound());

        group.MapPost("/", async (SensorRequest req, IrrigationDbContext db) =>
        {
            if (await db.Zones.FindAsync(req.ZoneId) is null) return Results.BadRequest("Zone not found");

            var sensor = new Sensor
            {
                Name = req.Name,
                Type = req.Type,
                ZoneId = req.ZoneId,
                AlertThresholdMin = req.AlertThresholdMin,
                AlertThresholdMax = req.AlertThresholdMax
            };
            db.Sensors.Add(sensor);
            await db.SaveChangesAsync();
            return Results.Created($"/sensors/{sensor.Id}", sensor);
        }).RequireAuthorization(Roles.Admin);

        group.MapPut("/{id:int}", async (int id, SensorRequest req, IrrigationDbContext db) =>
        {
            var sensor = await db.Sensors.FindAsync(id);
            if (sensor is null) return Results.NotFound();
            if (await db.Zones.FindAsync(req.ZoneId) is null) return Results.BadRequest("Zone not found");

            sensor.Name = req.Name;
            sensor.Type = req.Type;
            sensor.ZoneId = req.ZoneId;
            sensor.AlertThresholdMin = req.AlertThresholdMin;
            sensor.AlertThresholdMax = req.AlertThresholdMax;
            await db.SaveChangesAsync();
            return Results.Ok(sensor);
        }).RequireAuthorization(Roles.Admin);

        group.MapDelete("/{id:int}", async (int id, IrrigationDbContext db) =>
        {
            var sensor = await db.Sensors.FindAsync(id);
            if (sensor is null) return Results.NotFound();
            db.Sensors.Remove(sensor);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization(Roles.Admin);
    }

    private record SensorRequest(
        string Name,
        SensorType Type,
        int ZoneId,
        double? AlertThresholdMin,
        double? AlertThresholdMax);
}

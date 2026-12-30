using IrrigationSystem.Application.Interfaces;
using IrrigationSystem.Domain.Entities;
using IrrigationSystem.Domain.Enums;
using IrrigationSystem.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IrrigationSystem.Api.Endpoints;

public static class ZoneEndpoints
{
    public static void MapZoneEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/zones").WithTags("Zones");

        group.MapGet("/", async (IrrigationDbContext db) =>
            await db.Zones
                .OrderBy(z => z.SortOrder)
                .Select(z => new ZoneResponse(z.Id, z.Name, z.Description, z.IsActive, z.SortOrder))
                .ToListAsync());

        group.MapGet("/{id:int}", async (int id, IrrigationDbContext db) =>
            await db.Zones.FindAsync(id) is { } zone ? Results.Ok(ZoneResponse.From(zone)) : Results.NotFound());

        group.MapPut("/{id:int}", async (int id, ZoneUpdateRequest req, IrrigationDbContext db) =>
        {
            var zone = await db.Zones.FindAsync(id);
            if (zone is null) return Results.NotFound();
            zone.Name = req.Name;
            zone.Description = req.Description;
            await db.SaveChangesAsync();
            return Results.Ok(ZoneResponse.From(zone));
        }).RequireAuthorization(Roles.Admin);

        group.MapGet("/{id:int}/readings", async (int id, DateTime? from, DateTime? to, IrrigationDbContext db) =>
        {
            if (await db.Zones.FindAsync(id) is null) return Results.NotFound();

            var fromUtc = from ?? DateTime.UtcNow.AddHours(-24);
            var toUtc = to ?? DateTime.UtcNow;

            var readings = await db.SensorReadings
                .Where(r => r.ZoneId == id && r.Timestamp >= fromUtc && r.Timestamp <= toUtc)
                .OrderBy(r => r.Timestamp)
                .Select(r => new { r.ZoneId, Type = r.Type.ToString(), r.Value, r.Timestamp })
                .ToListAsync();

            return Results.Ok(readings);
        });

        group.MapPost("/{id:int}/activate", async (int id, IDeviceGateway gateway, IrrigationDbContext db) =>
        {
            var zone = await db.Zones.FindAsync(id);
            if (zone is null) return Results.NotFound();
            await gateway.ActivateZoneAsync(id);
            zone.IsActive = true;
            db.IrrigationEvents.Add(new IrrigationEvent
            {
                ZoneId = id,
                StartedAt = DateTime.UtcNow,
                Trigger = IrrigationTrigger.Manual
            });
            await db.SaveChangesAsync();
            return Results.Ok(ZoneResponse.From(zone));
        }).RequireAuthorization(Roles.Admin);

        group.MapPost("/{id:int}/deactivate", async (int id, IDeviceGateway gateway, IrrigationDbContext db) =>
        {
            var zone = await db.Zones.FindAsync(id);
            if (zone is null) return Results.NotFound();
            await gateway.DeactivateZoneAsync(id);
            zone.IsActive = false;

            var openEvent = await db.IrrigationEvents
                .Where(e => e.ZoneId == id && e.Trigger == IrrigationTrigger.Manual && e.EndedAt == null)
                .OrderByDescending(e => e.StartedAt)
                .FirstOrDefaultAsync();
            if (openEvent is not null)
            {
                openEvent.EndedAt = DateTime.UtcNow;
                openEvent.WaterUsedLitres = await Services.WaterUsage.ComputeAsync(
                    db, id, openEvent.StartedAt, openEvent.EndedAt.Value);
            }

            await db.SaveChangesAsync();
            return Results.Ok(ZoneResponse.From(zone));
        }).RequireAuthorization(Roles.Admin);
    }

    private record ZoneUpdateRequest(string Name, string? Description);

    /// <summary>
    /// What the API returns for a zone. Returning the entity itself fails once an irrigation
    /// event is tracked: zone → events → zone is an object cycle the JSON serializer rejects.
    /// </summary>
    private record ZoneResponse(int Id, string Name, string? Description, bool IsActive, int SortOrder)
    {
        public static ZoneResponse From(Zone zone) =>
            new(zone.Id, zone.Name, zone.Description, zone.IsActive, zone.SortOrder);
    }
}

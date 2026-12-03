using IrrigationSystem.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IrrigationSystem.Api.Endpoints;

public static class EventEndpoints
{
    public static void MapEventEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/events").WithTags("Events");

        group.MapGet("/", async (int? zoneId, int? limit, IrrigationDbContext db) =>
        {
            var query = db.IrrigationEvents.AsQueryable();
            if (zoneId is { } z) query = query.Where(e => e.ZoneId == z);

            return await query
                .OrderByDescending(e => e.StartedAt)
                .Take(limit ?? 100)
                .Select(e => new
                {
                    e.Id,
                    e.ZoneId,
                    ZoneName = e.Zone.Name,
                    e.StartedAt,
                    e.EndedAt,
                    Trigger = e.Trigger.ToString(),
                    e.WaterUsedLitres
                })
                .ToListAsync();
        });
    }
}

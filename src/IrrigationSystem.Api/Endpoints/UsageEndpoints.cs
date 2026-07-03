using IrrigationSystem.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IrrigationSystem.Api.Endpoints;

public static class UsageEndpoints
{
    public static void MapUsageEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/usage").WithTags("Usage");

        group.MapGet("/daily", async (int? days, IrrigationDbContext db) =>
        {
            var window = days ?? 30;
            var from = DateTime.UtcNow.Date.AddDays(-(window - 1));

            var events = await db.IrrigationEvents
                .Where(e => e.WaterUsedLitres != null && e.StartedAt >= from)
                .Select(e => new { e.StartedAt, e.ZoneId, ZoneName = e.Zone.Name, Litres = e.WaterUsedLitres!.Value })
                .ToListAsync();

            return events
                .GroupBy(e => new { Date = DateOnly.FromDateTime(e.StartedAt), e.ZoneId, e.ZoneName })
                .Select(g => new
                {
                    Date = g.Key.Date.ToString("yyyy-MM-dd"),
                    g.Key.ZoneId,
                    g.Key.ZoneName,
                    Litres = Math.Round(g.Sum(x => x.Litres), 2)
                })
                .OrderBy(x => x.Date).ThenBy(x => x.ZoneId)
                .ToList();
        });
    }
}

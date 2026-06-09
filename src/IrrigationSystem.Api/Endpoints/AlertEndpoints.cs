using IrrigationSystem.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IrrigationSystem.Api.Endpoints;

public static class AlertEndpoints
{
    public static void MapAlertEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/alerts").WithTags("Alerts");

        group.MapGet("/", async (bool? unacknowledged, int? limit, IrrigationDbContext db) =>
        {
            var query = db.Alerts.AsQueryable();
            if (unacknowledged == true) query = query.Where(a => a.AcknowledgedAt == null);

            return await query
                .OrderByDescending(a => a.RaisedAt)
                .Take(limit ?? 50)
                .Select(a => new
                {
                    a.Id,
                    a.ZoneId,
                    Severity = a.Severity.ToString(),
                    a.Message,
                    a.RaisedAt,
                    a.AcknowledgedAt
                })
                .ToListAsync();
        });

        group.MapPost("/{id:long}/acknowledge", async (long id, IrrigationDbContext db) =>
        {
            var alert = await db.Alerts.FindAsync(id);
            if (alert is null) return Results.NotFound();
            alert.AcknowledgedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }
}

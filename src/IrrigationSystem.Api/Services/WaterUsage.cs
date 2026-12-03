using IrrigationSystem.Domain.Enums;
using IrrigationSystem.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IrrigationSystem.Api.Services;

public static class WaterUsage
{
    /// <summary>
    /// Estimates litres used in a zone over [from, to] by integrating persisted
    /// Flow readings (L/s). Each sample's flow is held constant until the next
    /// sample (or the window end). Returns 0 if no flow samples exist.
    /// </summary>
    public static async Task<double> ComputeAsync(
        IrrigationDbContext db, int zoneId, DateTime from, DateTime to, CancellationToken ct = default)
    {
        if (to <= from) return 0;

        var samples = await db.SensorReadings
            .Where(r => r.ZoneId == zoneId && r.Type == SensorType.Flow
                        && r.Timestamp >= from && r.Timestamp <= to)
            .OrderBy(r => r.Timestamp)
            .Select(r => new { r.Timestamp, r.Value })
            .ToListAsync(ct);

        if (samples.Count == 0) return 0;

        double litres = 0;

        // Lead-in: hold the first sample's flow from the window start.
        litres += samples[0].Value * (samples[0].Timestamp - from).TotalSeconds;

        for (int i = 0; i < samples.Count; i++)
        {
            var segmentEnd = i < samples.Count - 1 ? samples[i + 1].Timestamp : to;
            var seconds = (segmentEnd - samples[i].Timestamp).TotalSeconds;
            if (seconds > 0) litres += samples[i].Value * seconds;
        }

        return Math.Round(litres, 2);
    }
}

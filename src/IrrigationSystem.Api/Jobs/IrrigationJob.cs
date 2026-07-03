using IrrigationSystem.Application.Interfaces;
using IrrigationSystem.Domain.Entities;
using IrrigationSystem.Domain.Enums;
using IrrigationSystem.Infrastructure.Persistence;
using Quartz;

namespace IrrigationSystem.Api.Jobs;

[DisallowConcurrentExecution]
public class IrrigationJob(
    IDeviceGateway gateway,
    IWeatherService weather,
    IServiceScopeFactory scopeFactory,
    ILogger<IrrigationJob> logger) : IJob
{
    public const string ZoneIdKey = "ZoneId";
    public const string DurationSecondsKey = "DurationSeconds";
    public const string SkipIfMoistureAboveKey = "SkipIfMoistureAbove";

    public async Task Execute(IJobExecutionContext context)
    {
        var data = context.JobDetail.JobDataMap;
        var zoneId = data.GetInt(ZoneIdKey);
        var durationSeconds = data.GetInt(DurationSecondsKey);
        var skipThreshold = data.GetDoubleValue(SkipIfMoistureAboveKey);

        if (skipThreshold > 0)
        {
            var readings = await gateway.ReadSensorsAsync(context.CancellationToken);
            var moisture = readings
                .Where(r => r.ZoneId == zoneId && r.Type == SensorType.Moisture)
                .Select(r => r.Value)
                .FirstOrDefault(-1);

            if (moisture >= 0 && moisture > skipThreshold)
            {
                logger.LogInformation("Zone {ZoneId} skipped — moisture {Moisture:F1}% above threshold {Threshold}%",
                    zoneId, moisture, skipThreshold);
                return;
            }
        }

        var forecast = await weather.GetForecastAsync(context.CancellationToken);
        if (forecast.RainExpected)
        {
            logger.LogInformation("Zone {ZoneId} skipped — {RainMm}mm rain forecast ({Desc})",
                zoneId, forecast.RainMmNext, forecast.Description);
            return;
        }

        logger.LogInformation("Zone {ZoneId} activating for {Duration}s", zoneId, durationSeconds);
        await gateway.ActivateZoneAsync(zoneId, context.CancellationToken);

        var startedAt = DateTime.UtcNow;

        try
        {
            await Task.Delay(TimeSpan.FromSeconds(durationSeconds), context.CancellationToken);
        }
        finally
        {
            await gateway.DeactivateZoneAsync(zoneId, context.CancellationToken);
            logger.LogInformation("Zone {ZoneId} deactivated", zoneId);

            using var scope = scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<IrrigationDbContext>();
            var endedAt = DateTime.UtcNow;
            db.IrrigationEvents.Add(new IrrigationEvent
            {
                ZoneId = zoneId,
                StartedAt = startedAt,
                EndedAt = endedAt,
                Trigger = IrrigationTrigger.Schedule,
                WaterUsedLitres = await Services.WaterUsage.ComputeAsync(db, zoneId, startedAt, endedAt)
            });
            await db.SaveChangesAsync();
        }
    }
}

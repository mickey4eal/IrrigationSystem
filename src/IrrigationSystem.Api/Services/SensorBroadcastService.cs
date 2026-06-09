using IrrigationSystem.Api.Hubs;
using IrrigationSystem.Application.Interfaces;
using IrrigationSystem.Domain.Entities;
using IrrigationSystem.Infrastructure.Persistence;
using Microsoft.AspNetCore.SignalR;

namespace IrrigationSystem.Api.Services;

public class SensorBroadcastService(
    IDeviceGateway gateway,
    IHubContext<IrrigationHub> hub,
    IServiceScopeFactory scopeFactory,
    ILogger<SensorBroadcastService> logger) : BackgroundService
{
    private static readonly TimeSpan PersistInterval = TimeSpan.FromSeconds(30);
    private DateTime _lastPersist = DateTime.MinValue;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("Sensor broadcast service started");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var readings = await gateway.ReadSensorsAsync(stoppingToken);
                if (readings.Count > 0)
                {
                    var payload = readings.Select(r => new
                    {
                        r.ZoneId,
                        Type = r.Type.ToString(),
                        r.Value,
                        Timestamp = r.Timestamp
                    });
                    await hub.Clients.All.SendAsync("OnSensorReading", payload, stoppingToken);

                    var now = DateTime.UtcNow;
                    if (now - _lastPersist >= PersistInterval)
                    {
                        await PersistAsync(readings, stoppingToken);
                        _lastPersist = now;
                    }
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Error broadcasting sensor readings");
            }

            await Task.Delay(500, stoppingToken);
        }
    }

    private async Task PersistAsync(
        IReadOnlyList<(int ZoneId, Domain.Enums.SensorType Type, double Value, DateTime Timestamp)> readings,
        CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IrrigationDbContext>();

        db.SensorReadings.AddRange(readings.Select(r => new SensorReading
        {
            ZoneId = r.ZoneId,
            Type = r.Type,
            Value = r.Value,
            Timestamp = r.Timestamp
        }));

        await db.SaveChangesAsync(ct);
    }
}

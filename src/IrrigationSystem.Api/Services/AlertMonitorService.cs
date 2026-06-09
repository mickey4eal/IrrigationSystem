using IrrigationSystem.Api.Hubs;
using IrrigationSystem.Application.Interfaces;
using IrrigationSystem.Domain.Entities;
using IrrigationSystem.Domain.Enums;
using IrrigationSystem.Infrastructure.Persistence;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace IrrigationSystem.Api.Services;

public class AlertMonitorService(
    IDeviceGateway gateway,
    IHubContext<IrrigationHub> hub,
    IServiceScopeFactory scopeFactory,
    ILogger<AlertMonitorService> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromSeconds(5);

    // Per-sensor breach state, edge-triggered so we don't re-raise every cycle.
    private enum BreachState { Ok, Below, Above }
    private readonly Dictionary<int, BreachState> _state = new();

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("Alert monitor service started");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await CheckAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Error during alert check");
            }

            await Task.Delay(Interval, stoppingToken);
        }
    }

    private async Task CheckAsync(CancellationToken ct)
    {
        var readings = await gateway.ReadSensorsAsync(ct);
        if (readings.Count == 0) return;

        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IrrigationDbContext>();
        var sensors = await db.Sensors
            .Where(s => s.AlertThresholdMin != null || s.AlertThresholdMax != null)
            .ToListAsync(ct);

        foreach (var sensor in sensors)
        {
            var reading = readings.FirstOrDefault(r => r.ZoneId == sensor.ZoneId && r.Type == sensor.Type);
            if (reading == default) continue;

            var value = reading.Value;
            var newState =
                sensor.AlertThresholdMin is { } min && value < min ? BreachState.Below :
                sensor.AlertThresholdMax is { } max && value > max ? BreachState.Above :
                BreachState.Ok;

            var prev = _state.GetValueOrDefault(sensor.Id, BreachState.Ok);
            _state[sensor.Id] = newState;

            // Only raise on transition into a (new) breach state.
            if (newState != BreachState.Ok && newState != prev)
            {
                var alert = new Alert
                {
                    ZoneId = sensor.ZoneId,
                    Severity = AlertSeverity.Warning,
                    Message = BuildMessage(sensor, value, newState),
                    RaisedAt = DateTime.UtcNow
                };
                db.Alerts.Add(alert);
                await db.SaveChangesAsync(ct);

                await hub.Clients.All.SendAsync("OnAlert", new
                {
                    alert.Id,
                    alert.ZoneId,
                    Severity = alert.Severity.ToString(),
                    alert.Message,
                    alert.RaisedAt,
                    alert.AcknowledgedAt
                }, ct);

                logger.LogInformation("Alert raised: {Message}", alert.Message);
            }
        }
    }

    private static string BuildMessage(Sensor sensor, double value, BreachState state)
    {
        var unit = sensor.Type switch
        {
            SensorType.Moisture => "%",
            SensorType.Temperature => "°C",
            SensorType.Flow => " L/s",
            SensorType.Rain => " mm",
            _ => ""
        };
        return state == BreachState.Below
            ? $"{sensor.Name} {value:F1}{unit} below minimum {sensor.AlertThresholdMin}{unit}"
            : $"{sensor.Name} {value:F1}{unit} above maximum {sensor.AlertThresholdMax}{unit}";
    }
}

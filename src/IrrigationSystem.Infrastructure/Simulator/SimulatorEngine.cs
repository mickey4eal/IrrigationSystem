using IrrigationSystem.Domain.Enums;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace IrrigationSystem.Infrastructure.Simulator;

public class SimulatorEngine(SimulatorConfig config, ILogger<SimulatorEngine> logger) : BackgroundService
{
    private readonly Dictionary<int, ZoneState> _zones = new()
    {
        [1] = new ZoneState { ZoneId = 1 },
        [2] = new ZoneState { ZoneId = 2 },
        [3] = new ZoneState { ZoneId = 3 }
    };
    private readonly Random _rng = new();
    private IReadOnlyList<(int ZoneId, SensorType Type, double Value, DateTime Timestamp)> _lastReadings = [];

    public void ActivateZone(int zoneId)
    {
        if (_zones.TryGetValue(zoneId, out var z)) z.IsActive = true;
    }

    public void DeactivateZone(int zoneId)
    {
        if (_zones.TryGetValue(zoneId, out var z)) z.IsActive = false;
    }

    public IReadOnlyList<(int ZoneId, SensorType Type, double Value, DateTime Timestamp)> GetCurrentReadings()
        => _lastReadings;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("Simulator engine started");

        while (!stoppingToken.IsCancellationRequested)
        {
            var now = DateTime.UtcNow;
            var tickSeconds = config.TickIntervalMs / 1000.0;
            var readings = new List<(int, SensorType, double, DateTime)>();

            foreach (var zone in _zones.Values)
            {
                if (zone.IsActive)
                    zone.Moisture = Math.Min(config.FieldCapacity, zone.Moisture + config.IrrigationRatePerSecond * tickSeconds);
                else
                    zone.Moisture = Math.Max(0, zone.Moisture - config.EvaporationRatePerSecond * tickSeconds);

                var moisture = Math.Round(zone.Moisture + (_rng.NextDouble() - 0.5) * 0.2, 2);
                var temp = Math.Round(config.AmbientTemperature + (_rng.NextDouble() - 0.5) * 2.0, 2);
                var flow = zone.IsActive ? Math.Round(config.FlowRateLitresPerSecond + (_rng.NextDouble() - 0.5) * 0.05, 3) : 0.0;
                var rain = config.IsRaining ? Math.Round(_rng.NextDouble() * 2.0, 2) : 0.0;

                readings.Add((zone.ZoneId, SensorType.Moisture, moisture, now));
                readings.Add((zone.ZoneId, SensorType.Temperature, temp, now));
                readings.Add((zone.ZoneId, SensorType.Flow, flow, now));
                readings.Add((zone.ZoneId, SensorType.Rain, rain, now));
            }

            _lastReadings = readings;

            await Task.Delay(TimeSpan.FromMilliseconds(config.TickIntervalMs), stoppingToken);
        }
    }
}

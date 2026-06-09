using IrrigationSystem.Application.Interfaces;
using IrrigationSystem.Domain.Enums;

namespace IrrigationSystem.Infrastructure.Simulator;

public class SimulatorDeviceGateway : IDeviceGateway
{
    private readonly SimulatorEngine _engine;

    public SimulatorDeviceGateway(SimulatorEngine engine) => _engine = engine;

    public Task ActivateZoneAsync(int zoneId, CancellationToken ct = default)
    {
        _engine.ActivateZone(zoneId);
        return Task.CompletedTask;
    }

    public Task DeactivateZoneAsync(int zoneId, CancellationToken ct = default)
    {
        _engine.DeactivateZone(zoneId);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<(int ZoneId, SensorType Type, double Value, DateTime Timestamp)>> ReadSensorsAsync(CancellationToken ct = default)
    {
        var readings = _engine.GetCurrentReadings();
        return Task.FromResult(readings);
    }
}

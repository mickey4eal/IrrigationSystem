using IrrigationSystem.Domain.Enums;

namespace IrrigationSystem.Application.Interfaces;

public interface IDeviceGateway
{
    Task ActivateZoneAsync(int zoneId, CancellationToken ct = default);
    Task DeactivateZoneAsync(int zoneId, CancellationToken ct = default);
    Task<IReadOnlyList<(int ZoneId, SensorType Type, double Value, DateTime Timestamp)>> ReadSensorsAsync(CancellationToken ct = default);
}

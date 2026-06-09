using IrrigationSystem.Domain.Enums;

namespace IrrigationSystem.Domain.Entities;

public class SensorReading
{
    public long Id { get; set; }
    public int ZoneId { get; set; }
    public Zone Zone { get; set; } = null!;
    public SensorType Type { get; set; }
    public double Value { get; set; }
    public DateTime Timestamp { get; set; }
}

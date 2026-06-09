using IrrigationSystem.Domain.Enums;

namespace IrrigationSystem.Domain.Entities;

public class Sensor
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public SensorType Type { get; set; }
    public int ZoneId { get; set; }
    public Zone Zone { get; set; } = null!;
    public double? AlertThresholdMin { get; set; }
    public double? AlertThresholdMax { get; set; }

    public ICollection<SensorReading> Readings { get; set; } = [];
}

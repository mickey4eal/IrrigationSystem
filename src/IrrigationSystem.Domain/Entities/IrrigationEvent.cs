using IrrigationSystem.Domain.Enums;

namespace IrrigationSystem.Domain.Entities;

public class IrrigationEvent
{
    public long Id { get; set; }
    public int ZoneId { get; set; }
    public Zone Zone { get; set; } = null!;
    public DateTime StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public IrrigationTrigger Trigger { get; set; }
    public double? WaterUsedLitres { get; set; }
}

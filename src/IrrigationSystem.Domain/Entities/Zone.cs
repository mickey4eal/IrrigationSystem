namespace IrrigationSystem.Domain.Entities;

public class Zone
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsActive { get; set; }
    public int SortOrder { get; set; }

    public ICollection<SensorReading> SensorReadings { get; set; } = [];
    public ICollection<Schedule> Schedules { get; set; } = [];
    public ICollection<IrrigationEvent> IrrigationEvents { get; set; } = [];
}

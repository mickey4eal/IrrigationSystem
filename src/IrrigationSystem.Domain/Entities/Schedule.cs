using IrrigationSystem.Domain.Enums;

namespace IrrigationSystem.Domain.Entities;

public class Schedule
{
    public int Id { get; set; }
    public int ZoneId { get; set; }
    public Zone Zone { get; set; } = null!;
    public TimeOnly StartTime { get; set; }
    public int DurationSeconds { get; set; }
    public RecurrenceType Recurrence { get; set; }
    public DayOfWeek? DayOfWeek { get; set; }  // used when Recurrence == Weekly
    public bool IsEnabled { get; set; } = true;
    public double? SkipIfMoistureAbove { get; set; }
}

using IrrigationSystem.Domain.Enums;

namespace IrrigationSystem.Domain.Entities;

public class Alert
{
    public long Id { get; set; }
    public int ZoneId { get; set; }
    public Zone Zone { get; set; } = null!;
    public AlertSeverity Severity { get; set; }
    public string Message { get; set; } = string.Empty;
    public DateTime RaisedAt { get; set; }
    public DateTime? AcknowledgedAt { get; set; }
}

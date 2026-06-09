namespace IrrigationSystem.Infrastructure.Simulator;

internal class ZoneState
{
    public int ZoneId { get; init; }
    public double Moisture { get; set; } = 50.0;
    public bool IsActive { get; set; }
}

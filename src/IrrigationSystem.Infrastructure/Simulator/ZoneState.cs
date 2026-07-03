namespace IrrigationSystem.Infrastructure.Simulator;

internal class ZoneState
{
    public int ZoneId { get; init; }
    public double Moisture { get; set; } = 50.0;
    public bool IsActive { get; set; }

    // Scenario flags
    public bool StuckValve { get; set; }     // stays watering, ignores deactivation
    public bool SensorFailure { get; set; }  // moisture sensor reports a dead 0
}

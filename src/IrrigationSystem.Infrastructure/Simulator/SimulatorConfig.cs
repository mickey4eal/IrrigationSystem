namespace IrrigationSystem.Infrastructure.Simulator;

public class SimulatorConfig
{
    public double EvaporationRatePerSecond { get; set; } = 0.005;
    public double IrrigationRatePerSecond { get; set; } = 0.5;
    public double FieldCapacity { get; set; } = 100.0;
    public double AmbientTemperature { get; set; } = 18.0;
    public double FlowRateLitresPerSecond { get; set; } = 0.8;
    public bool IsRaining { get; set; } = false;
    public double RainAbsorptionRatePerSecond { get; set; } = 0.2;
    public double TickIntervalMs { get; set; } = 500;
}

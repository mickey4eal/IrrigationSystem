namespace IrrigationSystem.Infrastructure.Weather;

public class WeatherOptions
{
    public string? ApiKey { get; set; }
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public int ForecastHours { get; set; } = 6;
    public double RainSkipThresholdMm { get; set; } = 1.0;

    public bool IsConfigured => !string.IsNullOrWhiteSpace(ApiKey);
}

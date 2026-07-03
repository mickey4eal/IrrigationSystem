namespace IrrigationSystem.Application.Interfaces;

public record WeatherForecast(
    bool Enabled,
    double RainMmNext,
    bool RainExpected,
    string? Description);

public interface IWeatherService
{
    /// <summary>
    /// Returns the upcoming rainfall outlook. When weather is not configured,
    /// Enabled is false and RainExpected is false (watering is never skipped).
    /// </summary>
    Task<WeatherForecast> GetForecastAsync(CancellationToken ct = default);
}

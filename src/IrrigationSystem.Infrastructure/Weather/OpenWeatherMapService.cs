using System.Net.Http.Json;
using IrrigationSystem.Application.Interfaces;
using Microsoft.Extensions.Logging;

namespace IrrigationSystem.Infrastructure.Weather;

public class OpenWeatherMapService(
    HttpClient http,
    WeatherOptions options,
    ILogger<OpenWeatherMapService> logger) : IWeatherService
{
    public async Task<WeatherForecast> GetForecastAsync(CancellationToken ct = default)
    {
        if (!options.IsConfigured)
            return new WeatherForecast(false, 0, false, "Weather not configured");

        try
        {
            var url = $"https://api.openweathermap.org/data/2.5/forecast" +
                      $"?lat={options.Latitude}&lon={options.Longitude}" +
                      $"&units=metric&appid={options.ApiKey}";

            var response = await http.GetFromJsonAsync<ForecastResponse>(url, ct);
            if (response?.List is null)
                return new WeatherForecast(false, 0, false, "No forecast data");

            // The API returns 3-hourly entries; sum rain over the configured horizon.
            var cutoff = DateTimeOffset.UtcNow.AddHours(options.ForecastHours).ToUnixTimeSeconds();
            var upcoming = response.List.Where(e => e.Dt <= cutoff).ToList();

            var rainMm = upcoming.Sum(e => e.Rain?.ThreeHour ?? 0);
            var description = upcoming.FirstOrDefault()?.Weather?.FirstOrDefault()?.Description;
            var rainExpected = rainMm >= options.RainSkipThresholdMm;

            return new WeatherForecast(true, Math.Round(rainMm, 2), rainExpected, description);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // On failure, don't block irrigation — report disabled.
            logger.LogError(ex, "Failed to fetch weather forecast");
            return new WeatherForecast(false, 0, false, "Weather lookup failed");
        }
    }

    private class ForecastResponse
    {
        public List<Entry>? List { get; set; }
    }

    private class Entry
    {
        public long Dt { get; set; }
        public RainInfo? Rain { get; set; }
        public List<WeatherInfo>? Weather { get; set; }
    }

    private class RainInfo
    {
        [System.Text.Json.Serialization.JsonPropertyName("3h")]
        public double ThreeHour { get; set; }
    }

    private class WeatherInfo
    {
        public string? Description { get; set; }
    }
}

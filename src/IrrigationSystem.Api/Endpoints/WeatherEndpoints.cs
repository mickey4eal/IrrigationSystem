using IrrigationSystem.Application.Interfaces;

namespace IrrigationSystem.Api.Endpoints;

public static class WeatherEndpoints
{
    public static void MapWeatherEndpoints(this WebApplication app)
    {
        app.MapGet("/weather", async (IWeatherService weather) =>
            Results.Ok(await weather.GetForecastAsync()))
            .WithTags("Weather");
    }
}

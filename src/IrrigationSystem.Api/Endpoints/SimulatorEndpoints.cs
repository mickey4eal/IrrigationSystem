using IrrigationSystem.Domain.Entities;
using IrrigationSystem.Infrastructure.Simulator;

namespace IrrigationSystem.Api.Endpoints;

public static class SimulatorEndpoints
{
    public static void MapSimulatorEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/simulator").WithTags("Simulator");

        group.MapGet("/config", (SimulatorConfig config) => Results.Ok(config));

        group.MapPost("/config", (SimulatorConfigUpdate req, SimulatorConfig config) =>
        {
            if (req.EvaporationRatePerSecond is { } evap) config.EvaporationRatePerSecond = evap;
            if (req.IrrigationRatePerSecond is { } irr) config.IrrigationRatePerSecond = irr;
            if (req.FieldCapacity is { } fc) config.FieldCapacity = fc;
            if (req.AmbientTemperature is { } at) config.AmbientTemperature = at;
            if (req.FlowRateLitresPerSecond is { } flow) config.FlowRateLitresPerSecond = flow;
            if (req.RainAbsorptionRatePerSecond is { } rain) config.RainAbsorptionRatePerSecond = rain;
            if (req.IsRaining is { } isRaining) config.IsRaining = isRaining;
            return Results.Ok(config);
        }).RequireAuthorization(Roles.Admin);

        group.MapGet("/scenario", (SimulatorConfig config, SimulatorEngine engine) => Results.Ok(new
        {
            IsRaining = config.IsRaining,
            Zones = engine.GetScenarioState().Select(s => new { s.ZoneId, s.StuckValve, s.SensorFailure })
        }));

        group.MapPost("/scenario", (ScenarioRequest req, SimulatorConfig config, SimulatorEngine engine) =>
        {
            switch (req.Type)
            {
                case "rain":
                    config.IsRaining = req.Enabled;
                    break;
                case "stuck-valve":
                    if (req.ZoneId is not { } sv) return Results.BadRequest("zoneId required for stuck-valve");
                    engine.SetStuckValve(sv, req.Enabled);
                    break;
                case "sensor-failure":
                    if (req.ZoneId is not { } sf) return Results.BadRequest("zoneId required for sensor-failure");
                    engine.SetSensorFailure(sf, req.Enabled);
                    break;
                default:
                    return Results.BadRequest($"Unknown scenario type '{req.Type}'");
            }
            return Results.NoContent();
        }).RequireAuthorization(Roles.Admin);
    }

    private record SimulatorConfigUpdate(
        double? EvaporationRatePerSecond,
        double? IrrigationRatePerSecond,
        double? FieldCapacity,
        double? AmbientTemperature,
        double? FlowRateLitresPerSecond,
        double? RainAbsorptionRatePerSecond,
        bool? IsRaining);

    private record ScenarioRequest(string Type, int? ZoneId, bool Enabled);
}

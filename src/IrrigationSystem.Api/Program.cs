using IrrigationSystem.Api.Endpoints;
using IrrigationSystem.Api.Hubs;
using IrrigationSystem.Api.Services;
using IrrigationSystem.Application.Interfaces;
using IrrigationSystem.Infrastructure.Persistence;
using IrrigationSystem.Infrastructure.Serial;
using IrrigationSystem.Infrastructure.Simulator;
using IrrigationSystem.Infrastructure.Weather;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Quartz;
using System.Text;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddSignalR();

// Authentication (JWT)
var jwtOptions = new JwtOptions();
builder.Configuration.GetSection("Jwt").Bind(jwtOptions);
if (string.IsNullOrWhiteSpace(jwtOptions.Key))
{
    // No signing key configured. Fall back to an insecure dev key only in Development;
    // anywhere else, refuse to start so a real deployment can never run without its own key.
    // Supply via environment variable (Jwt__Key), user-secrets, or a secret store — never in committed config.
    if (builder.Environment.IsDevelopment())
        jwtOptions.Key = "dev-only-insecure-key-change-me-0123456789abcdef";
    else
        throw new InvalidOperationException(
            "Jwt:Key is not configured. Set it via the Jwt__Key environment variable or a secret store before running outside Development.");
}
builder.Services.AddSingleton(jwtOptions);
builder.Services.AddSingleton<JwtTokenService>();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidAudience = jwtOptions.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.Key))
        };

        // Allow SignalR to pass the token via the query string.
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;
                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs"))
                    context.Token = accessToken;
                return Task.CompletedTask;
            }
        };
    });
builder.Services.AddAuthorizationBuilder()
    .SetFallbackPolicy(new Microsoft.AspNetCore.Authorization.AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .Build())
    .AddPolicy("Admin", policy => policy.RequireRole("Admin"));

// Serialize enums as strings (e.g. SensorType "Moisture") to match the frontend
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// Database
builder.Services.AddDbContext<IrrigationDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("Default") ?? "Data Source=irrigation.db"));

// Device gateway: simulated (default) or real hardware over serial.
var useSimulator = builder.Configuration.GetValue("UseSimulator", true);
if (useSimulator)
{
    builder.Services.AddSingleton<SimulatorConfig>();
    builder.Services.AddSingleton<SimulatorEngine>();
    builder.Services.AddHostedService(sp => sp.GetRequiredService<SimulatorEngine>());
    builder.Services.AddSingleton<IDeviceGateway, SimulatorDeviceGateway>();
}
else
{
    var serialOptions = new SerialOptions();
    builder.Configuration.GetSection("Serial").Bind(serialOptions);
    builder.Services.AddSingleton(serialOptions);
    builder.Services.AddSingleton<IDeviceGateway, SerialDeviceGateway>();
}

// Broadcast service
builder.Services.AddHostedService<SensorBroadcastService>();

// Alert monitor
builder.Services.AddHostedService<AlertMonitorService>();

// Weather
var weatherOptions = new WeatherOptions();
builder.Configuration.GetSection("Weather").Bind(weatherOptions);
builder.Services.AddSingleton(weatherOptions);
builder.Services.AddHttpClient<IWeatherService, OpenWeatherMapService>();

// Quartz scheduler
builder.Services.AddQuartz();
builder.Services.AddQuartzHostedService(q => q.WaitForJobsToComplete = true);
builder.Services.AddHostedService<ScheduleSyncService>();

builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy =>
        policy.WithOrigins("http://localhost:5173")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials()));

var app = builder.Build();

// Apply migrations and seed on startup
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<IrrigationDbContext>();
    db.Database.Migrate();

    // Close any irrigation events left open by a previous shutdown.
    var openEvents = await db.IrrigationEvents.Where(e => e.EndedAt == null).ToListAsync();
    foreach (var ev in openEvents)
    {
        var lastReadingAt = await db.SensorReadings
            .Where(r => r.ZoneId == ev.ZoneId && r.Timestamp >= ev.StartedAt)
            .OrderByDescending(r => r.Timestamp)
            .Select(r => (DateTime?)r.Timestamp)
            .FirstOrDefaultAsync();

        var endedAt = lastReadingAt ?? ev.StartedAt;
        ev.EndedAt = endedAt;
        ev.WaterUsedLitres = await IrrigationSystem.Api.Services.WaterUsage.ComputeAsync(db, ev.ZoneId, ev.StartedAt, endedAt);
    }
    if (openEvents.Count > 0) await db.SaveChangesAsync();
}

if (app.Environment.IsDevelopment())
    app.MapOpenApi().AllowAnonymous();

app.UseCors();
if (app.Environment.IsDevelopment())
    app.UseHttpsRedirection();

// Serve the built SPA (frontend dist copied to wwwroot during publish).
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseAuthentication();
app.UseAuthorization();

// Open endpoints (anonymous; everything else requires auth via the fallback policy)
app.MapAuthEndpoints();
app.MapGet("/config", () => Results.Ok(new { useSimulator })).AllowAnonymous().WithTags("Config");

// Protected endpoints
app.MapHub<IrrigationHub>("/hubs/irrigation");
app.MapZoneEndpoints();
app.MapScheduleEndpoints();
app.MapSensorEndpoints();
app.MapAlertEndpoints();
app.MapEventEndpoints();
app.MapUsageEndpoints();
if (useSimulator)
    app.MapSimulatorEndpoints();
app.MapWeatherEndpoints();

// SPA fallback: any non-API route serves index.html so client-side routing works.
app.MapFallbackToFile("index.html").AllowAnonymous();

app.Run();

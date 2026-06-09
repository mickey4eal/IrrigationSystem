using IrrigationSystem.Api.Endpoints;
using IrrigationSystem.Api.Hubs;
using IrrigationSystem.Api.Services;
using IrrigationSystem.Application.Interfaces;
using IrrigationSystem.Infrastructure.Persistence;
using IrrigationSystem.Infrastructure.Simulator;
using Microsoft.EntityFrameworkCore;
using Quartz;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddSignalR();

// Serialize enums as strings (e.g. SensorType "Moisture") to match the frontend
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// Database
builder.Services.AddDbContext<IrrigationDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("Default") ?? "Data Source=irrigation.db"));

// Simulator
builder.Services.AddSingleton<SimulatorConfig>();
builder.Services.AddSingleton<SimulatorEngine>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<SimulatorEngine>());
builder.Services.AddSingleton<IDeviceGateway, SimulatorDeviceGateway>();

// Broadcast service
builder.Services.AddHostedService<SensorBroadcastService>();

// Alert monitor
builder.Services.AddHostedService<AlertMonitorService>();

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
}

if (app.Environment.IsDevelopment())
    app.MapOpenApi();

app.UseCors();
app.UseHttpsRedirection();
app.MapHub<IrrigationHub>("/hubs/irrigation");
app.MapZoneEndpoints();
app.MapScheduleEndpoints();
app.MapSensorEndpoints();
app.MapAlertEndpoints();

app.Run();

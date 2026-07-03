using IrrigationSystem.Api.Services;
using IrrigationSystem.Domain.Entities;
using IrrigationSystem.Domain.Enums;
using IrrigationSystem.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Quartz;

namespace IrrigationSystem.Api.Endpoints;

public static class ScheduleEndpoints
{
    public static void MapScheduleEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/schedules").WithTags("Schedules");

        group.MapGet("/", async (IrrigationDbContext db) =>
        {
            var schedules = await db.Schedules
                .OrderBy(s => s.ZoneId).ThenBy(s => s.StartTime)
                .ToListAsync();
            return schedules.Select(ToDto);
        });

        group.MapPost("/", async (ScheduleRequest req, IrrigationDbContext db, ISchedulerFactory schedulerFactory) =>
        {
            var zone = await db.Zones.FindAsync(req.ZoneId);
            if (zone is null) return Results.BadRequest("Zone not found");

            var schedule = new Schedule
            {
                ZoneId = req.ZoneId,
                StartTime = TimeOnly.FromTimeSpan(req.StartTime),
                DurationSeconds = req.DurationSeconds,
                Recurrence = req.Recurrence,
                DayOfWeek = req.Recurrence == RecurrenceType.Weekly ? req.DayOfWeek : null,
                IsEnabled = true,
                SkipIfMoistureAbove = req.SkipIfMoistureAbove
            };

            db.Schedules.Add(schedule);
            await db.SaveChangesAsync();

            var scheduler = await schedulerFactory.GetScheduler();
            await ScheduleSyncService.RegisterAsync(scheduler, schedule);

            return Results.Created($"/schedules/{schedule.Id}", ToDto(schedule));
        }).RequireAuthorization(Roles.Admin);

        group.MapDelete("/{id:int}", async (int id, IrrigationDbContext db, ISchedulerFactory schedulerFactory) =>
        {
            var schedule = await db.Schedules.FindAsync(id);
            if (schedule is null) return Results.NotFound();

            var scheduler = await schedulerFactory.GetScheduler();
            await scheduler.DeleteJob(new JobKey($"irrigation-zone-{schedule.ZoneId}-schedule-{schedule.Id}"));

            db.Schedules.Remove(schedule);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization(Roles.Admin);
    }

    private static ScheduleDto ToDto(Schedule s) => new(
        s.Id, s.ZoneId, s.StartTime, s.DurationSeconds, s.Recurrence, s.DayOfWeek, s.IsEnabled, s.SkipIfMoistureAbove);

    private record ScheduleRequest(
        int ZoneId,
        TimeSpan StartTime,
        int DurationSeconds,
        RecurrenceType Recurrence,
        DayOfWeek? DayOfWeek,
        double? SkipIfMoistureAbove);

    private record ScheduleDto(
        int Id,
        int ZoneId,
        TimeOnly StartTime,
        int DurationSeconds,
        RecurrenceType Recurrence,
        DayOfWeek? DayOfWeek,
        bool IsEnabled,
        double? SkipIfMoistureAbove);
}

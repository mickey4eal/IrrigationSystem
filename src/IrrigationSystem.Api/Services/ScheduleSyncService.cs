using IrrigationSystem.Api.Jobs;
using IrrigationSystem.Domain.Enums;
using IrrigationSystem.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Quartz;

namespace IrrigationSystem.Api.Services;

public class ScheduleSyncService(
    ISchedulerFactory schedulerFactory,
    IServiceScopeFactory scopeFactory,
    ILogger<ScheduleSyncService> logger) : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        var scheduler = await schedulerFactory.GetScheduler(cancellationToken);

        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IrrigationDbContext>();
        var schedules = await db.Schedules
            .Where(s => s.IsEnabled)
            .ToListAsync(cancellationToken);

        foreach (var schedule in schedules)
            await RegisterAsync(scheduler, schedule, cancellationToken);

        logger.LogInformation("Registered {Count} schedule(s) with Quartz", schedules.Count);
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    public static async Task RegisterAsync(IScheduler scheduler, Domain.Entities.Schedule schedule, CancellationToken ct = default)
    {
        var jobKey = new JobKey($"irrigation-zone-{schedule.ZoneId}-schedule-{schedule.Id}");

        var job = JobBuilder.Create<IrrigationJob>()
            .WithIdentity(jobKey)
            .UsingJobData(IrrigationJob.ZoneIdKey, schedule.ZoneId)
            .UsingJobData(IrrigationJob.DurationSecondsKey, schedule.DurationSeconds)
            .UsingJobData(IrrigationJob.SkipIfMoistureAboveKey, schedule.SkipIfMoistureAbove ?? 0.0)
            .Build();

        var cron = BuildCron(schedule);

        var trigger = TriggerBuilder.Create()
            .WithIdentity($"trigger-{schedule.Id}")
            .WithCronSchedule(cron)
            .Build();

        await scheduler.ScheduleJob(job, trigger, ct);
    }

    private static string BuildCron(Domain.Entities.Schedule schedule)
    {
        var h = schedule.StartTime.Hour;
        var m = schedule.StartTime.Minute;

        return schedule.Recurrence switch
        {
            RecurrenceType.Daily => $"0 {m} {h} * * ?",
            RecurrenceType.Weekly => $"0 {m} {h} ? * {CronDay(schedule.DayOfWeek ?? DayOfWeek.Monday)}",
            _ => $"0 {m} {h} * * ?"
        };
    }

    private static string CronDay(DayOfWeek day) => day switch
    {
        DayOfWeek.Sunday => "SUN",
        DayOfWeek.Monday => "MON",
        DayOfWeek.Tuesday => "TUE",
        DayOfWeek.Wednesday => "WED",
        DayOfWeek.Thursday => "THU",
        DayOfWeek.Friday => "FRI",
        DayOfWeek.Saturday => "SAT",
        _ => "MON"
    };
}

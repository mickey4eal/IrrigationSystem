using IrrigationSystem.Domain.Entities;
using IrrigationSystem.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace IrrigationSystem.Infrastructure.Persistence;

public class IrrigationDbContext(DbContextOptions<IrrigationDbContext> options) : DbContext(options)
{
    public DbSet<Zone> Zones => Set<Zone>();
    public DbSet<Sensor> Sensors => Set<Sensor>();
    public DbSet<SensorReading> SensorReadings => Set<SensorReading>();
    public DbSet<Schedule> Schedules => Set<Schedule>();
    public DbSet<IrrigationEvent> IrrigationEvents => Set<IrrigationEvent>();
    public DbSet<Alert> Alerts => Set<Alert>();
    public DbSet<User> Users => Set<User>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<SensorReading>(e =>
        {
            e.HasIndex(r => new { r.ZoneId, r.Timestamp });
            e.HasIndex(r => r.Timestamp);
        });

        modelBuilder.Entity<User>().HasIndex(u => u.Username).IsUnique();
        // Existing users predate roles → default them to Admin to preserve access.
        modelBuilder.Entity<User>().Property(u => u.Role).HasDefaultValue("Admin");

        modelBuilder.Entity<Zone>().HasData(
            new Zone { Id = 1, Name = "Front Lawn", SortOrder = 1 },
            new Zone { Id = 2, Name = "Back Garden", SortOrder = 2 },
            new Zone { Id = 3, Name = "Vegetable Patch", SortOrder = 3 }
        );

        modelBuilder.Entity<Sensor>().HasData(
            new Sensor { Id = 1, Name = "Front Lawn Moisture", Type = SensorType.Moisture, ZoneId = 1, AlertThresholdMin = 30 },
            new Sensor { Id = 2, Name = "Back Garden Moisture", Type = SensorType.Moisture, ZoneId = 2, AlertThresholdMin = 30 },
            new Sensor { Id = 3, Name = "Vegetable Patch Moisture", Type = SensorType.Moisture, ZoneId = 3, AlertThresholdMin = 30 }
        );
    }
}

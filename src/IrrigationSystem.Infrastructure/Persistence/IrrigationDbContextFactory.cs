using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace IrrigationSystem.Infrastructure.Persistence;

public class IrrigationDbContextFactory : IDesignTimeDbContextFactory<IrrigationDbContext>
{
    public IrrigationDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<IrrigationDbContext>()
            .UseSqlite("Data Source=irrigation.db")
            .Options;
        return new IrrigationDbContext(options);
    }
}

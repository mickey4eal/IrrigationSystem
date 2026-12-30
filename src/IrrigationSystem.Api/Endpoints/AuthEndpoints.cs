using IrrigationSystem.Api.Services;
using IrrigationSystem.Domain.Entities;
using IrrigationSystem.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IrrigationSystem.Api.Endpoints;

public static class AuthEndpoints
{
    public static void MapAuthEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/auth").WithTags("Auth").AllowAnonymous();

        group.MapPost("/register", async (AuthRequest req, HttpContext http, IrrigationDbContext db, JwtTokenService tokens) =>
        {
            if (string.IsNullOrWhiteSpace(req.Username) || string.IsNullOrWhiteSpace(req.Password))
                return Results.BadRequest("Username and password are required");

            // First user bootstraps freely as Admin; afterwards only an Admin may add accounts.
            var anyUsers = await db.Users.AnyAsync();
            if (anyUsers)
            {
                if (http.User.Identity?.IsAuthenticated != true) return Results.Unauthorized();
                if (!http.User.IsInRole(Roles.Admin)) return Results.Forbid();
            }

            if (await db.Users.AnyAsync(u => u.Username == req.Username))
                return Results.Conflict("Username already taken");

            var role = !anyUsers ? Roles.Admin : (req.Role == Roles.Admin ? Roles.Admin : Roles.Viewer);

            var user = new User
            {
                Username = req.Username,
                PasswordHash = PasswordHasher.Hash(req.Password),
                Role = role,
                CreatedAt = DateTime.UtcNow
            };
            db.Users.Add(user);
            await db.SaveChangesAsync();

            return Results.Ok(new { token = tokens.CreateToken(user), username = user.Username, role = user.Role });
        });

        group.MapPost("/login", async (AuthRequest req, IrrigationDbContext db, JwtTokenService tokens) =>
        {
            var user = await db.Users.FirstOrDefaultAsync(u => u.Username == req.Username);
            if (user is null || !PasswordHasher.Verify(req.Password, user.PasswordHash))
                return Results.Unauthorized();

            return Results.Ok(new { token = tokens.CreateToken(user), username = user.Username, role = user.Role });
        });

        // Management endpoints — protected by the fallback auth policy (no AllowAnonymous here).
        var users = app.MapGroup("/users").WithTags("Users");

        users.MapGet("/", async (IrrigationDbContext db) =>
            await db.Users
                .OrderBy(u => u.Username)
                .Select(u => new { u.Id, u.Username, u.Role, u.CreatedAt })
                .ToListAsync())
            .RequireAuthorization(Roles.Admin);

        users.MapPost("/me/password", async (ChangePasswordRequest req, HttpContext http, IrrigationDbContext db) =>
        {
            if (string.IsNullOrWhiteSpace(req.NewPassword))
                return Results.BadRequest("New password is required");

            var idStr = http.User.FindFirst("sub")?.Value
                ?? http.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            if (!int.TryParse(idStr, out var uid)) return Results.Unauthorized();

            var user = await db.Users.FindAsync(uid);
            if (user is null) return Results.Unauthorized();

            if (!PasswordHasher.Verify(req.CurrentPassword, user.PasswordHash))
                return Results.BadRequest("Current password is incorrect");

            user.PasswordHash = PasswordHasher.Hash(req.NewPassword);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        // Admin resets another user's password without knowing the current one.
        users.MapPost("/{id:int}/password", async (int id, AdminResetPasswordRequest req, IrrigationDbContext db) =>
        {
            if (string.IsNullOrWhiteSpace(req.NewPassword))
                return Results.BadRequest("New password is required");

            var user = await db.Users.FindAsync(id);
            if (user is null) return Results.NotFound();

            user.PasswordHash = PasswordHasher.Hash(req.NewPassword);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization(Roles.Admin);

        users.MapDelete("/{id:int}", async (int id, HttpContext http, IrrigationDbContext db) =>
        {
            var user = await db.Users.FindAsync(id);
            if (user is null) return Results.NotFound();

            if (http.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value == id.ToString()
                || http.User.FindFirst("sub")?.Value == id.ToString())
                return Results.BadRequest("You cannot delete your own account");

            if (await db.Users.CountAsync() <= 1)
                return Results.BadRequest("Cannot delete the last remaining user");

            db.Users.Remove(user);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization(Roles.Admin);
    }

    private record AuthRequest(string Username, string Password, string? Role);

    private record ChangePasswordRequest(string CurrentPassword, string NewPassword);

    private record AdminResetPasswordRequest(string NewPassword);
}

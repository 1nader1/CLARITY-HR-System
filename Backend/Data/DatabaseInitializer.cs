using HRSYS.Common;
using HRSYS.Models;
using Microsoft.EntityFrameworkCore;

namespace HRSYS.Data
{
    /// <summary>Optional start-up tasks: apply migrations and create the first Owner account from configuration.</summary>
    public static class DatabaseInitializer
    {
        public static async Task InitializeAsync(IServiceProvider services, IConfiguration configuration, ILogger logger)
        {
            using var scope = services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            if (configuration.GetValue("Database:AutoMigrate", false))
            {
                await MigrateWithRetryAsync(db, logger);
            }

            await SeedOwnerAsync(db, configuration, logger);
        }

        private static async Task MigrateWithRetryAsync(AppDbContext db, ILogger logger)
        {
            const int maxAttempts = 15;

            for (var attempt = 1; ; attempt++)
            {
                try
                {
                    await db.Database.MigrateAsync();
                    logger.LogInformation("Database migrations applied.");
                    return;
                }
                catch (Exception ex) when (attempt < maxAttempts)
                {
                    logger.LogWarning("Database not ready yet (attempt {Attempt}/{Max}): {Message}", attempt, maxAttempts, ex.Message);
                    await Task.Delay(TimeSpan.FromSeconds(3));
                }
            }
        }

        private static async Task SeedOwnerAsync(AppDbContext db, IConfiguration configuration, ILogger logger)
        {
            var email = configuration["Seed:OwnerEmail"]?.Trim().ToLowerInvariant();
            var password = configuration["Seed:OwnerPassword"];

            if (string.IsNullOrWhiteSpace(email) || string.IsNullOrEmpty(password))
                return;

            if (await db.Users.AnyAsync(u => u.Role == Roles.Owner))
                return;

            if (password.Length < 8)
            {
                logger.LogWarning("Seed:OwnerPassword is shorter than 8 characters; the owner account was not created.");
                return;
            }

            var existing = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (existing != null)
            {
                existing.Role = Roles.Owner;
                existing.IsActive = true;
            }
            else
            {
                db.Users.Add(new User
                {
                    Name = configuration["Seed:OwnerName"] ?? "Owner",
                    Email = email,
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword(password),
                    Role = Roles.Owner,
                    IsActive = true
                });
            }

            await db.SaveChangesAsync();
            logger.LogInformation("Owner account ready for {Email}.", email);
        }
    }
}

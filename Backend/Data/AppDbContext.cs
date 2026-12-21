using HRSYS.Models;
using Microsoft.EntityFrameworkCore;

namespace HRSYS.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
        {
        }

        public DbSet<Employee> Employees => Set<Employee>();
        public DbSet<User> Users => Set<User>();
        public DbSet<Candidate> Candidates => Set<Candidate>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<User>(e =>
            {
                e.Property(x => x.Name).HasMaxLength(100);
                e.Property(x => x.Email).HasMaxLength(255);
                e.Property(x => x.PasswordHash).HasMaxLength(100);
                e.Property(x => x.Role).HasMaxLength(20);
                e.HasIndex(x => x.Email).IsUnique();
            });

            modelBuilder.Entity<Employee>(e =>
            {
                e.Property(x => x.Name).HasMaxLength(150);
                e.Property(x => x.Position).HasMaxLength(100);
                e.Property(x => x.Department).HasMaxLength(100);
                e.Property(x => x.Email).HasMaxLength(255);
                e.Property(x => x.Salary).HasPrecision(18, 2);
                e.HasIndex(x => x.Email).IsUnique();
            });

            modelBuilder.Entity<Candidate>(e =>
            {
                e.Property(x => x.FullName).HasMaxLength(200);
                e.Property(x => x.Email).HasMaxLength(255);
                e.Property(x => x.AppliedPosition).HasMaxLength(200);
                e.HasIndex(x => x.MatchScore);
            });
        }
    }
}

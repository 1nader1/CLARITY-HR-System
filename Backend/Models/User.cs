namespace HRSYS.Models
{
    public class User
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;

        /// <summary>BCrypt hash of the password. The plain-text password is never stored.</summary>
        public string PasswordHash { get; set; } = string.Empty;

        public string Role { get; set; } = Common.Roles.User;
        public bool IsActive { get; set; } = true;
    }
}

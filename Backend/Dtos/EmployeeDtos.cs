using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace HRSYS.Dtos
{
    /// <summary>Payload for creating or updating an employee. Only these fields can ever be written by a client.</summary>
    public sealed class EmployeeRequest
    {
        [Required(ErrorMessage = "Name is required.")]
        [StringLength(150, MinimumLength = 2, ErrorMessage = "Name must be between 2 and 150 characters.")]
        public string Name { get; set; } = string.Empty;

        [Required(ErrorMessage = "Email is required.")]
        [EmailAddress(ErrorMessage = "Email is not valid.")]
        [StringLength(255)]
        public string Email { get; set; } = string.Empty;

        [Required(ErrorMessage = "Department is required.")]
        [StringLength(100)]
        public string Department { get; set; } = string.Empty;

        [Required(ErrorMessage = "Position is required.")]
        [StringLength(100)]
        public string Position { get; set; } = string.Empty;

        [Range(0, 100_000_000, ErrorMessage = "Salary must be between 0 and 100,000,000.")]
        public decimal Salary { get; set; }
    }

    /// <summary>Response shape. <see cref="Salary"/> is omitted entirely for callers without the Manager/Owner role.</summary>
    public sealed class EmployeeResponse
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Position { get; set; } = string.Empty;
        public string Department { get; set; } = string.Empty;

        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public decimal? Salary { get; set; }
    }
}

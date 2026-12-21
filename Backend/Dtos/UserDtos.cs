using System.ComponentModel.DataAnnotations;

namespace HRSYS.Dtos
{
    public sealed class ChangeRoleRequest
    {
        [Required(ErrorMessage = "Role is required.")]
        public string NewRole { get; set; } = string.Empty;
    }

    public sealed class BulkActionRequest
    {
        [Required, MinLength(1, ErrorMessage = "No users were selected."), MaxLength(200, ErrorMessage = "Too many users selected.")]
        public List<int> UserIds { get; set; } = new();

        [Required(ErrorMessage = "Action is required.")]
        public string Action { get; set; } = string.Empty;
    }
}

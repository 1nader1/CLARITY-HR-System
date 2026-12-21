using System.Security.Claims;
using HRSYS.Common;
using HRSYS.Data;
using HRSYS.Dtos;
using HRSYS.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HRSYS.Controllers
{
    /// <summary>
    /// Account administration. Rules enforced here (not only in the UI):
    /// the Owner can never be modified, nobody can modify their own account,
    /// and only the Owner can modify Managers.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = Roles.ManagerOrOwner)]
    public class UsersController : ControllerBase
    {
        private static readonly string[] BulkActions = { "delete", "freeze", "activate" };

        private readonly AppDbContext _context;

        public UsersController(AppDbContext context)
        {
            _context = context;
        }

        private int CurrentUserId => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0;

        /// <summary>Returns null when the current user may modify <paramref name="target"/>, otherwise the reason why not.</summary>
        private string? WhyCannotModify(User target)
        {
            if (target.Role == Roles.Owner)
                return "The system owner cannot be modified.";

            if (target.Id == CurrentUserId)
                return "You cannot perform this action on your own account.";

            if (target.Role == Roles.Manager && !User.IsInRole(Roles.Owner))
                return "Only the owner can manage other managers.";

            return null;
        }

        [HttpGet("all")]
        public async Task<IActionResult> GetAllUsers(CancellationToken cancellationToken)
        {
            var users = await _context.Users
                .AsNoTracking()
                .OrderBy(u => u.Id)
                .Select(u => new { u.Id, u.Name, u.Email, u.Role, u.IsActive })
                .ToListAsync(cancellationToken);

            return Ok(users);
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> DeleteUser(int id, CancellationToken cancellationToken)
        {
            var user = await _context.Users.FindAsync(new object[] { id }, cancellationToken);
            if (user == null) return NotFound(new { message = "User not found." });

            var denied = WhyCannotModify(user);
            if (denied != null) return BadRequest(new { message = denied });

            _context.Users.Remove(user);
            await _context.SaveChangesAsync(cancellationToken);
            return Ok(new { message = "User deleted." });
        }

        [HttpPut("toggle-status/{id:int}")]
        public async Task<IActionResult> ToggleStatus(int id, CancellationToken cancellationToken)
        {
            var user = await _context.Users.FindAsync(new object[] { id }, cancellationToken);
            if (user == null) return NotFound(new { message = "User not found." });

            var denied = WhyCannotModify(user);
            if (denied != null) return BadRequest(new { message = denied });

            user.IsActive = !user.IsActive;
            await _context.SaveChangesAsync(cancellationToken);
            return Ok(new { message = user.IsActive ? "Account activated." : "Account frozen." });
        }

        [HttpPut("change-role/{id:int}")]
        public async Task<IActionResult> ChangeRole(int id, [FromBody] ChangeRoleRequest request, CancellationToken cancellationToken)
        {
            if (!Roles.Assignable.Contains(request.NewRole))
                return BadRequest(new { message = "Invalid role. The owner role cannot be assigned through the system." });

            var user = await _context.Users.FindAsync(new object[] { id }, cancellationToken);
            if (user == null) return NotFound(new { message = "User not found." });

            var denied = WhyCannotModify(user);
            if (denied != null) return BadRequest(new { message = denied });

            user.Role = request.NewRole;
            await _context.SaveChangesAsync(cancellationToken);
            return Ok(new { message = "Role updated." });
        }

        [HttpPost("bulk-action")]
        public async Task<IActionResult> BulkAction([FromBody] BulkActionRequest request, CancellationToken cancellationToken)
        {
            if (!BulkActions.Contains(request.Action))
                return BadRequest(new { message = "Unknown action." });

            var ids = request.UserIds.Distinct().ToList();
            var users = await _context.Users.Where(u => ids.Contains(u.Id)).ToListAsync(cancellationToken);

            // All-or-nothing: if any selected account is protected, nothing is changed.
            foreach (var user in users)
            {
                var denied = WhyCannotModify(user);
                if (denied != null)
                    return BadRequest(new { message = $"Bulk action rejected: {denied}" });
            }

            switch (request.Action)
            {
                case "delete":
                    _context.Users.RemoveRange(users);
                    break;
                case "freeze":
                    foreach (var u in users) u.IsActive = false;
                    break;
                case "activate":
                    foreach (var u in users) u.IsActive = true;
                    break;
            }

            await _context.SaveChangesAsync(cancellationToken);
            return Ok(new { message = "Bulk action completed." });
        }
    }
}

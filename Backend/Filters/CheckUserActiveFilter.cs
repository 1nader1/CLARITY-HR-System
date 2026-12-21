using System.Security.Claims;
using HRSYS.Data;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;

namespace HRSYS.Filters
{
    /// <summary>
    /// Runs after authorization on every controller action. A JWT cannot be revoked before it expires,
    /// so this filter re-checks in the database that the account still exists and is not frozen.
    /// That makes "freeze user" and "delete user" take effect on the very next request.
    /// </summary>
    public sealed class CheckUserActiveFilter : IAsyncActionFilter
    {
        private readonly AppDbContext _context;

        public CheckUserActiveFilter(AppDbContext context)
        {
            _context = context;
        }

        public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
        {
            var idClaim = context.HttpContext.User.FindFirstValue(ClaimTypes.NameIdentifier);

            if (idClaim != null)
            {
                var isActive = int.TryParse(idClaim, out var userId) &&
                    await _context.Users
                        .AsNoTracking()
                        .Where(u => u.Id == userId)
                        .Select(u => u.IsActive)
                        .FirstOrDefaultAsync(context.HttpContext.RequestAborted);

                if (!isActive)
                {
                    context.Result = new ObjectResult(new { message = "Your account has been frozen or removed." })
                    {
                        StatusCode = StatusCodes.Status401Unauthorized
                    };
                    return;
                }
            }

            await next();
        }
    }
}

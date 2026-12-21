using HRSYS.Common;
using HRSYS.Data;
using HRSYS.Dtos;
using HRSYS.Models;
using HRSYS.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace HRSYS.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [EnableRateLimiting("auth")]
    public class AuthController : ControllerBase
    {
        // Verified against when the e-mail is unknown, so a login attempt takes the same time either way
        // and cannot be used to discover which e-mails are registered.
        private static readonly string DummyHash = BCrypt.Net.BCrypt.HashPassword("clarity-timing-equaliser");

        private readonly AppDbContext _context;
        private readonly ITokenService _tokens;
        private readonly IConfiguration _configuration;

        public AuthController(AppDbContext context, ITokenService tokens, IConfiguration configuration)
        {
            _context = context;
            _tokens = tokens;
            _configuration = configuration;
        }

        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken cancellationToken)
        {
            if (!_configuration.GetValue("Security:AllowRegistration", true))
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "Self-registration is disabled. Ask an administrator to create your account." });

            var email = request.Email.Trim().ToLowerInvariant();

            if (await _context.Users.AnyAsync(u => u.Email == email, cancellationToken))
                return Conflict(new { message = "This email is already registered." });

            _context.Users.Add(new User
            {
                Name = request.Name.Trim(),
                Email = email,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
                Role = Roles.User, // clients can never choose their own role
                IsActive = true
            });

            try
            {
                await _context.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException)
            {
                // Two simultaneous registrations for the same e-mail: the unique index rejects the second one.
                return Conflict(new { message = "This email is already registered." });
            }

            return Ok(new { message = "Account created successfully." });
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken cancellationToken)
        {
            var email = request.Email.Trim().ToLowerInvariant();

            var user = await _context.Users
                .AsNoTracking()
                .FirstOrDefaultAsync(u => u.Email == email, cancellationToken);

            var passwordOk = BCrypt.Net.BCrypt.Verify(request.Password, user?.PasswordHash ?? DummyHash);

            if (user == null || !passwordOk)
                return Unauthorized(new { message = "Incorrect email or password." });

            if (!user.IsActive)
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "This account is frozen. Please contact your administrator." });

            var (token, expiresAt) = _tokens.CreateToken(user);

            return Ok(new
            {
                message = "Signed in successfully.",
                token,
                expiresAt,
                userId = user.Id,
                userName = user.Name,
                role = user.Role
            });
        }
    }
}

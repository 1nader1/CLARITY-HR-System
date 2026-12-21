using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using HRSYS.Models;
using HRSYS.Options;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace HRSYS.Services
{
    /// <summary>Issues signed JWTs. Key, issuer, audience and lifetime all come from configuration.</summary>
    public sealed class TokenService : ITokenService
    {
        private readonly JwtOptions _options;
        private readonly SigningCredentials _credentials;

        public TokenService(IOptions<JwtOptions> options)
        {
            _options = options.Value;
            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.Key));
            _credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        }

        public (string Token, DateTime ExpiresAtUtc) CreateToken(User user)
        {
            var expires = DateTime.UtcNow.AddMinutes(_options.ExpiryMinutes);

            var descriptor = new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                    new Claim(ClaimTypes.Name, user.Name),
                    new Claim(ClaimTypes.Email, user.Email),
                    new Claim(ClaimTypes.Role, user.Role),
                }),
                Expires = expires,
                Issuer = _options.Issuer,
                Audience = _options.Audience,
                SigningCredentials = _credentials
            };

            var handler = new JwtSecurityTokenHandler();
            return (handler.WriteToken(handler.CreateToken(descriptor)), expires);
        }
    }
}

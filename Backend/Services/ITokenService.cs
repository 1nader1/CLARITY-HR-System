using HRSYS.Models;

namespace HRSYS.Services
{
    public interface ITokenService
    {
        (string Token, DateTime ExpiresAtUtc) CreateToken(User user);
    }
}

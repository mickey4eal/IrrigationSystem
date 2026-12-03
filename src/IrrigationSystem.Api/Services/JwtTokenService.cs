using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using IrrigationSystem.Domain.Entities;
using Microsoft.IdentityModel.Tokens;

namespace IrrigationSystem.Api.Services;

public class JwtOptions
{
    public string Key { get; set; } = string.Empty;
    public string Issuer { get; set; } = "IrrigationSystem";
    public string Audience { get; set; } = "IrrigationSystem";
    public int ExpiryHours { get; set; } = 12;
}

public class JwtTokenService(JwtOptions options)
{
    public string CreateToken(User user)
    {
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new Claim(JwtRegisteredClaimNames.UniqueName, user.Username),
            new Claim(ClaimTypes.Role, user.Role),
        };

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(options.Key));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: options.Issuer,
            audience: options.Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddHours(options.ExpiryHours),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

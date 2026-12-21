namespace HRSYS.Options
{
    public sealed class JwtOptions
    {
        public const string Section = "Jwt";

        /// <summary>HMAC signing key. Must be supplied through configuration (never committed) and be at least 32 characters.</summary>
        public string Key { get; set; } = string.Empty;
        public string Issuer { get; set; } = "clarity-hr-api";
        public string Audience { get; set; } = "clarity-hr-app";
        public int ExpiryMinutes { get; set; } = 480;
    }
}

using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using HRSYS.Data;
using HRSYS.Filters;
using HRSYS.Options;
using HRSYS.Repositories;
using HRSYS.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

// ---------------------------------------------------------------------------------------------
// Configuration - fail fast with a clear message instead of failing later in a confusing way.
// Secrets are NEVER stored in the repository: supply them through environment variables,
// `dotnet user-secrets` (development) or your hosting platform's secret store.
// ---------------------------------------------------------------------------------------------
var connectionString = config.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connectionString))
    throw new InvalidOperationException(
        "ConnectionStrings:DefaultConnection is not configured. See the README (Configuration) for how to set it.");

var jwt = config.GetSection(JwtOptions.Section).Get<JwtOptions>() ?? new JwtOptions();
if (string.IsNullOrWhiteSpace(jwt.Key) || jwt.Key.Length < 32)
    throw new InvalidOperationException(
        "Jwt:Key is missing or shorter than 32 characters. Generate one with: openssl rand -base64 48");

var ai = config.GetSection(AiOptions.Section).Get<AiOptions>() ?? new AiOptions();
var useGemini = string.Equals(ai.Provider, "Gemini", StringComparison.OrdinalIgnoreCase);
if (useGemini && string.IsNullOrWhiteSpace(ai.Gemini.ApiKey))
    throw new InvalidOperationException("Ai:Provider is 'Gemini' but Ai:Gemini:ApiKey is not configured.");

builder.Services.Configure<JwtOptions>(config.GetSection(JwtOptions.Section));
builder.Services.Configure<AiOptions>(config.GetSection(AiOptions.Section));

// ---------------------------------------------------------------------------------------------
// Database (MySQL / MariaDB through Pomelo). The server version is configured, not auto-detected,
// so building the DbContext options never opens a connection.
// ---------------------------------------------------------------------------------------------
var serverVersion = ServerVersion.Parse(config["Database:ServerVersion"] ?? "8.0.36-mysql");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseMySql(connectionString, serverVersion, mySql => mySql.EnableRetryOnFailure()));

// ---------------------------------------------------------------------------------------------
// Application services
// ---------------------------------------------------------------------------------------------
builder.Services.AddScoped<IEmployeeRepository, EmployeeRepository>();
builder.Services.AddSingleton<ITokenService, TokenService>();
builder.Services.AddSingleton<IPdfService, PdfService>();

// The AI provider is chosen by configuration; the controller only knows the IAiService interface.
if (useGemini)
{
    builder.Services.AddHttpClient<IAiService, GeminiAiService>(client =>
    {
        client.BaseAddress = new Uri("https://generativelanguage.googleapis.com/");
        client.Timeout = TimeSpan.FromSeconds(ai.TimeoutSeconds);
    });
}
else
{
    builder.Services.AddHttpClient<IAiService, OllamaAiService>(client =>
    {
        client.BaseAddress = new Uri(ai.Ollama.BaseUrl.TrimEnd('/') + "/");
        client.Timeout = TimeSpan.FromSeconds(ai.TimeoutSeconds);
    });
}

// ---------------------------------------------------------------------------------------------
// Controllers, validation and error shape ({ "message": "..." } everywhere)
// ---------------------------------------------------------------------------------------------
builder.Services
    .AddControllers(options => options.Filters.Add<CheckUserActiveFilter>())
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var errors = context.ModelState
                .Where(entry => entry.Value is { Errors.Count: > 0 })
                .ToDictionary(
                    entry => entry.Key,
                    entry => entry.Value!.Errors.Select(e => e.ErrorMessage).ToArray());

            var first = errors.Values.SelectMany(messages => messages).FirstOrDefault(m => !string.IsNullOrWhiteSpace(m))
                        ?? "The request is not valid.";

            return new BadRequestObjectResult(new { message = first, errors });
        };
    });

// ---------------------------------------------------------------------------------------------
// Authentication / authorization (JWT bearer)
// ---------------------------------------------------------------------------------------------
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwt.Issuer,
            ValidAudience = jwt.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
            ClockSkew = TimeSpan.FromMinutes(1),
            RoleClaimType = ClaimTypes.Role,
            NameClaimType = ClaimTypes.Name
        };
    });
builder.Services.AddAuthorization();

// ---------------------------------------------------------------------------------------------
// CORS - only the configured front-end origins may call the API from a browser.
// ---------------------------------------------------------------------------------------------
var allowedOrigins = config.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>();
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        if (allowedOrigins.Length > 0)
            policy.WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod();
    });
});

// ---------------------------------------------------------------------------------------------
// Rate limiting - slows down password guessing and protects the (expensive) AI endpoint.
// ---------------------------------------------------------------------------------------------
var authPerMinute = config.GetValue("Security:AuthRequestsPerMinute", 10);
var aiPerMinute = config.GetValue("Security:AiRequestsPerMinute", 10);

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, token) =>
    {
        context.HttpContext.Response.ContentType = "application/json";
        await context.HttpContext.Response.WriteAsync("{\"message\":\"Too many requests. Please wait a moment and try again.\"}", token);
    };

    options.AddPolicy("auth", http => RateLimitPartition.GetFixedWindowLimiter(
        http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = authPerMinute, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));

    options.AddPolicy("ai", http => RateLimitPartition.GetFixedWindowLimiter(
        http.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = aiPerMinute, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
});

// Behind a reverse proxy (nginx in docker-compose) the real client IP is in X-Forwarded-For.
// Only enable this when the API is reachable exclusively through that proxy.
var trustForwardedHeaders = config.GetValue("Security:TrustForwardedHeaders", false);
if (trustForwardedHeaders)
{
    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.KnownNetworks.Clear();
        options.KnownProxies.Clear();
    });
}

// ---------------------------------------------------------------------------------------------
// Swagger (development only) with a "Authorize" button for the JWT
// ---------------------------------------------------------------------------------------------
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo { Title = "CLARITY HR API", Version = "v1" });
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Paste the token returned by POST /api/Auth/login."
    });
    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" } },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

if (trustForwardedHeaders)
    app.UseForwardedHeaders();

// Unhandled exceptions are logged and answered with a generic message - details never reach the client.
app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
{
    context.Response.StatusCode = StatusCodes.Status500InternalServerError;
    context.Response.ContentType = "application/json";
    await context.Response.WriteAsJsonAsync(new
    {
        message = "An unexpected error occurred. Please try again later.",
        traceId = context.TraceIdentifier
    });
}));

if (config.GetValue("Security:HttpsRedirection", false))
    app.UseHttpsRedirection();

app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    context.Response.Headers["Referrer-Policy"] = "no-referrer";
    await next();
});

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.MapGet("/health", async (AppDbContext db, CancellationToken cancellationToken) =>
    await db.Database.CanConnectAsync(cancellationToken)
        ? Results.Ok(new { status = "healthy" })
        : Results.Json(new { status = "unhealthy" }, statusCode: StatusCodes.Status503ServiceUnavailable));

await DatabaseInitializer.InitializeAsync(app.Services, config, app.Logger);

app.Run();

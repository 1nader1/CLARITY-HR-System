using System.Net.Http.Json;
using System.Text.Json;
using HRSYS.Options;
using Microsoft.Extensions.Options;

namespace HRSYS.Services
{
    /// <summary>Résumé analysis through a locally hosted Ollama model - résumés never leave the machine.</summary>
    public sealed class OllamaAiService : IAiService
    {
        private readonly HttpClient _http;
        private readonly AiOptions _options;
        private readonly ILogger<OllamaAiService> _logger;

        public OllamaAiService(HttpClient http, IOptions<AiOptions> options, ILogger<OllamaAiService> logger)
        {
            _http = http;
            _options = options.Value;
            _logger = logger;
        }

        public async Task<string> AnalyzeResumeAsync(string resumeText, CancellationToken cancellationToken = default)
        {
            var body = new
            {
                model = _options.Ollama.Model,
                prompt = ResumePrompt.Build(resumeText),
                stream = false,
                format = "json",
                options = new { temperature = 0, num_ctx = 4096 }
            };

            try
            {
                using var response = await _http.PostAsJsonAsync("api/generate", body, cancellationToken);

                if (!response.IsSuccessStatusCode)
                {
                    var detail = await response.Content.ReadAsStringAsync(cancellationToken);
                    _logger.LogWarning("Ollama returned {Status}: {Detail}", (int)response.StatusCode, detail);
                    throw new AiServiceException($"The AI service returned an error ({(int)response.StatusCode}).");
                }

                await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
                using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);

                if (doc.RootElement.ValueKind == JsonValueKind.Object &&
                    doc.RootElement.TryGetProperty("response", out var text) &&
                    text.ValueKind == JsonValueKind.String)
                {
                    return text.GetString() ?? string.Empty;
                }

                throw new AiResponseException("The AI service returned an unexpected payload.");
            }
            catch (HttpRequestException ex)
            {
                _logger.LogWarning(ex, "Ollama is unreachable at {BaseAddress}", _http.BaseAddress);
                throw new AiServiceException("The AI service is unreachable.", ex);
            }
            catch (TaskCanceledException ex) when (!cancellationToken.IsCancellationRequested)
            {
                throw new AiServiceException("The AI service timed out.", ex);
            }
            catch (JsonException ex)
            {
                throw new AiResponseException("The AI service returned invalid JSON.", ex);
            }
        }
    }
}

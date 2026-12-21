using System.Net.Http.Json;
using System.Text.Json;
using HRSYS.Options;
using Microsoft.Extensions.Options;

namespace HRSYS.Services
{
    /// <summary>
    /// Optional alternative provider (Google Gemini). Enable with Ai:Provider=Gemini and Ai:Gemini:ApiKey.
    /// Note: unlike the default Ollama provider, résumé text is sent to a third party.
    /// </summary>
    public sealed class GeminiAiService : IAiService
    {
        private readonly HttpClient _http;
        private readonly AiOptions _options;
        private readonly ILogger<GeminiAiService> _logger;

        public GeminiAiService(HttpClient http, IOptions<AiOptions> options, ILogger<GeminiAiService> logger)
        {
            _http = http;
            _options = options.Value;
            _logger = logger;
        }

        public async Task<string> AnalyzeResumeAsync(string resumeText, CancellationToken cancellationToken = default)
        {
            var body = new
            {
                contents = new[] { new { parts = new[] { new { text = ResumePrompt.Build(resumeText) } } } },
                generationConfig = new { responseMimeType = "application/json", temperature = 0 }
            };

            using var request = new HttpRequestMessage(HttpMethod.Post, $"v1beta/models/{_options.Gemini.Model}:generateContent")
            {
                Content = JsonContent.Create(body)
            };
            // The key travels in a header, not in the URL, so it never ends up in logs.
            request.Headers.Add("x-goog-api-key", _options.Gemini.ApiKey);

            try
            {
                using var response = await _http.SendAsync(request, cancellationToken);

                if (!response.IsSuccessStatusCode)
                {
                    var detail = await response.Content.ReadAsStringAsync(cancellationToken);
                    _logger.LogWarning("Gemini returned {Status}: {Detail}", (int)response.StatusCode, detail);
                    throw new AiServiceException($"The AI service returned an error ({(int)response.StatusCode}).");
                }

                await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
                using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);

                try
                {
                    return doc.RootElement
                        .GetProperty("candidates")[0]
                        .GetProperty("content")
                        .GetProperty("parts")[0]
                        .GetProperty("text")
                        .GetString() ?? string.Empty;
                }
                catch (Exception ex) when (ex is KeyNotFoundException or InvalidOperationException or IndexOutOfRangeException)
                {
                    throw new AiResponseException("The AI service returned an unexpected payload.", ex);
                }
            }
            catch (HttpRequestException ex)
            {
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

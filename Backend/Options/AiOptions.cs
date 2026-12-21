namespace HRSYS.Options
{
    public sealed class AiOptions
    {
        public const string Section = "Ai";

        /// <summary>"Ollama" (default, runs locally) or "Gemini".</summary>
        public string Provider { get; set; } = "Ollama";
        public int TimeoutSeconds { get; set; } = 180;

        /// <summary>Maximum number of résumé characters forwarded to the model.</summary>
        public int MaxResumeCharacters { get; set; } = 12000;

        public OllamaOptions Ollama { get; set; } = new();
        public GeminiOptions Gemini { get; set; } = new();
    }

    public sealed class OllamaOptions
    {
        public string BaseUrl { get; set; } = "http://localhost:11434";
        public string Model { get; set; } = "gemma:2b";
    }

    public sealed class GeminiOptions
    {
        public string ApiKey { get; set; } = string.Empty;
        public string Model { get; set; } = "gemini-2.5-flash";
    }
}

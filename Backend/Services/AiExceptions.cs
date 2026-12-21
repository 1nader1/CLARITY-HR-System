namespace HRSYS.Services
{
    /// <summary>The AI provider could not be reached, timed out, or returned an error status.</summary>
    public sealed class AiServiceException : Exception
    {
        public AiServiceException(string message, Exception? inner = null) : base(message, inner) { }
    }

    /// <summary>The AI provider answered, but the answer could not be understood.</summary>
    public sealed class AiResponseException : Exception
    {
        public AiResponseException(string message, Exception? inner = null) : base(message, inner) { }
    }
}

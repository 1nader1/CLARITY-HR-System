namespace HRSYS.Services
{
    public interface IAiService
    {
        /// <summary>Sends résumé text to the model and returns the raw JSON text it produced.</summary>
        Task<string> AnalyzeResumeAsync(string resumeText, CancellationToken cancellationToken = default);
    }
}

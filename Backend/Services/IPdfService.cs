namespace HRSYS.Services
{
    public interface IPdfService
    {
        /// <summary>Extracts plain text from a PDF stream. Throws <see cref="InvalidDataException"/> if the file is not a readable PDF.</summary>
        string ExtractText(Stream pdf, int maxCharacters);
    }
}

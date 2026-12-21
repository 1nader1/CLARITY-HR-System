using System.Text;
using System.Text.RegularExpressions;
using UglyToad.PdfPig;

namespace HRSYS.Services
{
    public sealed class PdfService : IPdfService
    {
        private const int MaxPages = 15;
        private static readonly Regex Whitespace = new(@"\s+", RegexOptions.Compiled);

        public string ExtractText(Stream pdf, int maxCharacters)
        {
            var builder = new StringBuilder();

            try
            {
                using var document = PdfDocument.Open(pdf);

                foreach (var page in document.GetPages())
                {
                    if (page.Number > MaxPages || builder.Length >= maxCharacters)
                        break;

                    builder.Append(page.Text).Append(' ');
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                throw new InvalidDataException("The PDF could not be read.", ex);
            }

            var text = Whitespace.Replace(builder.ToString(), " ").Trim();
            return text.Length > maxCharacters ? text[..maxCharacters] : text;
        }
    }
}

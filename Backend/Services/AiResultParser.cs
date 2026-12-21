using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Text;
using System.Text.Json;

namespace HRSYS.Services
{
    public sealed record AiAnalysis(string FullName, string Email, string AppliedPosition, int MatchScore, string Feedback);

    /// <summary>
    /// Turns the (untrusted, sometimes sloppy) model output into a safe, bounded record.
    /// Small local models often wrap JSON in markdown, change key casing, or return numbers as strings.
    /// </summary>
    public static class AiResultParser
    {
        private static readonly EmailAddressAttribute EmailValidator = new();

        public static AiAnalysis Parse(string raw)
        {
            if (string.IsNullOrWhiteSpace(raw))
                throw new AiResponseException("The AI service returned an empty answer.");

            try
            {
                using var doc = JsonDocument.Parse(ExtractJson(raw));
                var root = doc.RootElement;

                if (root.ValueKind == JsonValueKind.Array)
                {
                    if (root.GetArrayLength() == 0)
                        throw new AiResponseException("The AI service returned an empty list.");
                    root = root[0];
                }

                if (root.ValueKind != JsonValueKind.Object)
                    throw new AiResponseException("The AI service did not return a JSON object.");

                var fullName = Limit(Text(Find(root, "FullName")), 200);
                var email = Limit(Text(Find(root, "Email")).Trim(), 255);
                var position = Limit(Text(Find(root, "AppliedPosition")), 200);
                var feedback = Limit(Text(Find(root, "AiFeedback")), 4000);

                return new AiAnalysis(
                    string.IsNullOrWhiteSpace(fullName) ? "Unknown" : fullName.Trim(),
                    EmailValidator.IsValid(email) ? email : string.Empty,
                    position.Trim(),
                    Score(Find(root, "MatchScore")),
                    feedback.Trim());
            }
            catch (JsonException ex)
            {
                throw new AiResponseException("The AI service returned invalid JSON.", ex);
            }
        }

        private static string ExtractJson(string raw)
        {
            var text = raw.Trim();
            var objectStart = text.IndexOf('{');
            var objectEnd = text.LastIndexOf('}');
            if (objectStart >= 0 && objectEnd > objectStart)
                return text[objectStart..(objectEnd + 1)];

            var arrayStart = text.IndexOf('[');
            var arrayEnd = text.LastIndexOf(']');
            if (arrayStart >= 0 && arrayEnd > arrayStart)
                return text[arrayStart..(arrayEnd + 1)];

            return text;
        }

        private static JsonElement? Find(JsonElement obj, string name)
        {
            foreach (var property in obj.EnumerateObject())
            {
                if (string.Equals(property.Name, name, StringComparison.OrdinalIgnoreCase))
                    return property.Value;
            }
            return null;
        }

        private static string Text(JsonElement? element)
        {
            if (element is null) return string.Empty;
            var value = element.Value;

            switch (value.ValueKind)
            {
                case JsonValueKind.String:
                    return value.GetString() ?? string.Empty;
                case JsonValueKind.Number:
                    return value.GetRawText();
                case JsonValueKind.Array:
                    var items = value.EnumerateArray().Select(item => Text(item)).Where(s => s.Length > 0).ToList();
                    return items.Count == 0 ? string.Empty : "- " + string.Join("\n- ", items);
                case JsonValueKind.Object:
                    return value.GetRawText();
                default:
                    return string.Empty;
            }
        }

        private static int Score(JsonElement? element)
        {
            if (element is null) return 0;
            var value = element.Value;
            double score = 0;

            if (value.ValueKind == JsonValueKind.Number)
            {
                value.TryGetDouble(out score);
            }
            else if (value.ValueKind == JsonValueKind.String)
            {
                var digits = new StringBuilder();
                foreach (var c in value.GetString() ?? string.Empty)
                {
                    if (char.IsDigit(c) || c == '.') digits.Append(c);
                }
                double.TryParse(digits.ToString(), NumberStyles.Float, CultureInfo.InvariantCulture, out score);
            }

            if (double.IsNaN(score) || double.IsInfinity(score)) return 0;
            return (int)Math.Clamp(Math.Round(score), 0, 100);
        }

        private static string Limit(string value, int max) => value.Length > max ? value[..max] : value;
    }
}

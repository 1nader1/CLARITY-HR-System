namespace HRSYS.Models
{
    public class Candidate
    {
        public int Id { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string AppliedPosition { get; set; } = string.Empty;

        /// <summary>AI generated score, always clamped to 0-100 before it is stored.</summary>
        public int MatchScore { get; set; }

        public string AiFeedback { get; set; } = string.Empty;
        public DateTime AppliedDate { get; set; } = DateTime.UtcNow;
    }
}

using HRSYS.Common;
using HRSYS.Data;
using HRSYS.Models;
using HRSYS.Options;
using HRSYS.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace HRSYS.Controllers
{
    /// <summary>
    /// AI résumé screening. Candidate data is personal data, so everything here is limited to Managers and Owners.
    /// </summary>
    [Authorize(Roles = Roles.ManagerOrOwner)]
    [Route("api/[controller]")]
    [ApiController]
    public class ResumeController : ControllerBase
    {
        private const long MaxUploadBytes = 5 * 1024 * 1024;

        private readonly IPdfService _pdfService;
        private readonly IAiService _aiService;
        private readonly AppDbContext _context;
        private readonly AiOptions _aiOptions;
        private readonly ILogger<ResumeController> _logger;

        public ResumeController(
            IPdfService pdfService,
            IAiService aiService,
            AppDbContext context,
            IOptions<AiOptions> aiOptions,
            ILogger<ResumeController> logger)
        {
            _pdfService = pdfService;
            _aiService = aiService;
            _context = context;
            _aiOptions = aiOptions.Value;
            _logger = logger;
        }

        [HttpPost("upload")]
        [EnableRateLimiting("ai")]
        [RequestSizeLimit(MaxUploadBytes + 1024 * 1024)]
        public async Task<IActionResult> UploadAndAnalyze(IFormFile? file, CancellationToken cancellationToken)
        {
            if (file == null || file.Length == 0)
                return BadRequest(new { message = "Please upload a PDF file." });

            if (file.Length > MaxUploadBytes)
                return BadRequest(new { message = "The file is too large (maximum 5 MB)." });

            // Do not trust the Content-Type header or the file name: check the real file signature.
            if (!await HasPdfSignatureAsync(file, cancellationToken))
                return BadRequest(new { message = "Only valid PDF files are allowed." });

            string extractedText;
            try
            {
                await using var stream = file.OpenReadStream();
                extractedText = _pdfService.ExtractText(stream, _aiOptions.MaxResumeCharacters);
            }
            catch (InvalidDataException)
            {
                return BadRequest(new { message = "The PDF could not be read." });
            }

            if (string.IsNullOrWhiteSpace(extractedText))
                return BadRequest(new { message = "No text could be extracted from the PDF (scanned documents are not supported)." });

            AiAnalysis analysis;
            try
            {
                var raw = await _aiService.AnalyzeResumeAsync(extractedText, cancellationToken);
                analysis = AiResultParser.Parse(raw);
            }
            catch (AiServiceException ex)
            {
                _logger.LogWarning(ex, "AI service failure");
                return StatusCode(StatusCodes.Status503ServiceUnavailable,
                    new { message = "The AI service is currently unavailable. Please try again later." });
            }
            catch (AiResponseException ex)
            {
                _logger.LogWarning(ex, "AI response could not be parsed");
                return StatusCode(StatusCodes.Status502BadGateway,
                    new { message = "The AI service returned an answer that could not be understood. Please try again." });
            }

            // A brand-new entity is built from the validated values: nothing the model says can set Id or other fields.
            var candidate = new Candidate
            {
                FullName = analysis.FullName,
                Email = analysis.Email,
                AppliedPosition = analysis.AppliedPosition,
                MatchScore = analysis.MatchScore,
                AiFeedback = analysis.Feedback,
                AppliedDate = DateTime.UtcNow
            };

            _context.Candidates.Add(candidate);
            await _context.SaveChangesAsync(cancellationToken);

            return Ok(candidate);
        }

        [HttpGet("all")]
        public async Task<IActionResult> GetAllCandidates(CancellationToken cancellationToken)
        {
            var candidates = await _context.Candidates
                .AsNoTracking()
                .OrderByDescending(c => c.MatchScore)
                .ThenByDescending(c => c.AppliedDate)
                .Take(500)
                .ToListAsync(cancellationToken);

            return Ok(candidates);
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> DeleteCandidate(int id, CancellationToken cancellationToken)
        {
            var candidate = await _context.Candidates.FindAsync(new object[] { id }, cancellationToken);
            if (candidate == null)
                return NotFound(new { message = $"Candidate {id} was not found." });

            _context.Candidates.Remove(candidate);
            await _context.SaveChangesAsync(cancellationToken);

            return Ok(new { message = "Candidate deleted." });
        }

        private static async Task<bool> HasPdfSignatureAsync(IFormFile file, CancellationToken cancellationToken)
        {
            var header = new byte[5];
            await using var stream = file.OpenReadStream();
            var read = await stream.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, cancellationToken);
            return read == header.Length && header[0] == '%' && header[1] == 'P' && header[2] == 'D' && header[3] == 'F' && header[4] == '-';
        }
    }
}

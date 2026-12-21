using HRSYS.Common;
using HRSYS.Dtos;
using HRSYS.Models;
using HRSYS.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HRSYS.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class EmployeesController : ControllerBase
    {
        private readonly IEmployeeRepository _repository;

        public EmployeesController(IEmployeeRepository repository)
        {
            _repository = repository;
        }

        private bool CanSeeSalaries => User.IsInRole(Roles.Manager) || User.IsInRole(Roles.Owner);

        private EmployeeResponse ToResponse(Employee e) => new()
        {
            Id = e.Id,
            Name = e.Name,
            Email = e.Email,
            Position = e.Position,
            Department = e.Department,
            // Salaries are confidential: regular users never receive the field.
            Salary = CanSeeSalaries ? e.Salary : null
        };

        [HttpGet]
        public async Task<ActionResult<IEnumerable<EmployeeResponse>>> GetEmployees(CancellationToken cancellationToken)
        {
            var employees = await _repository.GetAllAsync(cancellationToken);
            return Ok(employees.Select(ToResponse));
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<EmployeeResponse>> GetEmployee(int id, CancellationToken cancellationToken)
        {
            var employee = await _repository.GetByIdAsync(id, cancellationToken);
            if (employee == null) return NotFound(new { message = "Employee not found." });

            return Ok(ToResponse(employee));
        }

        [Authorize(Roles = Roles.ManagerOrOwner)]
        [HttpPost]
        public async Task<ActionResult<EmployeeResponse>> AddEmployee([FromBody] EmployeeRequest request, CancellationToken cancellationToken)
        {
            var email = request.Email.Trim().ToLowerInvariant();

            if (await _repository.EmailExistsAsync(email, null, cancellationToken))
                return Conflict(new { message = "This email already belongs to another employee." });

            var employee = new Employee
            {
                Name = request.Name.Trim(),
                Email = email,
                Department = request.Department.Trim(),
                Position = request.Position.Trim(),
                Salary = request.Salary
            };

            try
            {
                await _repository.AddAsync(employee, cancellationToken);
            }
            catch (DbUpdateException)
            {
                return Conflict(new { message = "This email already belongs to another employee." });
            }

            return CreatedAtAction(nameof(GetEmployee), new { id = employee.Id }, ToResponse(employee));
        }

        [Authorize(Roles = Roles.ManagerOrOwner)]
        [HttpPut("{id:int}")]
        public async Task<IActionResult> UpdateEmployee(int id, [FromBody] EmployeeRequest request, CancellationToken cancellationToken)
        {
            var employee = await _repository.GetByIdAsync(id, cancellationToken);
            if (employee == null) return NotFound(new { message = "Employee not found." });

            var email = request.Email.Trim().ToLowerInvariant();

            if (await _repository.EmailExistsAsync(email, id, cancellationToken))
                return Conflict(new { message = "This email already belongs to another employee." });

            employee.Name = request.Name.Trim();
            employee.Email = email;
            employee.Department = request.Department.Trim();
            employee.Position = request.Position.Trim();
            employee.Salary = request.Salary;

            try
            {
                await _repository.UpdateAsync(employee, cancellationToken);
            }
            catch (DbUpdateException)
            {
                return Conflict(new { message = "This email already belongs to another employee." });
            }

            return NoContent();
        }

        [Authorize(Roles = Roles.ManagerOrOwner)]
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> DeleteEmployee(int id, CancellationToken cancellationToken)
        {
            var deleted = await _repository.DeleteAsync(id, cancellationToken);
            if (!deleted) return NotFound(new { message = "Employee not found." });

            return NoContent();
        }
    }
}

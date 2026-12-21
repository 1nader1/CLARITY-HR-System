import { ReportService } from './report';
import { Employee } from '../models/employee.model';

describe('ReportService', () => {
  const service = new ReportService();
  const employees: Employee[] = [
    { id: 1, name: 'Sara, Ahmad', email: 'sara@example.com', department: 'IT', position: 'Dev', salary: 1500 },
    { id: 2, name: 'Omar "OK" Khaled', email: 'omar@example.com', department: 'HR', position: 'Recruiter', salary: 700 }
  ];

  it('quotes cells and escapes commas and quotes', () => {
    expect(service.csvCell('Sara, Ahmad')).toBe('"Sara, Ahmad"');
    expect(service.csvCell('Omar "OK"')).toBe('"Omar ""OK"""');
  });

  it('neutralises spreadsheet formulas (CSV injection)', () => {
    expect(service.csvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"');
    expect(service.csvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(service.csvCell('+1+1')).toBe('"\'+1+1"');
  });

  it('keeps negative and plain numbers intact', () => {
    expect(service.csvCell(-5)).toBe('"-5"');
    expect(service.csvCell(1500)).toBe('"1500"');
  });

  it('builds a header and one row per employee', () => {
    const lines = service.buildCsv(employees).split('\r\n');
    expect(lines.length).toBe(3);
    expect(lines[0]).toBe('"Name","Email","Department","Position","Salary"');
    expect(lines[1]).toContain('"Sara, Ahmad"');
  });

  it('reports "no match" instead of downloading an empty file', () => {
    expect(service.generateEmployeeReport(employees, 'salary', 'greater', 99999, '')).toBe(false);
    expect(service.generateEmployeeReport(employees, 'department', 'greater', 0, 'Finance')).toBe(false);
  });
});

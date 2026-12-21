import { Injectable } from '@angular/core';
import { Employee } from '../models/employee.model';

@Injectable({
  providedIn: 'root'
})
export class ReportService {

  /** Filters employees by the chosen criteria and triggers a CSV download. Returns false when nothing matches. */
  generateEmployeeReport(employees: Employee[], reportType: string, condition: string, amount: number, dept: string): boolean {
    let filtered: Employee[] = [];

    if (reportType === 'salary') {
      filtered = employees.filter(emp => {
        const salary = emp.salary ?? 0;
        return condition === 'greater' ? salary >= amount : salary <= amount;
      });
    } else if (reportType === 'department') {
      filtered = employees.filter(emp => emp.department === dept);
    }

    if (filtered.length === 0) {
      return false;
    }

    this.downloadCsv(this.buildCsv(filtered), reportType);
    return true;
  }

  /**
   * Builds the CSV text. Every cell is quoted and escaped (RFC 4180), and cells that start with
   * =, +, - or @ get a leading apostrophe so spreadsheet apps cannot execute them as formulas (CSV injection).
   */
  buildCsv(employees: Employee[]): string {
    const header = ['Name', 'Email', 'Department', 'Position', 'Salary'];
    const rows = employees.map(emp => [emp.name, emp.email, emp.department, emp.position, emp.salary ?? '']);
    return [header, ...rows].map(row => row.map(cell => this.csvCell(cell)).join(',')).join('\r\n');
  }

  csvCell(value: unknown): string {
    let text = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) {
      text = `'${text}`;
    }
    return `"${text.replace(/"/g, '""')}"`;
  }

  private downloadCsv(csv: string, reportType: string) {
    // The BOM makes Excel open Arabic text correctly.
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `HR_Report_${reportType}_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();

    window.URL.revokeObjectURL(url);
  }
}

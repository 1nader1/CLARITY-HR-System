import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { NgApexchartsModule } from 'ng-apexcharts';
import { FormsModule } from '@angular/forms';
import { EmployeeService } from '../services/employee';
import { NotificationService } from '../services/notification';
import { ReportService } from '../services/report';
import { AuthService } from '../services/auth';
import { Employee } from '../models/employee.model';
import { apiErrorMessage } from '../services/api-error';

/** Total monthly payroll (JD) above which a financial alert is raised. */
const PAYROLL_ALERT_THRESHOLD = 50000;

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, TranslateModule, NgApexchartsModule, FormsModule],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.css']
})
export class DashboardComponent implements OnInit {

  isLoaded = false;
  hasData = false;
  showReportModal = false;
  reportEmpty = false;
  /** Payroll figures, the salary chart and reports are only available to Managers and Owners. */
  canSeePayroll = false;

  stats = {
    totalEmployees: 0,
    departmentsCount: 0,
    totalPayroll: '0 JD',
    siteVisits: 0
  };

  employees: Employee[] = [];
  reportType = 'salary';
  salaryCondition = 'greater';
  salaryAmount = 500;
  selectedDept = '';
  departments: string[] = [];

  public barChartOptions: any;
  public pieChartOptions: any;

  constructor(
    private employeeService: EmployeeService,
    private reportService: ReportService,
    private cdr: ChangeDetectorRef,
    private notify: NotificationService,
    private translate: TranslateService,
    private authService: AuthService
  ) {}

  ngOnInit() {
    this.canSeePayroll = this.authService.isManagerOrOwner();
    this.loadSignIns();
    this.fetchRealData();
  }

  toggleReportModal() {
    this.showReportModal = !this.showReportModal;
    this.reportEmpty = false;
  }

  generateReport() {
    const ok = this.reportService.generateEmployeeReport(
      this.employees, this.reportType, this.salaryCondition, this.salaryAmount, this.selectedDept);

    if (!ok) {
      this.reportEmpty = true;
      return;
    }
    this.toggleReportModal();
  }

  fetchRealData() {
    this.employeeService.getEmployees().subscribe({
      next: (data: Employee[]) => {
        this.employees = data ?? [];
        this.hasData = this.employees.length > 0;

        const depts = Array.from(new Set(this.employees.map(e => e.department).filter(d => !!d)));
        this.departments = depts;

        const totalSal = this.employees.reduce((sum, e) => sum + (e.salary ?? 0), 0);

        this.stats = {
          ...this.stats,
          totalEmployees: this.employees.length,
          departmentsCount: depts.length,
          totalPayroll: totalSal.toLocaleString() + ' JD'
        };

        if (this.canSeePayroll && totalSal >= PAYROLL_ALERT_THRESHOLD) {
          this.notify.showFinancialAlert(
            `${this.translate.instant('NOTIFICATIONS.FINANCIAL_ALERT_MSG')} (${totalSal.toLocaleString()} JD)`);
        }

        if (this.hasData) {
          this.initCharts(this.employees, depts);
        }
        this.isLoaded = true;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.notify.showError(apiErrorMessage(err, this.translate, 'NOTIFICATIONS.EMP_FETCH_ERR'));
        this.isLoaded = true;
        this.cdr.detectChanges();
      }
    });
  }

  initCharts(data: Employee[], uniqueDepts: string[]) {
    const deptCounts = uniqueDepts.map(d => data.filter(e => e.department === d).length);

    this.pieChartOptions = {
      series: deptCounts,
      chart: { type: 'donut', height: 350, fontFamily: 'inherit' },
      labels: uniqueDepts,
      colors: ['#4a90e2', '#50e3c2', '#f5a623', '#d0021b', '#bd10e0']
    };

    this.barChartOptions = {
      series: [{
        name: this.translate.instant('DASHBOARD.PAYROLL_SERIES'),
        data: uniqueDepts.map(d => data.filter(e => e.department === d).reduce((s, e) => s + (e.salary ?? 0), 0))
      }],
      chart: { type: 'bar', height: 350, toolbar: { show: false } },
      xaxis: { categories: uniqueDepts },
      colors: ['#4a90e2']
    };
  }

  /** Sign-in counter kept per browser (see Login). A milestone toast appears every 50 sign-ins. */
  loadSignIns() {
    let current = 0;
    try {
      current = parseInt(localStorage.getItem('site_visits') ?? '0', 10) || 0;
      this.stats.siteVisits = current;

      if (current > 0 && current % 50 === 0 && localStorage.getItem('notified_visits') !== String(current)) {
        this.notify.showMilestone(`${this.translate.instant('NOTIFICATIONS.MILESTONE_MSG')} ${current}`);
        localStorage.setItem('notified_visits', String(current));
      }
    } catch {
      this.stats.siteVisits = current;
    }
  }
}

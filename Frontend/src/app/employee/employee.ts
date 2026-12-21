import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common'; 
import { FormsModule } from '@angular/forms';   
import { EmployeeService } from '../services/employee';
import { Employee as EmployeeModel } from '../models/employee.model'; 
import { TranslateModule } from '@ngx-translate/core';
import { NotificationService } from '../services/notification'; 
import { TranslateService } from '@ngx-translate/core';
import { AuthService } from '../services/auth';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '../services/api-error';

@Component({
  selector: 'app-employee',
  standalone: true,
  imports: [TranslateModule, CommonModule, FormsModule],
  templateUrl: './employee.html', 
  styleUrls: ['./employee.css'],
})
export class Employee implements OnInit { 
  
  isManager = false;
  employees: EmployeeModel[] = [];
  currentEmployee: EmployeeModel = this.emptyEmployee();
  
  isEditing: boolean = false; 
  showForm: boolean = false;
  emailError = false;
  
  currentPage: number = 1;
  itemsPerPage: number = 6;

  departments = ['IT', 'HR', 'Marketing', 'Sales', 'Finance'];
  
  jobMap: { [key: string]: string[] } = {
    'IT': ['Full Stack Developer', 'Frontend Developer', 'Backend Developer', 'System Admin', 'IT Support'],
    'HR': ['HR Manager', 'Recruiter', 'Payroll Specialist', 'Training Coordinator'],
    'Marketing': ['Content Creator', 'Social Media Manager', 'SEO Specialist', 'Graphic Designer'],
    'Sales': ['Sales Manager', 'Account Executive', 'Sales Representative'],
    'Finance': ['Accountant', 'Financial Analyst', 'Auditor', 'Finance Manager']
  };

  filteredPositions: string[] = [];

  constructor(
    private employeeService: EmployeeService,
    private cdr: ChangeDetectorRef,
    private notify: NotificationService,
    private translate: TranslateService,
    private authService: AuthService
  ) {}

  ngOnInit() {
    this.isManager = this.authService.isManagerOrOwner();
    this.loadEmployees();
  }

  private emptyEmployee(): EmployeeModel {
    return { id: 0, name: '', email: '', position: '', salary: 0, department: '' };
  }

  get paginatedEmployees() {
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    return this.employees.slice(startIndex, startIndex + this.itemsPerPage);
  }

  get totalPages() {
    return Math.ceil(this.employees.length / this.itemsPerPage);
  }

  get pagesArray() {
    const total = this.totalPages;
    const current = this.currentPage;
    const maxPagesToShow = 5; 
    
    let start = Math.max(1, current - Math.floor(maxPagesToShow / 2));
    let end = Math.min(total, start + maxPagesToShow - 1);

    if (end - start + 1 < maxPagesToShow) {
      start = Math.max(1, end - maxPagesToShow + 1);
    }

    const pages = [];
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }

  changePage(page: number) {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  onItemsPerPageChange(value: number) {
    this.itemsPerPage = value;
    this.currentPage = 1;
  }

  onDepartmentChange() {
    this.filteredPositions = this.jobMap[this.currentEmployee.department] || [];
    if (!this.filteredPositions.includes(this.currentEmployee.position)) {
      this.currentEmployee.position = '';
    }
  }

  loadEmployees() {
    this.employeeService.getEmployees().subscribe({
      next: (data) => {
        this.employees = [...data];
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.notify.showError(apiErrorMessage(err, this.translate, 'NOTIFICATIONS.EMP_FETCH_ERR'), this.translate.instant('NOTIFICATIONS.ERROR_TITLE'));
      }
    });
  }

  openAddForm() {
    this.currentEmployee = this.emptyEmployee();
    this.filteredPositions = [];
    this.isEditing = false;
    this.showForm = true; 
  }

  onSubmit(form: any) {
    if (form.invalid) return; 

    this.emailError = false;
    const isDuplicate = this.employees.some(emp => 
      emp.email.toLowerCase() === this.currentEmployee.email.trim().toLowerCase() && 
      emp.id !== this.currentEmployee.id
    );

    if (isDuplicate) {
      this.emailError = true;
      this.notify.showError(this.translate.instant('NOTIFICATIONS.EMP_EMAIL_ERR'), this.translate.instant('NOTIFICATIONS.ERROR_TITLE'));
      return; 
    }

    const request$: Observable<unknown> = this.isEditing
      ? this.employeeService.updateEmployee(this.currentEmployee)
      : this.employeeService.addEmployee(this.currentEmployee);
    const successKey = this.isEditing ? 'NOTIFICATIONS.EMP_UPD_SUCCESS' : 'NOTIFICATIONS.EMP_ADD_SUCCESS';

    request$.subscribe({
      next: () => {
        this.notify.showSuccess(this.translate.instant(successKey), this.translate.instant('NOTIFICATIONS.SUCCESS_TITLE'));
        this.loadEmployees();
        this.resetForm();
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 409) {
          this.emailError = true;
        }
        this.notify.showError(
          err.status === 409
            ? this.translate.instant('NOTIFICATIONS.EMP_EMAIL_ERR')
            : apiErrorMessage(err, this.translate, 'NOTIFICATIONS.EMP_SAVE_ERR'),
          this.translate.instant('NOTIFICATIONS.ERROR_TITLE'));
        this.cdr.detectChanges();
      }
    });
  }

  editEmployee(emp: EmployeeModel) {
    this.currentEmployee = { ...emp }; 
    this.isEditing = true;
    this.onDepartmentChange(); 
    this.showForm = true;
  }

  deleteEmployee(id: number) {
    if(confirm(this.translate.instant('EMPLOYEES.DELETE_CONFIRM'))) {
      this.employeeService.deleteEmployee(id).subscribe({
        next: () => {
          this.notify.showSuccess(this.translate.instant('NOTIFICATIONS.EMP_DEL_SUCCESS'), this.translate.instant('NOTIFICATIONS.SUCCESS_TITLE'));
          this.loadEmployees();
        },
        error: (err) => {
          this.notify.showError(apiErrorMessage(err, this.translate, 'NOTIFICATIONS.EMP_DEL_ERR'), this.translate.instant('NOTIFICATIONS.ERROR_TITLE'));
        }
      });
    }
  }

  resetForm() {
    this.currentEmployee = this.emptyEmployee();
    this.filteredPositions = [];
    this.isEditing = false;
    this.showForm = false;
  }
}
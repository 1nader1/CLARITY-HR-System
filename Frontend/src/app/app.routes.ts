import { Routes } from '@angular/router';
import { Login } from './login/login';
import { Register } from './register/register';
import { Employee } from './employee/employee';
import { DashboardComponent } from './dashboard/dashboard';
import { ResumeAnalyzerComponent } from './resume-analyzer/resume-analyzer';
import { CandidatesBoardComponent } from './candidates-board/candidates-board';
import { UserManagementComponent } from './user-management/user-management';
import { authGuard, roleGuard } from './services/auth-guard';

export const routes: Routes = [
  { path: 'login', component: Login },
  { path: 'register', component: Register },
  { path: 'employees', component: Employee, canActivate: [authGuard] },
  { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
  // Candidate data is personal data: Managers and Owners only (the API enforces the same rule).
  { path: 'resume-analyzer', component: ResumeAnalyzerComponent, canActivate: [roleGuard('Manager', 'Owner')] },
  { path: 'candidates-board', component: CandidatesBoardComponent, canActivate: [roleGuard('Manager', 'Owner')] },
  { path: 'user-management', component: UserManagementComponent, canActivate: [roleGuard('Manager', 'Owner')] },
  { path: '', redirectTo: '/login', pathMatch: 'full' },
  { path: '**', redirectTo: '/login' }
];

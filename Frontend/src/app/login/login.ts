import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { AuthService } from '../services/auth';
import { apiErrorMessage } from '../services/api-error';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [TranslateModule, FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login implements OnInit {

  loginObj = {
    email: '',
    password: ''
  };

  errorMessage = '';
  infoMessage = '';
  isSubmitting = false;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private translate: TranslateService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    if (params.get('registered')) {
      this.infoMessage = this.translate.instant('LOGIN.REGISTERED_OK');
    } else if (params.get('expired')) {
      this.errorMessage = this.translate.instant('LOGIN.SESSION_EXPIRED');
    }
  }

  onLogin() {
    this.errorMessage = '';
    this.infoMessage = '';

    if (!this.loginObj.email || !this.loginObj.password) {
      this.errorMessage = this.translate.instant('LOGIN.FILL_ALL');
      return;
    }

    this.isSubmitting = true;

    this.authService.login(this.loginObj).subscribe({
      next: () => {
        this.countSignIn();
        this.router.navigate(['/employees']);
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage = this.loginErrorMessage(err);
        this.isSubmitting = false;
        this.cdr.detectChanges();
      }
    });
  }

  private loginErrorMessage(err: HttpErrorResponse): string {
    if (err.status === 401) return this.translate.instant('LOGIN.INVALID');
    if (err.status === 403) return this.translate.instant('LOGIN.FROZEN');
    return apiErrorMessage(err, this.translate);
  }

  /** Per-browser counter shown on the dashboard. It is a convenience, not analytics. */
  private countSignIn() {
    try {
      const current = parseInt(localStorage.getItem('site_visits') ?? '0', 10) || 0;
      localStorage.setItem('site_visits', String(current + 1));
    } catch { /* storage unavailable */ }
  }
}

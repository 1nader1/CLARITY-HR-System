import { Component, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { AuthService } from '../services/auth';
import { apiErrorMessage } from '../services/api-error';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [TranslateModule, FormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.css'
})
export class Register {

  registerObj = {
    name: '',
    email: '',
    password: ''
  };

  errorMessage = '';
  isSubmitting = false;

  constructor(
    private router: Router,
    private authService: AuthService,
    private translate: TranslateService,
    private cdr: ChangeDetectorRef
  ) {}

  onRegister() {
    this.errorMessage = '';

    if (!this.registerObj.name.trim() || !this.registerObj.email || !this.registerObj.password) {
      this.errorMessage = this.translate.instant('REGISTER.FILL_ALL');
      return;
    }

    if (this.registerObj.password.length < 8) {
      this.errorMessage = this.translate.instant('REGISTER.PASSWORD_SHORT');
      return;
    }

    this.isSubmitting = true;

    this.authService.register(this.registerObj).subscribe({
      next: () => {
        this.router.navigate(['/login'], { queryParams: { registered: 1 } });
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage = err.status === 403
          ? this.translate.instant('REGISTER.DISABLED')
          : apiErrorMessage(err, this.translate);
        this.isSubmitting = false;
        this.cdr.detectChanges();
      }
    });
  }
}

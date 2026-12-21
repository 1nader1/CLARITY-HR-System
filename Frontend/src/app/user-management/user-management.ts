import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UserService } from '../services/user';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { NotificationService } from '../services/notification';
import { AuthService } from '../services/auth';
import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage } from '../services/api-error';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule],
  templateUrl: './user-management.html',
  styleUrls: ['./user-management.css']
})
export class UserManagementComponent implements OnInit {
  users: any[] = [];
  isLoading = true;
  errorMessage = '';
  selectedUserIds: number[] = [];
  
  currentUserRole = '';
  currentUserEmail = '';
  availableRoles: string[] = [];

  constructor(
    private userService: UserService,
    private cdr: ChangeDetectorRef,
    private notify: NotificationService,
    private translate: TranslateService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    const claims = this.authService.claims;
    this.currentUserRole = claims?.role ?? 'User';
    this.currentUserEmail = (claims?.email ?? '').toLowerCase();
    this.availableRoles = ['User', 'Manager'];
    this.loadUsers();
  }

  loadUsers(): void {
    this.userService.getAllUsers().subscribe({
      next: (data) => {
        this.users = data;
        this.isLoading = false;
        this.selectedUserIds = []; 
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage = apiErrorMessage(err, this.translate, 'USER_MANAGEMENT.FETCH_ERROR');
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  /** Mirrors the API rules: the Owner and your own account are untouchable, and only the Owner can manage Managers. */
  canModifyUser(user: any): boolean {
    if (user.role === 'Owner') return false;
    if ((user.email ?? '').toLowerCase() === this.currentUserEmail) return false;
    if (user.role === 'Manager' && this.currentUserRole !== 'Owner') return false;
    return true;
  }

  canChangeRole(user: any): boolean {
    return this.canModifyUser(user);
  }

  private fail(err: HttpErrorResponse): void {
    this.notify.showError(apiErrorMessage(err, this.translate), this.translate.instant('USER_MANAGEMENT.ERROR'));
  }

  private done(key: string): void {
    this.notify.showSuccess(this.translate.instant(key), this.translate.instant('USER_MANAGEMENT.SUCCESS'));
  }

  onRoleChange(userId: number, event: any): void {
    this.userService.changeRole(userId, event.target.value).subscribe({
      next: () => { this.done('USER_MANAGEMENT.MSG_ROLE_UPDATED'); this.loadUsers(); },
      error: (err: HttpErrorResponse) => { this.fail(err); this.loadUsers(); }
    });
  }

  toggleUserStatus(userId: number): void {
    const wasActive = this.users.find(u => u.id === userId)?.isActive;
    this.userService.toggleStatus(userId).subscribe({
      next: () => { this.done(wasActive ? 'USER_MANAGEMENT.MSG_FROZEN' : 'USER_MANAGEMENT.MSG_ACTIVATED'); this.loadUsers(); },
      error: (err: HttpErrorResponse) => { this.fail(err); this.loadUsers(); }
    });
  }

  deleteUser(userId: number): void {
    if (confirm(this.translate.instant('USER_MANAGEMENT.DELETE_CONFIRM'))) {
      this.userService.deleteUser(userId).subscribe({
        next: () => { this.done('USER_MANAGEMENT.MSG_DELETED'); this.loadUsers(); },
        error: (err: HttpErrorResponse) => this.fail(err)
      });
    }
  }

  toggleSelectAll(event: any): void {
    if (event.target.checked) {
      this.selectedUserIds = this.users.filter(u => this.canModifyUser(u)).map(u => u.id);
    } else {
      this.selectedUserIds = [];
    }
  }

  toggleSelectUser(userId: number, event: any): void {
    if (event.target.checked) {
      this.selectedUserIds.push(userId);
    } else {
      this.selectedUserIds = this.selectedUserIds.filter(id => id !== userId);
    }
  }

  isUserSelected(userId: number): boolean {
    return this.selectedUserIds.includes(userId);
  }

  isAllSelected(): boolean {
    const selectableUsers = this.users.filter(u => this.canModifyUser(u));
    return selectableUsers.length > 0 && this.selectedUserIds.length === selectableUsers.length;
  }

  executeBulkAction(action: string): void {
    let confirmMsg = this.translate.instant('USER_MANAGEMENT.BULK_CONFIRM');
    if (action === 'delete') {
        confirmMsg = this.translate.instant('USER_MANAGEMENT.BULK_DELETE_CONFIRM');
    }

    if (confirm(confirmMsg)) {
      this.userService.bulkAction(this.selectedUserIds, action).subscribe({
        next: () => { this.done('USER_MANAGEMENT.MSG_BULK_DONE'); this.loadUsers(); },
        error: (err: HttpErrorResponse) => { this.fail(err); this.loadUsers(); }
      });
    }
  }
}

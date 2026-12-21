import { Injectable } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { TranslateService } from '@ngx-translate/core';
import { BehaviorSubject } from 'rxjs';

export interface AppNotification {
  id: number;
  title: string;
  message: string;
  isRead: boolean;
  time: Date;
  type: 'success' | 'error' | 'warning' | 'info';
}

/** Single entry point for user feedback: a toast plus an entry in the bell dropdown. Nothing leaves the browser. */
@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private nextId = 1;
  private notifications: AppNotification[] = [];
  private notificationsSubject = new BehaviorSubject<AppNotification[]>([]);
  public notifications$ = this.notificationsSubject.asObservable();

  constructor(
    private toastr: ToastrService,
    private translate: TranslateService
  ) {}

  private getPosition(): string {
    return this.translate.currentLang === 'ar' ? 'toast-top-right' : 'toast-top-left';
  }

  private t(key: string): string {
    return this.translate.instant(key);
  }

  private addNotificationToList(title: string, message: string, type: AppNotification['type']) {
    this.notifications = [
      { id: this.nextId++, title, message, isRead: false, time: new Date(), type },
      ...this.notifications
    ].slice(0, 50);
    this.notificationsSubject.next(this.notifications);
  }

  showSuccess(message: string, title: string = this.t('NOTIFICATIONS.SUCCESS_TITLE')) {
    this.toastr.success(message, title, { positionClass: this.getPosition() });
    this.addNotificationToList(title, message, 'success');
  }

  showError(message: string, title: string = this.t('NOTIFICATIONS.ERROR_TITLE')) {
    this.toastr.error(message, title, { positionClass: this.getPosition() });
    this.addNotificationToList(title, message, 'error');
  }

  showFinancialAlert(message: string) {
    const title = this.t('NOTIFICATIONS.FINANCIAL_TITLE');
    this.toastr.warning(message, title, { positionClass: this.getPosition(), timeOut: 5000 });
    this.addNotificationToList(title, message, 'warning');
  }

  showMilestone(message: string) {
    const title = this.t('NOTIFICATIONS.MILESTONE_TITLE');
    this.toastr.info(message, title, { positionClass: this.getPosition() });
    this.addNotificationToList(title, message, 'info');
  }

  showSystemNotice(message: string) {
    const title = this.t('NOTIFICATIONS.SYSTEM_TITLE');
    this.toastr.show(message, title, { positionClass: this.getPosition() });
    this.addNotificationToList(title, message, 'info');
  }

  markAllAsRead() {
    this.notifications = this.notifications.map(n => ({ ...n, isRead: true }));
    this.notificationsSubject.next(this.notifications);
  }

  getUnreadCount(): number {
    return this.notifications.filter(n => !n.isRead).length;
  }
}

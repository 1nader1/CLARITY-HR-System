import { Component, OnInit, HostListener, ChangeDetectorRef } from '@angular/core';
import { RouterOutlet, RouterModule, Router, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common'; 
import { TranslateService, TranslateModule } from '@ngx-translate/core'; 
import { AuthService } from './services/auth';
import { NotificationService, AppNotification } from './services/notification';
import { filter } from 'rxjs/operators';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterModule, CommonModule, TranslateModule],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App implements OnInit {
  currentLang = 'ar';
  userLoggedIn = false;
  isNotificationOpen = false;
  isProfileMenuOpen = false;
  unreadCount = 0;
  notifications: AppNotification[] = []; 
  isLoginPage = false;


userName = '';
  userEmail = '';
  userRole = '';
  userAvatar = '';

  constructor(
    private router: Router, 
    private translate: TranslateService,
    private authService: AuthService,
    private notifyService: NotificationService,
    private cdr: ChangeDetectorRef 
  ) {
    this.translate.setDefaultLang('ar');
    this.translate.use('ar');
    document.documentElement.dir = 'rtl';
    document.documentElement.lang = 'ar';
    this.checkRoute(this.router.url);
  }

  get isManager(): boolean {
    return this.authService.isManagerOrOwner();
  }


  get userInitial(): string {
    return this.userName ? this.userName.charAt(0).toUpperCase() : 'U';
  }

  ngOnInit() {
    this.authService.isLoggedIn$.subscribe(status => {
      this.userLoggedIn = status;
      if (status) {
        this.loadUserData(); 
      }
    });

    this.notifyService.notifications$.subscribe(notifs => {
      this.notifications = notifs;
      this.unreadCount = this.notifyService.getUnreadCount();
      this.cdr.detectChanges(); 
    });

    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: any) => {
      this.checkRoute(event.urlAfterRedirects || event.url);
    });


    this.loadUserData();
  }


  private loadUserData() {
    const claims = this.authService.claims;
    this.userName = claims?.name || 'User';
    this.userRole = claims?.role || 'User';
    this.userEmail = claims?.email || '';
  }

  private checkRoute(url: string) {
    this.isLoginPage = url.includes('login') || url.includes('register') || url.includes('signup') || url === '/' || url === '';
  }

  showNavBar(): boolean {
    return !this.isLoginPage;
  }

  isLoggedIn(): boolean {
    return this.userLoggedIn;
  }

  logout() {
    this.isProfileMenuOpen = false;
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  switchLanguage() {
    this.currentLang = this.currentLang === 'ar' ? 'en' : 'ar';
    this.translate.use(this.currentLang);
    document.documentElement.dir = this.currentLang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = this.currentLang;
  }

  toggleNotifications(event: Event) {
    event.stopPropagation();
    this.isNotificationOpen = !this.isNotificationOpen;
    if (this.isNotificationOpen) this.isProfileMenuOpen = false;
  }

  toggleProfileMenu(event: Event) {
    event.stopPropagation();
    this.isProfileMenuOpen = !this.isProfileMenuOpen;
    if (this.isProfileMenuOpen) this.isNotificationOpen = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event) {
    this.isNotificationOpen = false;
    this.isProfileMenuOpen = false;
  }

  markAllAsRead(event: Event) {
    event.stopPropagation();
    this.notifyService.markAllAsRead();
  }
}
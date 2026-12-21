import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { decodeToken, isTokenExpired, TokenClaims } from './jwt';

const TOKEN_KEY = 'token';

export interface LoginResponse {
  message: string;
  token: string;
  expiresAt: string;
  userId: number;
  userName: string;
  role: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = `${environment.apiUrl}/Auth`;

  private isLoggedInSubject = new BehaviorSubject<boolean>(this.hasValidToken());
  isLoggedIn$ = this.isLoggedInSubject.asObservable();

  constructor(private http: HttpClient) {
    // A token left over from an old session must not count as "logged in".
    if (!this.isLoggedInSubject.value) {
      this.clearToken();
    }
  }

  getToken(): string | null {
    return this.safeGet(TOKEN_KEY);
  }

  /** Claims decoded from the stored token (role, name, email), or null when signed out or expired. */
  get claims(): TokenClaims | null {
    const claims = decodeToken(this.getToken());
    return claims && !isTokenExpired(claims) ? claims : null;
  }

  hasValidToken(): boolean {
    return this.claims !== null;
  }

  /** The role comes from the signed token, so it cannot be changed by editing localStorage. */
  getRole(): string {
    return this.claims?.role ?? 'User';
  }

  isManagerOrOwner(): boolean {
    const role = this.getRole();
    return role === 'Manager' || role === 'Owner';
  }

  register(userData: { name: string; email: string; password: string }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/register`, userData);
  }

  login(credentials: { email: string; password: string }): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, credentials).pipe(
      tap(res => {
        if (res?.token) {
          this.safeSet(TOKEN_KEY, res.token);
          this.isLoggedInSubject.next(true);
        }
      })
    );
  }

  logout(): void {
    this.clearToken();
    this.isLoggedInSubject.next(false);
  }

  private clearToken(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem('role'); // written by older versions
    } catch { /* storage unavailable */ }
  }

  private safeGet(key: string): string | null {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  private safeSet(key: string, value: string): void {
    try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
  }
}

import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { authGuard, roleGuard } from './auth-guard';
import { fakeToken } from './test-helpers';

describe('route guards', () => {
  const run = (guard: any) =>
    TestBed.runInInjectionContext(() => guard({} as any, {} as any)) as boolean | UrlTree;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
  });

  afterEach(() => localStorage.clear());

  it('redirects to /login without a token', () => {
    const result = run(authGuard);
    expect(result instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('redirects when the token has expired', () => {
    localStorage.setItem('token', fakeToken({ nameid: '1', role: 'Owner', exp: 1 }));
    expect(run(authGuard) instanceof UrlTree).toBe(true);
  });

  it('lets a signed-in user through', () => {
    localStorage.setItem('token', fakeToken({ nameid: '1', role: 'User', exp: 4102444800 }));
    expect(run(authGuard)).toBe(true);
  });

  it('roleGuard blocks a plain User but admits a Manager', () => {
    localStorage.setItem('token', fakeToken({ nameid: '1', role: 'User', exp: 4102444800 }));
    const blocked = run(roleGuard('Manager', 'Owner'));
    expect(TestBed.inject(Router).serializeUrl(blocked as UrlTree)).toBe('/employees');

    localStorage.setItem('token', fakeToken({ nameid: '1', role: 'Manager', exp: 4102444800 }));
    expect(run(roleGuard('Manager', 'Owner'))).toBe(true);
  });

  it('ignores a forged "role" value in localStorage', () => {
    localStorage.setItem('token', fakeToken({ nameid: '1', role: 'User', exp: 4102444800 }));
    localStorage.setItem('role', 'Owner');
    expect(run(roleGuard('Owner')) instanceof UrlTree).toBe(true);
  });
});

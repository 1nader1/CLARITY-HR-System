import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { authInterceptor } from './auth-interceptor';
import { fakeToken } from './test-helpers';
import { environment } from '../../environments/environment';

const API = environment.apiUrl;

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('token', fakeToken({ nameid: '1', role: 'Manager', exp: 4102444800 }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => { controller.verify(); localStorage.clear(); });

  it('adds the bearer token to API calls', () => {
    http.get(`${API}/Employees`).subscribe();
    const req = controller.expectOne(`${API}/Employees`);
    expect(req.request.headers.get('Authorization')).toMatch(/^Bearer /);
    req.flush([]);
  });

  it('never sends the token to other hosts', () => {
    http.get('https://third-party.example/endpoint').subscribe();
    const req = controller.expectOne('https://third-party.example/endpoint');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('does not attach the token to login/register calls', () => {
    http.post(`${API}/Auth/login`, {}).subscribe();
    const req = controller.expectOne(`${API}/Auth/login`);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('signs the user out and redirects to /login on 401', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    http.get(`${API}/Employees`).subscribe({ error: () => undefined });
    controller.expectOne(`${API}/Employees`).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(localStorage.getItem('token')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { expired: 1 } });
  });
});

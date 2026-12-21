import { decodeToken, isTokenExpired } from './jwt';
import { fakeToken } from './test-helpers';

describe('jwt helpers', () => {
  it('decodes the claims the API puts in the token', () => {
    const token = fakeToken({ nameid: '7', unique_name: 'Sara Ahmad', email: 'sara@example.com', role: 'Manager', exp: 4102444800 });
    expect(decodeToken(token)).toEqual({ id: '7', name: 'Sara Ahmad', email: 'sara@example.com', role: 'Manager', exp: 4102444800 });
  });

  it('handles non-ASCII (Arabic) names', () => {
    const token = fakeToken({ nameid: '1', unique_name: 'نادر', role: 'User', exp: 4102444800 });
    expect(decodeToken(token)?.name).toBe('نادر');
  });

  it('returns null for missing or malformed tokens', () => {
    expect(decodeToken(null)).toBeNull();
    expect(decodeToken('garbage')).toBeNull();
    expect(decodeToken('a.b.c')).toBeNull();
  });

  it('defaults to the least-privileged role', () => {
    expect(decodeToken(fakeToken({ nameid: '1' }))?.role).toBe('User');
  });

  it('detects expiry', () => {
    const now = Date.UTC(2026, 0, 1);
    expect(isTokenExpired({ id: '1', name: '', email: '', role: 'User', exp: now / 1000 - 10 }, now)).toBe(true);
    expect(isTokenExpired({ id: '1', name: '', email: '', role: 'User', exp: now / 1000 + 3600 }, now)).toBe(false);
    expect(isTokenExpired(null)).toBe(true);
  });
});

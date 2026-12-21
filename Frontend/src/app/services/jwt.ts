/** Claims the UI needs, decoded from the JWT payload. The server remains the source of truth: this is for display and routing only. */
export interface TokenClaims {
  id: string;
  name: string;
  email: string;
  role: string;
  /** Expiry as a Unix timestamp in seconds (0 when absent). */
  exp: number;
}

const CLAIM = {
  id: ['nameid', 'sub', 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'],
  name: ['unique_name', 'name', 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'],
  email: ['email', 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'],
  role: ['role', 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role']
};

function pick(payload: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === 'string' && value) return value;
    if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  }
  return '';
}

export function decodeToken(token: string | null): TokenClaims | null {
  if (!token) return null;

  try {
    const part = token.split('.')[1];
    if (!part) return null;

    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;

    return {
      id: pick(payload, CLAIM.id),
      name: pick(payload, CLAIM.name),
      email: pick(payload, CLAIM.email),
      role: pick(payload, CLAIM.role) || 'User',
      exp: typeof payload['exp'] === 'number' ? (payload['exp'] as number) : 0
    };
  } catch {
    return null;
  }
}

export function isTokenExpired(claims: TokenClaims | null, nowMs: number = Date.now()): boolean {
  if (!claims) return true;
  return claims.exp > 0 && claims.exp * 1000 <= nowMs;
}

/** Builds an unsigned JWT-shaped string for tests (the UI only decodes the payload; the API verifies signatures). */
export function fakeToken(claims: Record<string, unknown>): string {
  const encode = (obj: unknown) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(obj))))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.signature`;
}

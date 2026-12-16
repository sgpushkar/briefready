export interface AuthUser {
  email: string;
  name: string;
  role: string;
  demo: boolean;
}

export const SESSION_COOKIE = 'br_session';
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

interface SessionPayload {
  user: AuthUser;
  exp: number;
}

function getSecret(): string {
  return process.env.AUTH_SECRET || 'briefready-hackathon-demo-secret-v1';
}

function toBase64UrlBytes(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function toBase64UrlString(str: string): string {
  return toBase64UrlBytes(new TextEncoder().encode(str));
}

function fromBase64UrlString(b64u: string): string {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function hmacSign(data: string): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(getSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBuf = await globalThis.crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return toBase64UrlBytes(new Uint8Array(sigBuf));
}

function constantTimeEq(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createSessionToken(user: AuthUser): Promise<string> {
  const payload: SessionPayload = {
    user,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
  };
  const encoded = toBase64UrlString(JSON.stringify(payload));
  const sig = await hmacSign(encoded);
  return `${encoded}.${sig}`;
}

export async function verifySessionToken(token: string | undefined): Promise<AuthUser | null> {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  try {
    const expected = await hmacSign(encoded);
    if (!constantTimeEq(sig, expected)) return null;
    const parsed = JSON.parse(fromBase64UrlString(encoded)) as SessionPayload;
    if (!parsed?.user?.email || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed.user;
  } catch {
    return null;
  }
}

export function sessionCookieHeader(token: string) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SEC,
  };
}

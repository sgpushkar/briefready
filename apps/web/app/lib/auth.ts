import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

export const SESSION_COOKIE = 'br_session';
const SECRET = process.env.AUTH_SECRET || 'briefready-hackathon-demo-secret-v1';
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

export interface AuthUser {
  email: string;
  name: string;
  role: string;
  demo: boolean;
}

export const DEMO_ACCOUNTS: Array<AuthUser & { key: 'judge' | 'agency'; password: string }> = [
  {
    key: 'judge',
    email: 'judge@briefready.demo',
    password: 'BriefReady#2026',
    name: 'Judge Demo',
    role: 'Hackathon Judge',
    demo: true,
  },
  {
    key: 'agency',
    email: 'alex@studio.demo',
    password: 'StudioDemo#2026',
    name: 'Alex Rivera',
    role: 'Agency Lead',
    demo: true,
  },
];

interface SessionPayload {
  user: AuthUser;
  exp: number;
}

function sign(data: string): string {
  return createHmac('sha256', SECRET).update(data).digest('base64url');
}

export function createSessionToken(user: AuthUser): string {
  const payload: SessionPayload = {
    user,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${encoded}.${sign(encoded)}`;
}

export function verifySessionToken(token: string | undefined): AuthUser | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = sign(encoded);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed?.user?.email || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed.user;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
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

import { cookies } from 'next/headers';
import {
  SESSION_COOKIE,
  createSessionToken,
  sessionCookieHeader,
  verifySessionToken,
  type AuthUser,
} from './sessionToken';

export { SESSION_COOKIE, createSessionToken, sessionCookieHeader, verifySessionToken, type AuthUser };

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

export async function getCurrentUser(): Promise<AuthUser | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

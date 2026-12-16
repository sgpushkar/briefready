import { z } from 'zod';
import {
  DEMO_ACCOUNTS,
  createSessionToken,
  sessionCookieHeader,
  type AuthUser,
} from '../../../lib/auth';

export const dynamic = 'force-dynamic';

const LoginBody = z.union([
  z.object({ demo: z.enum(['judge', 'agency']) }),
  z.object({
    email: z.string().email().max(120),
    password: z.string().min(6).max(128),
  }),
]);

export async function POST(req: Request) {
  const parsed = LoginBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: 'Enter a valid email and password (min 6 chars).' }, { status: 400 });
  }

  let user: AuthUser | null = null;
  if ('demo' in parsed.data) {
    const demoKey = parsed.data.demo;
    const match = DEMO_ACCOUNTS.find((a) => a.key === demoKey);
    if (match) {
      user = { email: match.email, name: match.name, role: match.role, demo: true };
    }
  } else {
    const email = parsed.data.email.trim().toLowerCase();
    const demoMatch = DEMO_ACCOUNTS.find((a) => a.email === email);
    if (demoMatch) {
      if (parsed.data.password !== demoMatch.password) {
        return Response.json({ error: 'Invalid password for demo account.' }, { status: 401 });
      }
      user = {
        email: demoMatch.email,
        name: demoMatch.name,
        role: demoMatch.role,
        demo: true,
      };
    } else {
      const displayName = email.split('@')[0].replace(/[._-]+/g, ' ');
      user = {
        email,
        name: displayName.replace(/\b\w/g, (c) => c.toUpperCase()),
        role: 'Workspace Member',
        demo: false,
      };
    }
  }

  if (!user) {
    return Response.json({ error: 'Account not found.' }, { status: 401 });
  }

  const token = await createSessionToken(user);
  const res = Response.json({ user });
  const cookie = sessionCookieHeader(token);
  const flags = [
    `${cookie.name}=${cookie.value}`,
    `Path=${cookie.path}`,
    `Max-Age=${cookie.maxAge}`,
    'HttpOnly',
    'SameSite=Lax',
    cookie.secure ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ');
  res.headers.set('Set-Cookie', flags);
  return res;
}

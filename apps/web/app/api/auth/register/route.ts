import { z } from 'zod';
import {
  DEMO_ACCOUNTS,
  createSessionToken,
  sessionCookieHeader,
  type AuthUser,
} from '../../../lib/auth';

export const dynamic = 'force-dynamic';

const RegisterBody = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().email().max(120),
  password: z.string().min(6).max(128),
});

export async function POST(req: Request) {
  const parsed = RegisterBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: 'Enter your name, a valid email, and a password of at least 6 characters.' },
      { status: 400 },
    );
  }

  const email = parsed.data.email.toLowerCase();
  if (DEMO_ACCOUNTS.some((a) => a.email === email)) {
    return Response.json(
      { error: 'That address is a built-in demo account. Sign in directly or use another email.' },
      { status: 409 },
    );
  }

  const user: AuthUser = {
    email,
    name: parsed.data.name,
    role: 'Builder',
    demo: false,
  };

  const token = await createSessionToken(user);
  const res = Response.json({ user }, { status: 201 });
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

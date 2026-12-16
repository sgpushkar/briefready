'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

function LoginInner() {
  const params = useSearchParams();
  const nextRaw = params.get('next') ?? '/';
  const nextPath = nextRaw.startsWith('/') && !nextRaw.startsWith('//') ? nextRaw : '/';

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('judge@briefready.demo');
  const [password, setPassword] = useState('BriefReady#2026');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleDemoLogin(demo: 'judge' | 'agency') {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      window.location.assign(nextPath);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const url = tab === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = tab === 'login' ? { email, password } : { name, email, password };
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');
      window.location.assign(nextPath);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f3ee]">
      <header className="border-b border-[#e0dbd0] bg-[#f5f3ee]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 items-center justify-center rounded-md bg-[#243b4a] text-white"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M4 7h16M4 12h10M4 17h7" strokeLinecap="round" />
                <circle cx="18.5" cy="16.5" r="2.5" fill="#d99a65" stroke="none" />
              </svg>
            </span>
            <span className="font-editorial text-lg font-bold tracking-tight text-[#202b33]">
              BriefReady
            </span>
          </div>
          <span className="text-xs font-medium text-[#4e5b66]">
            Quote-Verified Scope Studio
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-md px-5 py-10">
        <div className="overflow-hidden rounded-2xl border border-[#dcd6ca] bg-white shadow-[0_10px_32px_rgba(36,59,74,0.06)]">
          <div className="bg-[#243b4a] px-6 py-5 text-white">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#cbd7df]">
              Client Intake Verifier
            </span>
            <h1 className="mt-1.5 font-editorial text-2xl font-normal text-white">
              Sign in to BriefReady
            </h1>
            <p className="mt-1 text-xs text-[#cbd7df]">
              Unpack vague client requests, map scope silence, and generate quote-verified briefs.
            </p>
          </div>

          <div className="p-6">
            <div className="mb-5 rounded-xl border border-[#d99a65]/50 bg-[#fcf4ea] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#734218]">
                  Hackathon Demo Access
                </span>
                <span className="font-mono text-[10px] font-semibold uppercase text-[#734218]">
                  Pre-seeded Briefs
                </span>
              </div>
              <p className="mt-1 text-xs text-[#5e340e]">
                Judge login: <span className="font-mono">judge@briefready.demo</span> /{' '}
                <span className="font-mono">BriefReady#2026</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDemoLogin('judge')}
                  className="rounded-lg bg-[#2f736b] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#265f58] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                >
                  Sign in as Demo Judge
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDemoLogin('agency')}
                  className="rounded-lg border border-[#d8d2c6] bg-white px-3 py-1.5 text-xs font-medium text-[#202b33] transition hover:border-[#243b4a] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                >
                  Demo Agency Lead
                </button>
              </div>
            </div>

            <div className="mb-4 flex gap-4 border-b border-[#e8e3d9] text-xs">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError('');
                }}
                className={`-mb-px border-b-2 pb-2 font-medium transition ${
                  tab === 'login'
                    ? 'border-[#243b4a] font-semibold text-[#243b4a]'
                    : 'border-transparent text-[#4e5b66] hover:text-[#202b33]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setError('');
                  if (email.endsWith('.demo')) {
                    setEmail('');
                    setPassword('');
                  }
                }}
                className={`-mb-px border-b-2 pb-2 font-medium transition ${
                  tab === 'register'
                    ? 'border-[#243b4a] font-semibold text-[#243b4a]'
                    : 'border-transparent text-[#4e5b66] hover:text-[#202b33]'
                }`}
              >
                Create account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {tab === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-[#202b33]">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Priya Sharma"
                    className="mt-1 w-full rounded-lg border border-[#d8d2c6] bg-[#faf9f6] px-3 py-2 text-sm text-[#202b33] focus:border-[#243b4a] focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#202b33]">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@studio.com"
                  className="mt-1 w-full rounded-lg border border-[#d8d2c6] bg-[#faf9f6] px-3 py-2 text-sm text-[#202b33] focus:border-[#243b4a] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#202b33]">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="mt-1 w-full rounded-lg border border-[#d8d2c6] bg-[#faf9f6] px-3 py-2 text-sm text-[#202b33] focus:border-[#243b4a] focus:bg-white focus:outline-none"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-rose-800">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#243b4a] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1a2c38] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
              >
                {busy ? 'Signing in…' : tab === 'login' ? 'Sign in' : 'Create demo workspace account'}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f5f3ee] px-5 py-12 text-center text-sm text-[#4e5b66]">
          Loading sign in…
        </div>
      }
    >
      <LoginInner />
    </Suspense>
  );
}

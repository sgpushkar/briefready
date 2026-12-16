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
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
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
            14 decisions · Quote-verified
          </span>
        </div>
      </header>

      <main className="mx-auto flex min-h-[calc(100vh-61px)] max-w-6xl items-center px-5 py-10 sm:px-8">
        <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <section className="space-y-6 lg:col-span-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4e5b66]">
                Client Intake Verifier
              </p>
              <h1 className="mt-2 font-editorial text-3xl font-normal leading-[1.15] tracking-tight text-[#202b33] sm:text-4xl lg:text-[42px]">
                Hear what your client didn&rsquo;t say.
              </h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-[#4e5b66] sm:text-base">
                Turn vague requests, PDFs, and email threads into quote-verified briefs, Fork Cards, and ranked client questions before you quote.
              </p>
            </div>

            <div className="max-w-lg rounded-2xl border border-[#e0dbd0] bg-white/85 p-5 shadow-[0_8px_24px_rgba(36,59,74,0.04)]">
              <div className="flex items-center justify-between text-[11px] text-[#4e5b66]">
                <span className="font-semibold uppercase tracking-[0.12em] text-[#243b4a]">
                  Live Quote Grounding
                </span>
                <span className="font-mono">V1–V5 Verifier</span>
              </div>

              <p className="mt-3 rounded-lg border border-[#ebe6dc] bg-[#faf9f6] px-4 py-3 font-editorial text-lg leading-relaxed text-[#202b33]">
                &ldquo;Build a{' '}
                <span className="rounded-xs border-b-2 border-[#c47f45] bg-[#fcf4ea] px-1 text-[#5e340e]">
                  modern
                </span>{' '}
                <span className="rounded-xs border-b-2 border-[#2f736b] bg-[#eef7f5] px-1 text-[#16403a]">
                  website
                </span>{' '}
                <span className="rounded-xs border-b-2 border-[#c47f45] bg-[#fcf4ea] px-1 text-[#5e340e]">
                  quickly
                </span>
                &rdquo;
              </p>

              <div className="mt-3 grid grid-cols-3 gap-2 pt-1 text-xs">
                <div>
                  <span className="block text-[11px] text-[#4e5b66]">Settled</span>
                  <span className="font-semibold text-[#1e524b]">Deliverable type</span>
                </div>
                <div>
                  <span className="block text-[11px] text-[#4e5b66]">Ambiguity forks</span>
                  <span className="font-semibold text-[#734218]">2 words flagged</span>
                </div>
                <div>
                  <span className="block text-[11px] text-[#4e5b66]">Missing scope</span>
                  <span className="font-semibold text-[#243b4a]">11 decisions</span>
                </div>
              </div>
            </div>
          </section>

          <section className="lg:col-span-6">
            <div className="mx-auto w-full max-w-md rounded-2xl border border-[#dad4c8] bg-white p-6 shadow-[0_14px_40px_rgba(36,59,74,0.06)] sm:p-8">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-editorial text-2xl font-normal text-[#202b33]">
                  Sign in to BriefReady
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#4e5b66]">
                Access multi-domain packs, client clarification links, and saved briefs.
              </p>

              <div className="mt-5 flex gap-5 border-b border-[#e8e3d9] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError('');
                  }}
                  className={`-mb-px border-b-2 pb-2.5 font-medium transition ${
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
                  className={`-mb-px border-b-2 pb-2.5 font-medium transition ${
                    tab === 'register'
                      ? 'border-[#243b4a] font-semibold text-[#243b4a]'
                      : 'border-transparent text-[#4e5b66] hover:text-[#202b33]'
                  }`}
                >
                  Create account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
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
                      className="mt-1.5 w-full rounded-xl border border-[#dcd6ca] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#202b33] transition focus:border-[#243b4a] focus:bg-white focus:outline-none"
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
                    className="mt-1.5 w-full rounded-xl border border-[#dcd6ca] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#202b33] transition focus:border-[#243b4a] focus:bg-white focus:outline-none"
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
                    className="mt-1.5 w-full rounded-xl border border-[#dcd6ca] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#202b33] transition focus:border-[#243b4a] focus:bg-white focus:outline-none"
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
                  className="w-full rounded-xl bg-[#243b4a] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1a2c38] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                >
                  {busy ? 'Signing in…' : tab === 'login' ? 'Sign in' : 'Create workspace account'}
                </button>
              </form>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#ebe6dc]" />
                <span className="text-[11px] font-medium text-[#4e5b66]">
                  or instant demo
                </span>
                <div className="h-px flex-1 bg-[#ebe6dc]" />
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDemoLogin('judge')}
                  className="w-full rounded-xl bg-[#2f736b] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#265f58] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                >
                  Sign in as Demo Judge
                </button>
                <div className="flex items-center justify-between px-0.5 text-[11px] text-[#4e5b66]">
                  <span className="font-mono">judge@briefready.demo</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDemoLogin('agency')}
                    className="font-medium text-[#243b4a] underline decoration-[#d0c9bc] underline-offset-2 hover:text-[#2f736b] disabled:opacity-50"
                  >
                    Use Agency Demo
                  </button>
                </div>
              </div>
            </div>
          </section>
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

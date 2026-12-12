'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  decodeClarifyToken,
  encodeReplyPacket,
  formatReplySummary,
  getPack,
  type ClarifyPayload,
  type ClarifyResponsePacket,
} from '@briefready/core';

const READING_LABELS = ['Reading A', 'Reading B', 'Reading C'];

function ClarifyFormInner() {
  const params = useSearchParams();
  const token = params.get('p') ?? '';

  const [payload, setPayload] = useState<ClarifyPayload | null>(null);
  const [integrityOk, setIntegrityOk] = useState(true);
  const [invalidToken, setInvalidToken] = useState(false);

  const [forkSelections, setForkSelections] = useState<Record<string, string>>({});
  const [questionAnswers, setQuestionAnswers] = useState<Record<string, string>>({});
  const [generatedPacket, setGeneratedPacket] = useState<string>('');
  const [generatedSummary, setGeneratedSummary] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    if (!token) {
      setInvalidToken(true);
      return;
    }
    decodeClarifyToken(token).then((decoded) => {
      if (!active) return;
      if (!decoded) {
        setInvalidToken(true);
        return;
      }
      setInvalidToken(false);
      setPayload(decoded.payload);
      setIntegrityOk(decoded.integrityOk);
    });
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!payload) return;

    const unsigned: Omit<ClarifyResponsePacket, 'signature'> = {
      v: 1,
      pack: payload.pack,
      receipt: payload.receipt,
      submittedAt: new Date().toISOString(),
      forkChoices: payload.forks
        .map((f) => ({ term: f.term, reading: (forkSelections[f.term] ?? '').trim() }))
        .filter((x) => x.reading.length > 0),
      answers: payload.questions
        .map((q) => ({
          decision: q.decision,
          label: q.label,
          answer: (questionAnswers[q.decision] ?? '').trim(),
        }))
        .filter((x) => x.answer.length > 0),
    };

    const packetStr = await encodeReplyPacket(unsigned);
    setGeneratedPacket(packetStr);
    setGeneratedSummary(formatReplySummary(unsigned));
  }

  return (
    <div className="min-h-screen bg-[#f5f3ee]">
      <header className="border-b border-[#e0dbd0] bg-[#f5f3ee]">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
          >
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
          </Link>
          <span className="text-xs font-medium text-[#4e5b66]">Client Clarification</span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-8">
        {invalidToken ? (
          <section className="rounded-xl border border-[#e0dbd0] bg-white p-6">
            <h1 className="font-editorial text-2xl font-normal text-[#202b33]">
              Invalid or incomplete clarification link
            </h1>
            <p className="mt-2 text-sm text-[#4e5b66]">
              Generate a fresh client clarification link from BriefReady&rsquo;s Questions tab to preview or answer open decisions here.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex items-center rounded-lg bg-[#2f736b] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#265f58]"
            >
              Back to BriefReady
            </Link>
          </section>
        ) : !payload ? (
          <section className="rounded-xl border border-[#e0dbd0] bg-white p-6 text-sm text-[#4e5b66]">
            Loading clarification packet…
          </section>
        ) : (
          <div className="space-y-6">
            <section className="overflow-hidden rounded-xl border border-[#dcd6ca] bg-white">
              <div className="bg-[#243b4a] px-6 py-5 text-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#cbd7df]">
                    {getPack(payload.pack).label} · Clarification Request
                  </span>
                  <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px] text-[#e7eef2]">
                    Receipt {payload.receipt.slice(0, 12)}…
                  </span>
                </div>
                <h1 className="mt-2 font-editorial text-2xl font-normal text-white">
                  Confirm a few quick details before kickoff
                </h1>
                <p className="mt-1 text-xs text-[#cbd7df]">
                  Pick the meaning you intended for any ambiguous phrases and answer the top open questions below.
                </p>
              </div>

              <div className="space-y-4 px-6 py-4">
                {!integrityOk && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
                  >
                    Checksum mismatch: this link payload appears modified since creation.
                  </div>
                )}

                {payload.preview && (
                  <div className="rounded-lg border border-[#ebe6dc] bg-[#faf9f6] p-3.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#4e5b66]">
                      Original message excerpt
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#202b33]">{payload.preview}</p>
                  </div>
                )}
              </div>
            </section>

            <form onSubmit={handleSubmit} className="space-y-6">
              {payload.forks.length > 0 && (
                <section className="rounded-xl border border-[#e0dbd0] bg-white p-6">
                  <h2 className="text-sm font-semibold text-[#202b33]">
                    1. Clarify ambiguous phrases ({payload.forks.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-[#4e5b66]">
                    Words like &ldquo;modern&rdquo; or &ldquo;quickly&rdquo; change timeline and cost depending on what you mean.
                  </p>

                  <div className="mt-4 space-y-4">
                    {payload.forks.map((f) => {
                      const selected = forkSelections[f.term] ?? '';
                      return (
                        <fieldset
                          key={f.term}
                          className="rounded-lg border border-[#e8e3d9] border-l-[3px] border-l-[#d99a65] bg-[#faf9f6] p-4"
                        >
                          <legend className="px-1 font-editorial text-base font-semibold text-[#243b4a]">
                            When you wrote &ldquo;{f.term}&rdquo;
                          </legend>
                          <p className="mb-3 text-xs text-[#4e5b66]">{f.question}</p>

                          <div className="space-y-2">
                            {f.readings.map((reading, idx) => {
                              const checked = selected === reading;
                              return (
                                <label
                                  key={reading}
                                  className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-xs transition ${
                                    checked
                                      ? 'border-[#2f736b] bg-[#eef7f5] text-[#16403a]'
                                      : 'border-[#e0dbd0] bg-white text-[#202b33] hover:border-[#c8c1b4]'
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name={`fork-${f.term}`}
                                    checked={checked}
                                    onChange={() =>
                                      setForkSelections((prev) => ({ ...prev, [f.term]: reading }))
                                    }
                                    className="mt-0.5 accent-[#2f736b]"
                                  />
                                  <span>
                                    <strong className="font-semibold">
                                      {READING_LABELS[idx] ?? `Option ${idx + 1}`}:
                                    </strong>{' '}
                                    {reading}
                                    {f.changes[idx] && (
                                      <span className="ml-1.5 text-[11px] text-[#4e5b66]">
                                        · Changes: {f.changes[idx]}
                                      </span>
                                    )}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </fieldset>
                      );
                    })}
                  </div>
                </section>
              )}

              {payload.questions.length > 0 && (
                <section className="rounded-xl border border-[#e0dbd0] bg-white p-6">
                  <h2 className="text-sm font-semibold text-[#202b33]">
                    {payload.forks.length > 0 ? '2. Answer open scope questions' : '1. Answer open scope questions'} ({payload.questions.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-[#4e5b66]">
                    Leave any item blank if it is not decided yet.
                  </p>

                  <div className="mt-4 space-y-4">
                    {payload.questions.map((q) => (
                      <div key={q.decision}>
                        <label
                          htmlFor={`q-${q.decision}`}
                          className="block text-xs font-semibold text-[#202b33]"
                        >
                          {q.label}: <span className="font-normal text-[#3c4852]">{q.question}</span>
                        </label>
                        <input
                          id={`q-${q.decision}`}
                          type="text"
                          value={questionAnswers[q.decision] ?? ''}
                          onChange={(e) =>
                            setQuestionAnswers((prev) => ({
                              ...prev,
                              [q.decision]: e.target.value,
                            }))
                          }
                          placeholder="Type your answer..."
                          className="mt-1.5 w-full rounded-lg border border-[#d8d2c6] bg-[#faf9f6] px-3 py-2 text-sm text-[#202b33] focus:border-[#2f736b] focus:bg-white focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <Link
                  href="/"
                  className="text-xs font-medium text-[#4e5b66] underline decoration-[#d0c9bc] underline-offset-2 hover:text-[#202b33]"
                >
                  Back to workspace
                </Link>
                <button
                  type="submit"
                  className="rounded-lg bg-[#2f736b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#265f58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                >
                  Generate verified response
                </button>
              </div>
            </form>

            {generatedPacket && (
              <section className="rounded-xl border border-[#3e8c83]/45 bg-[#eef7f5] p-6">
                <h2 className="text-sm font-semibold text-[#16403a]">
                  Verified reply ready
                </h2>
                <p className="mt-1 text-xs text-[#1e524b]">
                  Copy the verified reply packet to send back, or apply it directly into BriefReady if you are testing on this browser.
                </p>

                {generatedSummary && (
                  <pre className="mt-3 whitespace-pre-wrap rounded-lg border border-[#cde3de] bg-white p-3 text-xs text-[#202b33]">
                    {generatedSummary}
                  </pre>
                )}

                <textarea
                  readOnly
                  aria-label="Verified reply packet"
                  rows={3}
                  value={generatedPacket}
                  className="mt-3 w-full rounded-lg border border-[#cde3de] bg-white p-2.5 font-mono text-[11px] text-[#3c4852]"
                />

                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `${generatedSummary ? `${generatedSummary}\n\n` : ''}${generatedPacket}`,
                      );
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="rounded-lg bg-[#243b4a] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1a2c38]"
                  >
                    {copied ? 'Copied packet' : 'Copy verified packet'}
                  </button>
                  <Link
                    href={`/?replyPacket=${encodeURIComponent(generatedPacket)}`}
                    className="rounded-lg bg-[#2f736b] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#265f58]"
                  >
                    Open &amp; merge in BriefReady
                  </Link>
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function ClarifyPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f5f3ee] px-5 py-12 text-center text-sm text-[#4e5b66]">
          Loading clarification request…
        </div>
      }
    >
      <ClarifyFormInner />
    </Suspense>
  );
}

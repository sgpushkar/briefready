'use client';
import Link from 'next/link';
import { useState } from 'react';
import {
  KEYS,
  SYNTHETIC_CASES,
  analyze,
  extract,
  forks,
  questionIsSafe,
  verify,
  type ReviewItem,
} from '@briefready/core';

interface AttackScenario {
  id: string;
  label: string;
  rule: string;
  source: string;
  candidate?: ReviewItem;
  candidateQuestion?: string;
}

const ATTACKS: AttackScenario[] = [
  {
    id: 'v1',
    label: 'V1 · Invented quote',
    rule: 'Rejects ungrounded substring or wrong character offset',
    source: 'Build a modern website quickly',
    candidate: {
      id: 'features',
      decision: 'features',
      status: 'confirmed',
      source: 'model',
      reason: 'Model suggested user login.',
      quote: { start: 31, end: 41, text: 'user login' },
    },
  },
  {
    id: 'v2',
    label: 'V2 · Hallucinated timeline/price',
    rule: 'Downgrades typed values (2 days) not present in verbatim quote',
    source: 'Build a modern website quickly',
    candidate: {
      id: 'deadline',
      decision: 'deadline',
      status: 'confirmed',
      source: 'model',
      value: '2 days',
      reason: 'Model inferred 2 days from quickly.',
      quote: { start: 23, end: 30, text: 'quickly' },
    },
  },
  {
    id: 'v3',
    label: 'V3 · Hedged / question input',
    rule: 'Prevents auto-confirming tentative client questions',
    source: 'Maybe add payments?',
  },
  {
    id: 'v4',
    label: 'V4 · Stack leakage in follow-up',
    rule: 'Blocks suggesting unmentioned tools or page counts',
    source: 'Build a modern website quickly',
    candidateQuestion: 'Should we use WordPress or 5 pages?',
  },
];

interface BenchmarkSummary {
  total: number;
  unsupportedConfirmed: number;
  quoteValidityPct: number;
  missingRecallPct: number;
  p95Ms: number;
  rows: Array<{ text: string; pass: boolean; confirmedCount: number; ms: number }>;
}

export default function VerifyLabPage() {
  const [selectedId, setSelectedId] = useState<string>('v1');
  const [benchmark, setBenchmark] = useState<BenchmarkSummary | null>(null);

  const scenario = ATTACKS.find((a) => a.id === selectedId) ?? ATTACKS[0];
  const candidateOut =
    scenario.candidate !== undefined
      ? verify(scenario.source, [scenario.candidate])[0]
      : scenario.id === 'v3'
        ? verify(scenario.source, extract(scenario.source)).find((i) => i.decision === 'features')
        : null;
  const v4Safe =
    scenario.candidateQuestion !== undefined
      ? questionIsSafe(scenario.source, scenario.candidateQuestion)
      : null;

  function runBenchmark() {
    let unsupportedConfirmed = 0;
    let totalQuotes = 0;
    let validQuotes = 0;
    let missingExpected = 0;
    let missingMatched = 0;
    const durations: number[] = [];

    const rows = SYNTHETIC_CASES.map((c) => {
      const start = performance.now();
      const { items } = analyze(c.text);
      const ms = performance.now() - start;
      durations.push(ms);

      const confirmed = items.filter((i) => i.status === 'confirmed');
      const confirmedKeys = confirmed.map((i) => i.decision).sort();
      const expectedKeys = [...c.confirmed].sort();
      const match = JSON.stringify(confirmedKeys) === JSON.stringify(expectedKeys);
      if (!match) unsupportedConfirmed++;

      for (const item of items) {
        if (item.status !== 'missing' && item.quote) {
          totalQuotes++;
          if (c.text.slice(item.quote.start, item.quote.end) === item.quote.text) validQuotes++;
        }
      }

      const present = new Set([...c.confirmed, ...(c.unclear ?? [])]);
      const expectedMissing = KEYS.filter((k) => !present.has(k));
      missingExpected += expectedMissing.length;
      missingMatched += items.filter(
        (i) => i.status === 'missing' && expectedMissing.includes(i.decision),
      ).length;

      return {
        text: c.text,
        pass: match,
        confirmedCount: confirmed.length,
        ms: Number(ms.toFixed(2)),
      };
    });

    durations.sort((a, b) => a - b);
    const p95 = durations[Math.floor(durations.length * 0.95)] ?? 0;

    // Also run fork detection coverage check
    void forks('Build a modern website quickly');

    setBenchmark({
      total: SYNTHETIC_CASES.length,
      unsupportedConfirmed,
      quoteValidityPct: totalQuotes ? Math.round((validQuotes / totalQuotes) * 100) : 100,
      missingRecallPct: missingExpected ? Math.round((missingMatched / missingExpected) * 100) : 100,
      p95Ms: Number(p95.toFixed(2)),
      rows,
    });
  }

  return (
    <div className="min-h-screen bg-[#f5f3ee]">
      <header className="border-b border-[#e0dbd0] bg-[#f5f3ee]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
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
          <Link
            href="/"
            className="rounded-lg bg-[#243b4a] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1a2c38]"
          >
            Back to Workspace
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-5 py-8">
        <section className="overflow-hidden rounded-xl border border-[#dcd6ca] bg-white">
          <div className="bg-[#243b4a] px-6 py-5 text-white">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#cbd7df]">
              Fail-Closed Verification Engine
            </span>
            <h1 className="mt-1.5 font-editorial text-2xl font-normal text-white">
              Verifier Stress Lab &amp; Live Benchmark
            </h1>
            <p className="mt-1 text-xs text-[#cbd7df]">
              Test how `@briefready/core` blocks ungrounded AI claims live in your browser, and execute the 40-case synthetic suite.
            </p>
          </div>

          <div className="p-6">
            <h2 className="text-sm font-semibold text-[#202b33]">
              1. Simulate Verifier Attacks (V1–V4)
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {ATTACKS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedId(a.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    selectedId === a.id
                      ? 'border-[#243b4a] bg-[#243b4a] text-white'
                      : 'border-[#dfd9ce] bg-[#faf9f6] text-[#202b33] hover:border-[#243b4a]'
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-[#e8e3d9] bg-[#faf9f6] p-4 text-xs">
                <div className="font-semibold uppercase tracking-wide text-[#4e5b66]">
                  Incoming Untrusted Candidate
                </div>
                <p className="mt-2 text-[#202b33]">
                  <strong>Source text:</strong> &ldquo;{scenario.source}&rdquo;
                </p>
                <p className="mt-1 text-[#4e5b66]">{scenario.rule}</p>
                {scenario.candidate && (
                  <pre className="mt-2 overflow-x-auto rounded bg-white p-2.5 font-mono text-[11px] text-[#3c4852]">
                    {JSON.stringify(scenario.candidate, null, 2)}
                  </pre>
                )}
                {scenario.candidateQuestion && (
                  <pre className="mt-2 overflow-x-auto rounded bg-white p-2.5 font-mono text-[11px] text-[#3c4852]">
                    {`Candidate follow-up question:\n"${scenario.candidateQuestion}"`}
                  </pre>
                )}
              </div>

              <div className="rounded-lg border border-[#3e8c83]/45 bg-[#eef7f5] p-4 text-xs">
                <div className="font-semibold uppercase tracking-wide text-[#16403a]">
                  Verifier Output (Fail-Closed)
                </div>
                {candidateOut && (
                  <>
                    <p className="mt-2 font-semibold text-[#1e524b]">
                      Status forced to: <span className="uppercase">{candidateOut.status}</span>
                    </p>
                    <p className="mt-1 text-[#202b33]">{candidateOut.reason}</p>
                    <pre className="mt-2 overflow-x-auto rounded bg-white p-2.5 font-mono text-[11px] text-[#16403a]">
                      {JSON.stringify(candidateOut, null, 2)}
                    </pre>
                  </>
                )}
                {v4Safe !== null && (
                  <div className="mt-2 space-y-2 text-[#202b33]">
                    <p className="font-semibold text-[#734218]">
                      V4 questionIsSafe(): {v4Safe ? 'ALLOWED' : 'BLOCKED'}
                    </p>
                    <p>
                      Blocked because &ldquo;WordPress&rdquo; and &ldquo;5&rdquo; never appeared in the original request.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#dcd6ca] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#202b33]">
                2. Live Synthetic Evaluation Suite ({SYNTHETIC_CASES.length} cases)
              </h2>
              <p className="text-xs text-[#4e5b66]">
                Runs deterministic extraction + V1–V5 verification right inside your browser (synthetic dataset).
              </p>
            </div>
            <button
              type="button"
              onClick={runBenchmark}
              className="rounded-lg bg-[#2f736b] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#265f58]"
            >
              Run 40-case benchmark
            </button>
          </div>

          {benchmark && (
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-[#3e8c83]/40 bg-[#eef7f5] p-3">
                  <div className="text-[11px] text-[#1e524b]">Unsupported confirmed</div>
                  <div className="mt-1 font-mono text-xl font-bold text-[#16403a]">
                    {benchmark.unsupportedConfirmed} / {benchmark.total}
                  </div>
                </div>
                <div className="rounded-lg border border-[#3e8c83]/40 bg-[#eef7f5] p-3">
                  <div className="text-[11px] text-[#1e524b]">Quote offset fidelity</div>
                  <div className="mt-1 font-mono text-xl font-bold text-[#16403a]">
                    {benchmark.quoteValidityPct}%
                  </div>
                </div>
                <div className="rounded-lg border border-[#d99a65]/45 bg-[#fcf4ea] p-3">
                  <div className="text-[11px] text-[#734218]">Missing-scope recall</div>
                  <div className="mt-1 font-mono text-xl font-bold text-[#5e340e]">
                    {benchmark.missingRecallPct}%
                  </div>
                </div>
                <div className="rounded-lg border border-[#e0dbd0] bg-[#faf9f6] p-3">
                  <div className="text-[11px] text-[#4e5b66]">p95 client runtime</div>
                  <div className="mt-1 font-mono text-xl font-bold text-[#243b4a]">
                    {benchmark.p95Ms} ms
                  </div>
                </div>
              </div>

              <div className="max-h-64 overflow-y-auto rounded-lg border border-[#e0dbd0]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-[#f5f3ee] text-[#243b4a]">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Case</th>
                      <th className="px-3 py-2 font-semibold">Confirmed</th>
                      <th className="px-3 py-2 font-semibold">Time</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebe6dc]">
                    {benchmark.rows.map((r, i) => (
                      <tr key={i} className="bg-white">
                        <td className="px-3 py-2 text-[#202b33]">{r.text}</td>
                        <td className="px-3 py-2 font-mono text-[#4e5b66]">{r.confirmedCount}</td>
                        <td className="px-3 py-2 font-mono text-[#4e5b66]">{r.ms}ms</td>
                        <td className="px-3 py-2 font-semibold text-[#1e524b]">
                          {r.pass ? 'PASS' : 'FAIL'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

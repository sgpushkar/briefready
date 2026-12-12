'use client';
import { useState } from 'react';
import { checkDrift, type DomainPackId, type DriftResult, type DriftVerdict, type ReviewItem } from '@briefready/core';

const VERDICT_STYLE: Record<DriftVerdict, { tag: string; box: string; label: string }> = {
  inside: {
    tag: 'text-[#1e524b]',
    box: 'border-[#3e8c83]/35 bg-[#3e8c83]/10',
    label: 'Inside scope',
  },
  outside: {
    tag: 'text-rose-900',
    box: 'border-rose-200 bg-rose-50',
    label: 'Outside scope',
  },
  undecided: {
    tag: 'text-[#734218]',
    box: 'border-[#d99a65]/45 bg-[#d99a65]/15',
    label: 'Undecided',
  },
};

export default function DriftCheck({ items, pack = 'web' }: { items: ReviewItem[]; pack?: DomainPackId }) {
  const [message, setMessage] = useState('');
  const [results, setResults] = useState<DriftResult[] | null>(null);

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#202b33]">Drift check</h2>
          <p className="mt-0.5 text-xs text-[#4e5b66]">
            Compare a later client message against the confirmed brief.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const sample = 'Can you also add a blog and a contact form?';
            setMessage(sample);
            setResults(checkDrift(items, sample, pack));
          }}
          className="text-xs font-medium text-[#4e5b66] underline decoration-[#d0c9bc] underline-offset-2 transition hover:text-[#202b33] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
        >
          Example: add a blog
        </button>
      </div>

      <textarea
        aria-label="Follow-up scope check"
        rows={2}
        value={message}
        onChange={(e) => {
          setMessage(e.target.value);
          setResults(null);
        }}
        placeholder="e.g. Can you also add a blog?"
        className="mt-2.5 w-full rounded-lg border border-[#e0dbd0] bg-white px-3 py-2 text-sm text-[#202b33] placeholder:text-[#6b7680] transition focus:border-[#243b4a] focus:outline-none"
      />

      <div className="mt-2.5">
        <button
          type="button"
          disabled={!message.trim()}
          onClick={() => setResults(checkDrift(items, message, pack))}
          className="rounded-lg border border-[#d6d0c4] bg-[#f5f3ee] px-3.5 py-1.5 text-xs font-medium text-[#202b33] transition hover:border-[#243b4a] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
        >
          Check drift
        </button>
      </div>

      {results && results.length > 0 && (
        <div className="mt-3 space-y-2">
          {results.map((r, idx) => {
            const style = VERDICT_STYLE[r.verdict];
            return (
              <div key={`${r.label}-${idx}`} className={`rounded-lg border p-3 text-xs ${style.box}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-[#202b33]">{r.label}</span>
                  <span className={`font-semibold ${style.tag}`}>{style.label}</span>
                </div>
                {r.quote && (
                  <p className="mt-1 font-editorial text-sm text-[#202b33]">
                    &ldquo;{r.quote.text}&rdquo;
                  </p>
                )}
                <p className="mt-1 text-[#4e5b66]">{r.reason}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

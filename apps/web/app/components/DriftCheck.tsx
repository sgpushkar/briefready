'use client';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { checkDrift, type DriftResult, type DriftVerdict, type ReviewItem } from '@briefready/core';

const VERDICT_STYLE: Record<DriftVerdict, { badge: string; box: string; label: string }> = {
  inside: {
    badge: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
    box: 'border-emerald-500/25 bg-emerald-500/[0.06]',
    label: 'Inside scope',
  },
  outside: {
    badge: 'border-rose-500/30 bg-rose-500/15 text-rose-300',
    box: 'border-rose-500/25 bg-rose-500/[0.06]',
    label: 'Outside scope',
  },
  undecided: {
    badge: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
    box: 'border-amber-500/25 bg-amber-500/[0.06]',
    label: 'Undecided',
  },
};

export default function DriftCheck({ items }: { items: ReviewItem[] }) {
  const [message, setMessage] = useState('');
  const [results, setResults] = useState<DriftResult[] | null>(null);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-white">Drift check</h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Compare a follow-up request against confirmed scope.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const sample = 'Can you also add a blog and a contact form?';
            setMessage(sample);
            setResults(checkDrift(items, sample));
          }}
          className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
        >
          Try &ldquo;add a blog&rdquo;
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
        className="mt-3 w-full rounded-xl border border-white/10 bg-[#050507]/70 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-400 transition focus:border-white/25 focus:bg-[#050507] focus:outline-none"
      />

      <div className="mt-2.5">
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          disabled={!message.trim()}
          onClick={() => setResults(checkDrift(items, message))}
          className="rounded-lg border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
        >
          Check drift
        </motion.button>
      </div>

      {results && results.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 space-y-2"
        >
          {results.map((r, idx) => {
            const style = VERDICT_STYLE[r.verdict];
            return (
              <div key={`${r.label}-${idx}`} className={`rounded-xl border p-3 text-xs ${style.box}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-white">{r.label}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${style.badge}`}>
                    {style.label}
                  </span>
                </div>
                {r.quote && (
                  <p className="mt-1 font-medium text-zinc-200">&ldquo;{r.quote.text}&rdquo;</p>
                )}
                <p className="mt-1 text-zinc-400">{r.reason}</p>
              </div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}

'use client';
import { useMemo } from 'react';
import { getTaxonomy, type DecisionKey, type DomainPackId, type ReviewItem, type Status } from '@briefready/core';

export default function OriginalPanel({
  pack = 'web',
  source,
  items,
  answers,
  selectedDecision,
  onSelectDecision,
  receipt,
  copiedReceipt,
  onCopyReceipt,
}: {
  pack?: DomainPackId;
  source: string;
  items: ReviewItem[];
  answers: Record<string, string>;
  selectedDecision: DecisionKey | null;
  onSelectDecision: (d: DecisionKey) => void;
  receipt: string;
  copiedReceipt: boolean;
  onCopyReceipt: () => void;
}) {
  const taxonomy = getTaxonomy(pack);
  const segments = useMemo(() => {
    const spans = items
      .filter((i) => i.quote && !answers[i.id] && i.status !== 'missing')
      .map((i) => ({
        id: i.id,
        decision: i.decision,
        start: i.quote!.start,
        end: i.quote!.end,
        status: i.status,
        label: taxonomy[i.decision].label,
      }))
      .filter((s) => s.start >= 0 && s.end <= source.length && s.start < s.end)
      .sort((a, b) => a.start - b.start || b.end - a.end);

    const out: Array<{
      text: string;
      status?: Status;
      label?: string;
      decision?: DecisionKey;
      start?: number;
      end?: number;
      key: string;
    }> = [];
    let cursor = 0;
    for (const s of spans) {
      if (s.start < cursor) continue;
      if (s.start > cursor) {
        out.push({ text: source.slice(cursor, s.start), key: `t-${cursor}` });
      }
      out.push({
        text: source.slice(s.start, s.end),
        status: s.status,
        label: s.label,
        decision: s.decision,
        start: s.start,
        end: s.end,
        key: `q-${s.id}`,
      });
      cursor = s.end;
    }
    if (cursor < source.length) {
      out.push({ text: source.slice(cursor), key: `t-${cursor}` });
    }
    return out;
  }, [source, items, answers, taxonomy]);

  return (
    <section className="rounded-xl border border-[#e0dbd0] bg-white p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-[#243b4a]">
          Original
        </h2>
        <div className="flex items-center gap-3 text-[11px] font-medium text-[#4e5b66]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#2f736b]" />
            Settled
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#c47f45]" />
            Unclear
          </span>
        </div>
      </div>

      <div className="rounded-lg border border-[#ebe6dc] bg-[#faf9f6] px-4 py-3.5 font-editorial text-lg leading-relaxed text-[#202b33] whitespace-pre-wrap">
        {segments.map((seg) =>
          seg.status && seg.decision ? (
            <button
              key={seg.key}
              type="button"
              onClick={() => onSelectDecision(seg.decision!)}
              aria-label={`${seg.label}: ${seg.text} (${seg.status}, offset ${seg.start} to ${seg.end})`}
              title={`${seg.label} (${seg.status}) [${seg.start},${seg.end}]`}
              className={`mx-0.5 inline rounded-xs border-b-2 px-1 py-0.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a] ${
                seg.status === 'confirmed'
                  ? 'border-[#2f736b] bg-[#eef7f5] text-[#16403a] hover:bg-[#dceee9]'
                  : 'border-[#c47f45] bg-[#fcf4ea] text-[#5e340e] hover:bg-[#f6e4cd]'
              } ${selectedDecision === seg.decision ? 'ring-2 ring-[#243b4a] ring-offset-1' : ''}`}
            >
              {seg.text}
            </button>
          ) : (
            <span key={seg.key}>{seg.text}</span>
          ),
        )}
      </div>

      {receipt && (
        <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-[#4e5b66]">
          <span className="truncate font-mono" title={receipt}>
            SHA-256: {receipt.slice(0, 16)}…
          </span>
          <button
            type="button"
            onClick={onCopyReceipt}
            className="shrink-0 font-medium text-[#243b4a] underline decoration-[#d0c9bc] underline-offset-2 hover:decoration-[#243b4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
          >
            {copiedReceipt ? 'Copied' : 'Copy receipt'}
          </button>
        </div>
      )}
    </section>
  );
}

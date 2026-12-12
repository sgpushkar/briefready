'use client';
import { getTaxonomy, type DecisionKey, type DomainPackId, type ReviewItem, type Status } from '@briefready/core';

export type FilterTab = 'all' | Status;

const STATUS_STYLE: Record<Status, { badge: string; dot: string }> = {
  confirmed: {
    badge: 'border-[#3e8c83]/40 bg-[#eef7f5] text-[#1e524b]',
    dot: 'bg-[#2f736b]',
  },
  unclear: {
    badge: 'border-[#d99a65]/50 bg-[#fcf4ea] text-[#734218]',
    dot: 'bg-[#c47f45]',
  },
  missing: {
    badge: 'border-[#e0dbd0] bg-[#f5f3ee] text-[#4e5b66]',
    dot: 'bg-[#8c969e]',
  },
};

export default function ReviewList({
  pack = 'web',
  items,
  visibleItems,
  counts,
  filter,
  onFilterChange,
  reducedMode,
  selectedDecision,
  onSelectDecision,
  answers,
  onToggle,
}: {
  pack?: DomainPackId;
  items: ReviewItem[];
  visibleItems: ReviewItem[];
  counts: Record<FilterTab, number>;
  filter: FilterTab;
  onFilterChange: (tab: FilterTab) => void;
  reducedMode: boolean;
  selectedDecision: DecisionKey | null;
  onSelectDecision: (d: DecisionKey) => void;
  answers: Record<string, string>;
  onToggle: (id: string) => void;
}) {
  const taxonomy = getTaxonomy(pack);
  return (
    <section className="rounded-xl border border-[#e0dbd0] bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#202b33]">Review</h2>
        <span className="text-xs text-[#4e5b66]">
          {reducedMode ? 'Rules only' : 'Rules + model'} · Verifier active ({items.length})
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-4 border-b border-[#e8e3d9] text-xs">
        {(['all', 'confirmed', 'unclear', 'missing'] as FilterTab[]).map((tab) => {
          const active = filter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => onFilterChange(tab)}
              aria-pressed={active}
              className={`-mb-px border-b-2 pb-2 capitalize transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a] ${
                active
                  ? 'border-[#243b4a] font-semibold text-[#243b4a]'
                  : 'border-transparent text-[#4e5b66] hover:text-[#202b33]'
              }`}
            >
              {tab} ({counts[tab]})
            </button>
          );
        })}
      </div>

      <div className="mt-1 max-h-[430px] divide-y divide-[#ebe6dc] overflow-y-auto pr-1">
        {visibleItems.map((i) => {
          const style = STATUS_STYLE[i.status];
          const isVagueFork =
            i.status === 'unclear' && taxonomy[i.decision].vague?.test(i.quote?.text ?? '');
          const replyAnswer = answers[i.id];
          const isSelected = selectedDecision === i.decision;
          const isDowngraded = i.reason.startsWith('Downgraded by verifier');

          return (
            <div
              key={i.id}
              onClick={() => onSelectDecision(i.decision)}
              className={`py-3 transition-colors ${
                isSelected ? 'bg-[#f5f3ee] px-2.5 -mx-2.5 rounded-md' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${style.badge}`}
                  >
                    <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                    {i.status}
                  </span>
                  <span className="truncate text-sm font-medium text-[#202b33]">
                    {taxonomy[i.decision].label}
                  </span>
                </div>

                {i.quote && !replyAnswer && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggle(i.id);
                    }}
                    className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a] ${
                      i.status === 'confirmed'
                        ? 'border border-[#d8d2c6] bg-[#f5f3ee] text-[#202b33] hover:border-[#243b4a]'
                        : 'bg-[#2f736b] text-white hover:bg-[#265f58]'
                    }`}
                  >
                    {i.status === 'confirmed' ? 'Demote' : 'Confirm'}
                  </button>
                )}
              </div>

              {i.quote && !replyAnswer && (
                <p className="mt-1.5 text-xs text-[#3c4852]">
                  <span className="font-editorial text-[#202b33]">
                    &ldquo;{i.quote.text}&rdquo;
                  </span>{' '}
                  <span className="font-mono text-[10px] text-[#4e5b66]">
                    [{i.quote.start},{i.quote.end}]
                  </span>
                </p>
              )}

              {replyAnswer && (
                <p className="mt-1.5 text-xs font-medium text-[#1e524b]">
                  From reply: &ldquo;{replyAnswer}&rdquo;
                </p>
              )}

              {isVagueFork && (
                <small className="mt-1 block text-xs text-[#734218]">
                  Fork: multiple readings. Ask, don’t pick.
                </small>
              )}

              {(i.source === 'model' || i.source === 'user' || isDowngraded) && (
                <p className="mt-1 text-[11px] text-[#4e5b66]">
                  {i.source === 'model' && 'Model-detected (lower confidence)'}
                  {i.source === 'user' && 'Adjusted by you'}
                  {isDowngraded && ` · ${i.reason}`}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

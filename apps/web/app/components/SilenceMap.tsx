'use client';
import { getTaxonomy, type DecisionKey, type DomainPackId, type ReviewItem, type Status } from '@briefready/core';

const TILE_STYLE: Record<Status, { card: string; dot: string; tag: string; code: string }> = {
  confirmed: {
    card: 'border-[#3e8c83]/45 bg-[#eef7f5] text-[#202b33] hover:border-[#2f736b]',
    dot: 'bg-[#2f736b]',
    tag: 'text-[#1e524b]',
    code: 'Settled',
  },
  unclear: {
    card: 'border-[#d99a65]/60 bg-[#fcf4ea] text-[#202b33] hover:border-[#c47f45]',
    dot: 'bg-[#c47f45]',
    tag: 'text-[#734218]',
    code: 'Unclear',
  },
  missing: {
    card: 'border-dashed border-[#d8d2c6] bg-[#faf9f6] text-[#3c4852] hover:border-[#9aa5ad]',
    dot: 'bg-[#8c969e]',
    tag: 'text-[#4e5b66]',
    code: 'Missing',
  },
};

export default function SilenceMap({
  pack = 'web',
  items,
  selectedDecision,
  onSelect,
}: {
  pack?: DomainPackId;
  items: ReviewItem[];
  selectedDecision: DecisionKey | null;
  onSelect: (decision: DecisionKey) => void;
}) {
  const taxonomy = getTaxonomy(pack);
  const settled = items.filter((i) => i.status === 'confirmed').length;
  const unclear = items.filter((i) => i.status === 'unclear').length;
  const missing = items.filter((i) => i.status === 'missing').length;

  return (
    <section
      aria-labelledby="silence-map-heading"
      className="rounded-xl border border-[#e0dbd0] bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2
            id="silence-map-heading"
            className="text-xs font-bold uppercase tracking-[0.12em] text-[#243b4a]"
          >
            Silence Map
          </h2>
          <p className="text-xs text-[#4e5b66]">
            <span className="font-semibold text-[#1e524b]">{settled} settled</span>
            <span className="mx-1.5 text-[#c8c1b4]">·</span>
            <span className="font-semibold text-[#734218]">{unclear} unclear</span>
            <span className="mx-1.5 text-[#c8c1b4]">·</span>
            <span className="font-medium text-[#4e5b66]">{missing} missing</span>
            <span className="ml-1.5 text-[#5c6873]">of {items.length} decisions</span>
          </p>
        </div>
        <span className="text-[11px] text-[#4e5b66]">Click any decision to inspect</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
        {items.map((item) => {
          const style = TILE_STYLE[item.status];
          const isSelected = selectedDecision === item.decision;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.decision)}
              aria-pressed={isSelected}
              className={`flex flex-col justify-between rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a] ${style.card} ${
                isSelected ? 'ring-2 ring-[#243b4a] ring-offset-1 ring-offset-white' : ''
              }`}
            >
              <span className="text-[11px] font-semibold leading-tight">
                {taxonomy[item.decision].label}
              </span>
              <span className={`mt-1.5 inline-flex items-center gap-1.5 text-[10px] font-medium ${style.tag}`}>
                <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                {style.code}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

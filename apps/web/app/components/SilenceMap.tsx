'use client';
import { motion } from 'framer-motion';
import { TAXONOMY, type DecisionKey, type ReviewItem, type Status } from '@briefready/core';

const TILE_STYLE: Record<Status, { card: string; dot: string; tag: string; code: string }> = {
  confirmed: {
    card: 'border-emerald-500/35 bg-emerald-500/[0.08] text-zinc-100 hover:border-emerald-400/60',
    dot: 'bg-emerald-400',
    tag: 'text-emerald-300',
    code: 'Confirmed',
  },
  unclear: {
    card: 'border-amber-500/35 bg-amber-500/[0.08] text-zinc-100 hover:border-amber-400/60',
    dot: 'bg-amber-400',
    tag: 'text-amber-300',
    code: 'Unclear',
  },
  missing: {
    card: 'border-dashed border-white/[0.12] bg-transparent text-zinc-300 hover:border-white/25',
    dot: 'bg-zinc-500',
    tag: 'text-zinc-400',
    code: 'Missing',
  },
};

export default function SilenceMap({
  items,
  selectedDecision,
  onSelect,
}: {
  items: ReviewItem[];
  selectedDecision: DecisionKey | null;
  onSelect: (decision: DecisionKey) => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden"
    >
      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-4 sm:grid-cols-4 lg:grid-cols-7">
        {items.map((item) => {
          const style = TILE_STYLE[item.status];
          const isSelected = selectedDecision === item.decision;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.decision)}
              aria-pressed={isSelected}
              className={`flex flex-col justify-between rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200 ${style.card} ${
                isSelected ? 'ring-2 ring-white ring-offset-1 ring-offset-[#050507]' : ''
              }`}
            >
              <span className="text-xs font-medium leading-snug">
                {TAXONOMY[item.decision].label}
              </span>
              <span className={`mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium ${style.tag}`}>
                <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                {style.code}
              </span>
            </button>
          );
        })}
      </div>
    </motion.div>
  );
}

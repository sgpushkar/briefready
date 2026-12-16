'use client';
import { getTaxonomy, type DomainPackId, type ForkCard, type ReviewItem } from '@briefready/core';

const READING_LABELS = ['Reading A', 'Reading B', 'Reading C'];

export default function ForkCards({
  pack = 'web',
  forkList,
  forkResolutions = {},
  onSelectReading,
  modelUnclearOutsideLexicon,
}: {
  pack?: DomainPackId;
  forkList: ForkCard[];
  forkResolutions?: Record<string, string>;
  onSelectReading?: (term: string, reading: string) => void;
  modelUnclearOutsideLexicon: ReviewItem[];
}) {
  const taxonomy = getTaxonomy(pack);
  return (
    <section className="rounded-xl border border-[#e0dbd0] bg-white p-5">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#202b33]">Fork cards</h2>
          <p className="text-xs text-[#4e5b66]">
            Competing readings for vague terms. Ask, don&rsquo;t pick.
          </p>
        </div>
        <span className="text-xs font-semibold text-[#734218]">
          {forkList.length} detected
        </span>
      </div>

      {forkList.length > 0 || modelUnclearOutsideLexicon.length > 0 ? (
        <div className="space-y-3">
          {forkList.map((f) => (
            <article
              key={f.term}
              className="rounded-lg border border-[#e8e3d9] border-l-[3px] border-l-[#d99a65] bg-[#faf9f6] p-3.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-editorial text-base font-semibold text-[#243b4a]">
                  &ldquo;{f.term}&rdquo;
                </span>
                <span
                  className={`text-[11px] ${
                    forkResolutions[f.term] ? 'font-semibold text-[#1e524b]' : 'text-[#4e5b66]'
                  }`}
                >
                  {forkResolutions[f.term]
                    ? `Selected: ${forkResolutions[f.term]}`
                    : 'Selected reading: none'}
                </span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-[#3c4852]">
                {f.readings.map((r, rIdx) => {
                  const chosen = forkResolutions[f.term] === r;
                  return (
                    <li key={r} className="leading-snug">
                      {onSelectReading ? (
                        <button
                          type="button"
                          onClick={() => onSelectReading(f.term, chosen ? '' : r)}
                          aria-pressed={chosen}
                          className={`w-full rounded-md border px-2 py-1.5 text-left transition ${
                            chosen
                              ? 'border-[#2f736b] bg-[#eef7f5] text-[#16403a]'
                              : 'border-transparent hover:border-[#dcd6ca] hover:bg-white'
                          }`}
                        >
                          <span className="font-medium text-[#202b33]">
                            {READING_LABELS[rIdx] ?? `Reading ${rIdx + 1}`}:{' '}
                          </span>
                          <span>{r}</span>
                          {f.changes[rIdx] && (
                            <span className="ml-1.5 text-[11px] text-[#4e5b66]">
                              · Changes: {f.changes[rIdx]}
                            </span>
                          )}
                        </button>
                      ) : (
                        <>
                          <span className="font-medium text-[#202b33]">
                            {READING_LABELS[rIdx] ?? `Reading ${rIdx + 1}`}:{' '}
                          </span>
                          <span>{r}</span>
                          {f.changes[rIdx] && (
                            <span className="ml-1.5 text-[11px] text-[#4e5b66]">
                              · Changes: {f.changes[rIdx]}
                            </span>
                          )}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2.5 border-t border-[#e8e3d9] pt-2 text-xs text-[#202b33]">
                <span className="font-semibold text-[#734218]">Ask:</span> {f.question}
              </p>
            </article>
          ))}

          {modelUnclearOutsideLexicon.map((m) => (
            <article
              key={`model-fork-${m.id}`}
              className="rounded-lg border border-[#e8e3d9] border-l-[3px] border-l-[#c47f45] bg-[#faf9f6] p-3.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-editorial text-base font-semibold text-[#243b4a]">
                  &ldquo;{m.quote?.text}&rdquo;
                </span>
                <span className="text-[11px] font-medium text-[#734218]">
                  model-detected, lower confidence
                </span>
              </div>
              <p className="mt-1 text-xs text-[#3c4852]">
                {taxonomy[m.decision].label}: {m.reason}
              </p>
              <p className="mt-2 border-t border-[#e8e3d9] pt-2 text-xs text-[#202b33]">
                <span className="font-semibold text-[#734218]">Ask:</span>{' '}
                {taxonomy[m.decision].question}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-[#e0dbd0] bg-[#faf9f6] px-3.5 py-3 text-xs text-[#4e5b66]">
          No ambiguous fork words detected in this message.
        </p>
      )}
    </section>
  );
}

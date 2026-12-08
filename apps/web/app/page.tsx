'use client';
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from 'framer-motion';
import { useMemo, useState } from 'react';
import {
  KEYS,
  TAXONOMY,
  compose,
  forks,
  proposeMerge,
  questionIsSafe,
  rankQuestions,
  sentenceAt,
  type ConfirmedItem,
  type DecisionKey,
  type ReviewItem,
  type Status,
} from '@briefready/core';
import AmbientBackground from './components/AmbientBackground';
import DriftCheck from './components/DriftCheck';
import Editor from './components/Editor';
import History from './components/History';
import SilenceMap from './components/SilenceMap';

type FilterTab = 'all' | Status;
type StudioTab = 'brief' | 'questions' | 'followup' | 'history';

const SAMPLES = [
  {
    label: 'Quick website',
    text: 'Build a modern website quickly',
  },
  {
    label: 'Cafe site + budget',
    text: 'We need a clean 5-page website with a home page, menu page, and contact form in Next.js within 3 weeks. We will provide text and photos. Budget is $2500 with two rounds of revisions. Reach me at owner@roastcafe.example.',
  },
  {
    label: 'Store + vague terms',
    text: 'Looking for a sleek, scalable online store with checkout and sign up, launched ASAP. Must look premium and simple for our customers.',
  },
];

const STATUS_DOT: Record<Status, string> = {
  confirmed: 'bg-emerald-400',
  unclear: 'bg-amber-400',
  missing: 'bg-zinc-500',
};

const STATUS_TEXT: Record<Status, string> = {
  confirmed: 'text-emerald-300',
  unclear: 'text-amber-300',
  missing: 'text-zinc-400',
};

const READING_LABELS = ['Reading A', 'Reading B', 'Reading C'];

const GLASS_CARD =
  'rounded-2xl border border-white/[0.08] bg-zinc-950/60 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),0_20px_50px_rgba(0,0,0,0.4)] backdrop-blur-xl';

function ReadinessRing({ confirmed, total }: { confirmed: number; total: number }) {
  const pct = total ? Math.round((confirmed / total) * 100) : 0;
  const r = 11;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;

  return (
    <div className="flex items-center gap-2">
      <svg width="28" height="28" viewBox="0 0 28 28" className="-rotate-90" aria-hidden="true">
        <circle cx="14" cy="14" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="2.5" />
        <motion.circle
          cx="14"
          cy="14"
          r={r}
          fill="none"
          stroke="#34d399"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: offset }}
          transition={{ type: 'spring', stiffness: 180, damping: 24 }}
        />
      </svg>
      <span className="text-xs font-medium text-zinc-200">
        {confirmed}/{total} settled
      </span>
    </div>
  );
}

function HighlightedSource({
  source,
  items,
  answers,
  selectedDecision,
  onSelectDecision,
}: {
  source: string;
  items: ReviewItem[];
  answers: Record<string, string>;
  selectedDecision: DecisionKey | null;
  onSelectDecision: (d: DecisionKey) => void;
}) {
  const segments = useMemo(() => {
    const spans = items
      .filter((i) => i.quote && !answers[i.id] && i.status !== 'missing')
      .map((i) => ({
        id: i.id,
        decision: i.decision,
        start: i.quote!.start,
        end: i.quote!.end,
        status: i.status,
        label: TAXONOMY[i.decision].label,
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
  }, [source, items, answers]);

  return (
    <div className="text-sm leading-relaxed text-zinc-100 whitespace-pre-wrap">
      {segments.map((seg) =>
        seg.status && seg.decision ? (
          <button
            key={seg.key}
            type="button"
            onClick={() => onSelectDecision(seg.decision!)}
            aria-label={`${seg.label}: ${seg.text} (${seg.status}, offset ${seg.start} to ${seg.end})`}
            title={`${seg.label} (${seg.status}) [${seg.start},${seg.end}]`}
            className={`mx-0.5 inline-flex items-baseline gap-1 rounded px-1.5 py-0.5 text-left font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200 ${
              seg.status === 'confirmed'
                ? 'bg-emerald-500/15 text-emerald-200 underline decoration-emerald-400/50 underline-offset-4 hover:bg-emerald-500/25'
                : 'bg-amber-500/15 text-amber-200 underline decoration-amber-400/50 underline-offset-4 hover:bg-amber-500/25'
            } ${selectedDecision === seg.decision ? 'ring-1 ring-white' : ''}`}
          >
            <span>{seg.text}</span>
          </button>
        ) : (
          <span key={seg.key}>{seg.text}</span>
        ),
      )}
    </div>
  );
}

export default function Page() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 30, restDelta: 0.001 });

  const [text, setText] = useState('Build a modern website quickly');
  const [source, setSource] = useState('');
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [privacy, setPrivacy] = useState(true);
  const [note, setNote] = useState('');
  const [reducedMode, setReducedMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [receipt, setReceipt] = useState('');
  const [reply, setReply] = useState('');
  const [searchedReply, setSearchedReply] = useState(false);
  const [proposals, setProposals] = useState<ConfirmedItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [studioTab, setStudioTab] = useState<StudioTab>('brief');
  const [selectedDecision, setSelectedDecision] = useState<DecisionKey | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<'brief' | 'markdown' | 'questions' | 'receipt' | null>(null);

  async function run() {
    setLoading(true);
    setNote('Analysing…');
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        body: JSON.stringify({ text, privacy }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSource(text);
      setItems(data.items);
      setAnswers({});
      setProposals([]);
      setSearchedReply(false);
      setDraft(null);
      setFilter('all');
      setSelectedDecision(null);
      setReducedMode(Boolean(data.reduced));
      setNote(data.reduced ? 'Reduced mode: rules only.' : '');
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      setReceipt(Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join(''));
    } catch (e) {
      setNote(`Failed: ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  }

  const toggle = (id: string) => {
    setDraft(null);
    setItems(
      items.map((i) =>
        i.id === id
          ? { ...i, source: 'user', status: i.status === 'confirmed' ? 'unclear' : 'confirmed' }
          : i,
      ),
    );
  };

  const inspectDecision = (decision: DecisionKey) => {
    setSelectedDecision(decision);
    const target = items.find((i) => i.decision === decision);
    if (target && filter !== 'all' && target.status !== filter) {
      setFilter('all');
    }
  };

  // Reply-based answers carry their own quote, so compose them separately
  const confirmed = items.filter((i): i is ConfirmedItem => i.status === 'confirmed' && !answers[i.id]);
  const brief = compose(source, confirmed);

  const deliverableKeys: DecisionKey[] = ['deliverable_type', 'pages', 'features'];
  const deliverableChecklist = items.filter(
    (i) => i.status === 'confirmed' && deliverableKeys.includes(i.decision),
  );

  const generated =
    items
      .map(
        (i) =>
          `${TAXONOMY[i.decision].label}: ${
            answers[i.id] ? `“${answers[i.id]}” (client reply)` : brief.fields[i.decision]
          }`,
      )
      .join('\n') +
    `\n\nChecklist\n${brief.checklist.map((c) => `[ ] ${c}`).join('\n')}`;

  const openSet = useMemo(
    () => new Set(items.filter((i) => i.status !== 'confirmed').map((i) => i.decision)),
    [items],
  );
  const rankedQuestions = rankQuestions(items, 5, source);
  const questionsText = rankedQuestions.map((q, n) => `${n + 1}. ${q.question}`).join('\n');

  const markdownExport = useMemo(() => {
    const rows = items.map((i) => {
      const value = answers[i.id]
        ? `“${answers[i.id]}” _(client reply)_`
        : brief.fields[i.decision];
      return `- **${TAXONOMY[i.decision].label}** (${i.status}): ${value}`;
    });
    const checklistMd =
      deliverableChecklist.length > 0
        ? deliverableChecklist.map(
            (i) => `- [ ] **${TAXONOMY[i.decision].label}**: “${i.quote?.text ?? answers[i.id] ?? ''}”`,
          )
        : ['- [ ] _No confirmed deliverables yet_'];
    const questionsMd =
      rankedQuestions.length > 0
        ? rankedQuestions.map((q, n) => `${n + 1}. ${q.question}`)
        : ['All key decisions confirmed.'];
    return [
      '# Project Brief (BriefReady)',
      '',
      draft ?? rows.join('\n'),
      '',
      '## Deliverables Checklist',
      ...checklistMd,
      '',
      '## Follow-up Questions',
      ...questionsMd,
      '',
      `> Original request SHA-256 receipt: \`${receipt}\``,
    ].join('\n');
  }, [items, answers, brief, deliverableChecklist, rankedQuestions, draft, receipt]);

  const forkList = source ? forks(source) : [];
  const modelUnclearOutsideLexicon = items.filter(
    (i) =>
      i.source === 'model' &&
      i.status === 'unclear' &&
      !forkList.some((f) => f.term.toLowerCase() === (i.quote?.text ?? '').toLowerCase()),
  );

  const counts = useMemo(
    () => ({
      all: items.length,
      confirmed: items.filter((i) => i.status === 'confirmed').length,
      unclear: items.filter((i) => i.status === 'unclear').length,
      missing: items.filter((i) => i.status === 'missing').length,
    }),
    [items],
  );

  const lowConfidenceLanguage = useMemo(() => {
    if (!source) return false;
    const hasNonAscii = /[^\x00-\x7F]/.test(source);
    const wordCount = source.trim().split(/\s+/).length;
    const noHitsOnLong = wordCount >= 8 && counts.confirmed === 0 && counts.unclear === 0;
    return hasNonAscii || noHitsOnLong;
  }, [source, counts.confirmed, counts.unclear]);

  const visibleItems = useMemo(
    () => (filter === 'all' ? items : items.filter((i) => i.status === filter)),
    [items, filter],
  );

  const copy = (s: string, target: 'brief' | 'markdown' | 'questions' | 'receipt') =>
    navigator.clipboard.writeText(s).then(
      () => {
        setNote('Copied');
        setCopiedTarget(target);
        setTimeout(() => setCopiedTarget((cur) => (cur === target ? null : cur)), 1800);
      },
      () => setNote('Copy failed'),
    );

  const studioTabs: Array<{ id: StudioTab; label: string; count?: number }> = [
    { id: 'brief', label: 'Brief' },
    { id: 'questions', label: 'Questions', count: rankedQuestions.length },
    { id: 'followup', label: 'Reply & Drift' },
    { id: 'history', label: 'History' },
  ];

  const hasResults = items.length > 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen">
        <AmbientBackground />

        {/* Subtle Scroll Progress Hairline */}
        <motion.div
          aria-hidden="true"
          style={{ scaleX }}
          className="fixed left-0 right-0 top-0 z-50 h-[2px] origin-left bg-indigo-400"
        />

        {/* Minimal Header */}
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#050507]/70 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5">
              <div
                aria-hidden="true"
                className="flex h-6 w-6 items-center justify-center rounded-md border border-white/15 bg-white/10 text-white"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M4 7h16M4 12h10M4 17h7" strokeLinecap="round" />
                </svg>
              </div>
              <span className="text-sm font-semibold tracking-tight text-white">BriefReady</span>
            </div>

            {hasResults ? (
              <ReadinessRing confirmed={counts.confirmed} total={items.length} />
            ) : (
              <span className="text-xs text-zinc-400">{KEYS.length} decisions · Quote-locked</span>
            )}
          </div>
        </header>

        <main className={`mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 ${hasResults ? 'py-6' : 'py-20 sm:py-28'}`}>
          {/* Hero & Composer */}
          <motion.section
            layout
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className={hasResults ? '' : 'mx-auto max-w-2xl'}
          >
            {hasResults && <h1 className="sr-only">Hear what your client didn’t say.</h1>}
            <AnimatePresence initial={false}>
              {!hasResults && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                  transition={{ duration: 0.25 }}
                  className="mb-8 text-center"
                >
                  <h1 className="text-4xl font-semibold tracking-[-0.03em] text-white sm:text-5xl">
                    Hear what your client didn’t say.
                  </h1>
                  <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-zinc-400 sm:text-base">
                    Paste a request to separate settled facts from vague words—only verbatim quotes reach the brief.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            <div className={`relative overflow-hidden ${GLASS_CARD} p-4`}>
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.4) 50%, transparent 100%)',
                }}
                animate={{ x: ['-100%', '100%'] }}
                transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
              />

              <textarea
                aria-label="Client request"
                rows={hasResults ? 2 : 3}
                maxLength={4000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste a client email, chat message, or project note…"
                className="w-full resize-y rounded-xl border border-white/[0.08] bg-[#050507]/70 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-400 transition focus:border-white/25 focus:bg-[#050507] focus:outline-none"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                    <input
                      type="checkbox"
                      checked={privacy}
                      onChange={(e) => setPrivacy(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-zinc-700 bg-zinc-900 accent-white"
                    />
                    <span>Mask emails and phones</span>
                  </label>
                  <span className="text-zinc-700">·</span>
                  <div className="flex flex-wrap items-center gap-1">
                    {SAMPLES.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => setText(s.text)}
                        className="rounded-md px-2 py-1 text-xs text-zinc-400 transition hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    role="status"
                    className={`text-xs ${note.startsWith('Failed') ? 'font-medium text-rose-300' : 'text-zinc-400'}`}
                  >
                    {note}
                  </span>
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={run}
                    disabled={loading || !text.trim()}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
                  >
                    {loading && (
                      <span
                        aria-hidden="true"
                        className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-zinc-950/30 border-t-zinc-950"
                      />
                    )}
                    Analyse
                  </motion.button>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Calm, De-crowded Workspace */}
          <AnimatePresence>
            {hasResults && (
              <motion.div
                key={source}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="mt-6 space-y-6"
              >
                {lowConfidenceLanguage && (
                  <div
                    role="note"
                    className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200"
                  >
                    <strong className="font-semibold">Lower confidence:</strong>{' '}
                    First release targets English—review non-English or mixed-language items manually.
                  </div>
                )}

                {/* Single Calm Strip: Annotated Original + Toggleable Silence Map */}
                <section className={`${GLASS_CARD} px-5 py-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        Original
                      </h2>
                      <span className="text-xs text-zinc-400">
                        <span className="text-emerald-300">{counts.confirmed} settled</span>
                        {' · '}
                        <span className="text-amber-300">{counts.unclear} unclear</span>
                        {' · '}
                        <span>{counts.missing} missing</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {receipt && (
                        <button
                          type="button"
                          onClick={() => copy(receipt, 'receipt')}
                          title={`SHA-256 Receipt: ${receipt}`}
                          className="rounded-md px-2 py-1 font-mono text-[11px] text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
                        >
                          {copiedTarget === 'receipt' ? 'Copied receipt' : `Receipt ${receipt.slice(0, 8)}…`}
                        </button>
                      )}
                      <button
                        type="button"
                        aria-expanded={showMap}
                        onClick={() => setShowMap((v) => !v)}
                        className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
                      >
                        {showMap ? 'Hide silence map' : 'Silence map'}
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5">
                    <HighlightedSource
                      source={source}
                      items={items}
                      answers={answers}
                      selectedDecision={selectedDecision}
                      onSelectDecision={inspectDecision}
                    />
                  </div>

                  <AnimatePresence>
                    {showMap && (
                      <SilenceMap
                        items={items}
                        selectedDecision={selectedDecision}
                        onSelect={inspectDecision}
                      />
                    )}
                  </AnimatePresence>
                </section>

                {/* Clean 2-Pane Split */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                  {/* Left Pane: Fork Cards + Hairline Review List */}
                  <div className="space-y-6 lg:col-span-5">
                    {/* Fork Cards */}
                    <section className={`${GLASS_CARD} p-5`}>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h2 className="text-sm font-semibold text-white">Fork cards</h2>
                        <span className="text-xs text-amber-300">
                          {forkList.length} ambiguous
                        </span>
                      </div>

                      {forkList.length > 0 || modelUnclearOutsideLexicon.length > 0 ? (
                        <div className="divide-y divide-white/[0.08]">
                          {forkList.map((f) => (
                            <article key={f.term} className="py-3.5 first:pt-0 last:pb-0">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-sm font-semibold text-amber-200">
                                  &ldquo;{f.term}&rdquo;
                                </span>
                                <span className="text-[11px] text-zinc-400">
                                  Selected reading: none
                                </span>
                              </div>
                              <ul className="mt-2 space-y-1.5 text-xs text-zinc-300">
                                {f.readings.map((r, rIdx) => (
                                  <li key={r} className="leading-snug">
                                    <span className="font-medium text-zinc-100">
                                      {READING_LABELS[rIdx] ?? `Reading ${rIdx + 1}`}:{' '}
                                    </span>
                                    <span>{r}</span>
                                    {f.changes[rIdx] && (
                                      <span className="ml-1.5 text-[11px] text-zinc-400">
                                        · Changes: {f.changes[rIdx]}
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                              <p className="mt-2 text-xs text-zinc-200">
                                <span className="font-medium text-amber-300">Ask:</span> {f.question}
                              </p>
                            </article>
                          ))}

                          {modelUnclearOutsideLexicon.map((m) => (
                            <article key={`model-fork-${m.id}`} className="py-3.5 first:pt-0 last:pb-0">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-sm font-semibold text-white">
                                  &ldquo;{m.quote?.text}&rdquo;
                                </span>
                                <span className="text-[11px] text-amber-300">
                                  model-detected, lower confidence
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-zinc-300">
                                {TAXONOMY[m.decision].label}: {m.reason}
                              </p>
                              <p className="mt-1.5 text-xs text-zinc-200">
                                <span className="font-medium text-amber-300">Ask:</span>{' '}
                                {TAXONOMY[m.decision].question}
                              </p>
                            </article>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-zinc-400">
                          No ambiguous fork words detected.
                        </p>
                      )}
                    </section>

                    {/* Review — Hairline Rows (No Nested Box Soup) */}
                    <section className={`${GLASS_CARD} p-5`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-sm font-semibold text-white">Review</h2>
                        <span className="text-xs text-zinc-400">
                          {reducedMode ? 'Rules only' : 'Rules + model'}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1 rounded-xl border border-white/[0.06] bg-[#050507]/70 p-1">
                        {(['all', 'confirmed', 'unclear', 'missing'] as FilterTab[]).map((tab) => {
                          const active = filter === tab;
                          return (
                            <button
                              key={tab}
                              type="button"
                              onClick={() => setFilter(tab)}
                              aria-pressed={active}
                              className={`relative rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200 ${
                                active ? 'text-zinc-950' : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="review-filter-pill"
                                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                                  className="absolute inset-0 rounded-lg bg-white"
                                />
                              )}
                              <span className="relative z-10">
                                {tab} ({counts[tab]})
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-2 max-h-[420px] divide-y divide-white/[0.06] overflow-y-auto pr-1">
                        {visibleItems.map((i) => {
                          const isVagueFork =
                            i.status === 'unclear' && TAXONOMY[i.decision].vague?.test(i.quote?.text ?? '');
                          const replyAnswer = answers[i.id];
                          const isSelected = selectedDecision === i.decision;
                          const isDowngraded = i.reason.startsWith('Downgraded by verifier');

                          return (
                            <div
                              key={i.id}
                              onClick={() => setSelectedDecision(i.decision)}
                              className={`py-3 transition-colors ${
                                isSelected ? 'bg-white/[0.04] px-2.5 -mx-2.5 rounded-lg' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                  <span
                                    aria-hidden="true"
                                    className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[i.status]}`}
                                  />
                                  <span className="truncate text-sm font-medium text-white">
                                    {TAXONOMY[i.decision].label}
                                  </span>
                                  <span className={`text-[11px] capitalize ${STATUS_TEXT[i.status]}`}>
                                    {i.status}
                                  </span>
                                </div>

                                {i.quote && !replyAnswer && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggle(i.id);
                                    }}
                                    className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200 ${
                                      i.status === 'confirmed'
                                        ? 'border border-white/10 bg-white/[0.04] text-zinc-300 hover:text-white'
                                        : 'bg-white text-zinc-950 hover:bg-zinc-200'
                                    }`}
                                  >
                                    {i.status === 'confirmed' ? 'Demote' : 'Confirm'}
                                  </button>
                                )}
                              </div>

                              {i.quote && !replyAnswer && (
                                <p className="mt-1 pl-4 text-xs text-zinc-300">
                                  &ldquo;{i.quote.text}&rdquo;{' '}
                                  <span className="font-mono text-[10px] text-zinc-400">
                                    [{i.quote.start},{i.quote.end}]
                                  </span>
                                </p>
                              )}

                              {replyAnswer && (
                                <p className="mt-1 pl-4 text-xs text-emerald-300">
                                  From reply: &ldquo;{replyAnswer}&rdquo;
                                </p>
                              )}

                              {isVagueFork && (
                                <small className="mt-1 block pl-4 text-xs text-amber-300">
                                  Fork: multiple readings. Ask, don’t pick.
                                </small>
                              )}

                              {(i.source === 'model' || i.source === 'user' || isDowngraded) && (
                                <p className="mt-1 pl-4 text-[11px] text-zinc-400">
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
                  </div>

                  {/* Right Pane: Spacious Tabbed Studio */}
                  <div className={`${GLASS_CARD} p-5 lg:sticky lg:top-20 lg:col-span-7`}>
                    <div
                      role="tablist"
                      aria-label="Brief studio sections"
                      className="mb-5 flex flex-wrap gap-1 rounded-xl border border-white/[0.06] bg-[#050507]/80 p-1"
                    >
                      {studioTabs.map((t) => {
                        const active = studioTab === t.id;
                        return (
                          <button
                            key={t.id}
                            id={`tab-${t.id}`}
                            role="tab"
                            type="button"
                            aria-selected={active}
                            aria-controls={`panel-${t.id}`}
                            onClick={() => setStudioTab(t.id)}
                            className={`relative flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200 ${
                              active ? 'text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="studio-tab-pill"
                                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                                className="absolute inset-0 rounded-lg bg-white"
                              />
                            )}
                            <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
                              <span>{t.label}</span>
                              {t.count !== undefined && (
                                <span
                                  className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                                    active ? 'bg-zinc-900 text-white' : 'bg-white/10 text-zinc-200'
                                  }`}
                                >
                                  {t.count}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <AnimatePresence mode="wait">
                      {studioTab === 'brief' && (
                        <motion.section
                          key="brief"
                          id="panel-brief"
                          role="tabpanel"
                          aria-labelledby="tab-brief"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.15 }}
                        >
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <h2 className="text-sm font-semibold text-white">Brief</h2>
                              {draft !== null && (
                                <span className="text-xs text-zinc-400">(edited)</span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {draft !== null && (
                                <button
                                  type="button"
                                  onClick={() => setDraft(null)}
                                  className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
                                >
                                  Reset
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => copy(markdownExport, 'markdown')}
                                className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
                              >
                                {copiedTarget === 'markdown' ? 'Copied MD' : 'Copy Markdown'}
                              </button>
                              <button
                                type="button"
                                onClick={() => copy(draft ?? generated, 'brief')}
                                className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
                              >
                                {copiedTarget === 'brief' ? 'Copied' : 'Copy brief'}
                              </button>
                            </div>
                          </div>

                          <Editor value={draft ?? generated} onChange={setDraft} />

                          <div className="mt-4 border-t border-white/[0.06] pt-3 text-xs">
                            <div className="flex items-center justify-between text-zinc-300">
                              <span className="font-medium">Deliverables checklist (quoted only)</span>
                              <span className="font-mono text-emerald-300">
                                {deliverableChecklist.length} confirmed
                              </span>
                            </div>
                            {deliverableChecklist.length > 0 ? (
                              <ul className="mt-2 space-y-1 text-zinc-300">
                                {deliverableChecklist.map((d) => (
                                  <li key={d.id} className="flex items-baseline justify-between gap-2">
                                    <span>
                                      [ ] <strong className="text-zinc-100">{TAXONOMY[d.decision].label}:</strong>{' '}
                                      &ldquo;{d.quote?.text ?? answers[d.id]}&rdquo;
                                    </span>
                                    {d.quote && (
                                      <span className="font-mono text-[10px] text-zinc-400">
                                        [{d.quote.start},{d.quote.end}]
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="mt-1 text-zinc-400">
                                No explicit deliverables confirmed yet.
                              </p>
                            )}
                          </div>
                        </motion.section>
                      )}

                      {studioTab === 'questions' && (
                        <motion.section
                          key="questions"
                          id="panel-questions"
                          role="tabpanel"
                          aria-labelledby="tab-questions"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.15 }}
                        >
                          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h2 className="text-sm font-semibold text-white">Questions</h2>
                              <p className="text-xs text-zinc-400">
                                Ranked by how many open decisions each answer unblocks.
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={rankedQuestions.length === 0}
                              onClick={() => copy(questionsText, 'questions')}
                              className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
                            >
                              {copiedTarget === 'questions' ? 'Copied' : 'Copy questions'}
                            </button>
                          </div>

                          {rankedQuestions.length > 0 ? (
                            <ol className="divide-y divide-white/[0.06]">
                              {rankedQuestions.map((q, idx) => {
                                const unblockedLabels = TAXONOMY[q.decision].unblocks
                                  .filter((k) => openSet.has(k))
                                  .map((k) => TAXONOMY[k].label);
                                const safeV4 = questionIsSafe(source, q.question);

                                return (
                                  <li key={q.decision} className="py-3 first:pt-0 last:pb-0 text-sm">
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="flex items-start gap-2.5">
                                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white font-mono text-[11px] font-semibold text-zinc-950">
                                          {idx + 1}
                                        </span>
                                        <span className="font-medium leading-snug text-white">
                                          {q.question}
                                        </span>
                                      </div>
                                      {q.unblocks > 0 && (
                                        <span className="shrink-0 text-xs text-zinc-400">
                                          Unblocks {q.unblocks}
                                        </span>
                                      )}
                                    </div>
                                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 pl-7 text-xs text-zinc-400">
                                      <span>
                                        {unblockedLabels.length > 0
                                          ? unblockedLabels.join(' · ')
                                          : TAXONOMY[q.decision].label}
                                      </span>
                                      {safeV4 && (
                                        <span className="font-mono text-[11px] text-emerald-300">
                                          V4 safe
                                        </span>
                                      )}
                                    </div>
                                  </li>
                                );
                              })}
                            </ol>
                          ) : (
                            <p className="text-xs text-emerald-300">
                              All key decisions confirmed—no open questions left.
                            </p>
                          )}
                        </motion.section>
                      )}

                      {studioTab === 'followup' && (
                        <motion.div
                          key="followup"
                          id="panel-followup"
                          role="tabpanel"
                          aria-labelledby="tab-followup"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.15 }}
                          className="space-y-6"
                        >
                          <section>
                            <h2 className="text-sm font-semibold text-white">Client reply</h2>
                            <p className="mt-0.5 text-xs text-zinc-400">
                              Paste a reply to propose verified upgrades. Nothing merges until approved.
                            </p>
                            <textarea
                              aria-label="Client reply"
                              rows={3}
                              value={reply}
                              onChange={(e) => {
                                setReply(e.target.value);
                                setSearchedReply(false);
                              }}
                              placeholder="e.g. We need it within 10 days, budget $3000."
                              className="mt-3 w-full rounded-xl border border-white/10 bg-[#050507]/70 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-400 transition focus:border-white/25 focus:bg-[#050507] focus:outline-none"
                            />
                            <div className="mt-2.5 flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setProposals(proposeMerge(items, reply));
                                  setSearchedReply(true);
                                }}
                                disabled={!reply.trim()}
                                className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
                              >
                                Find answers
                              </button>
                              {searchedReply && proposals.length === 0 && (
                                <span className="text-xs text-zinc-400">
                                  No new confirmed matches found.
                                </span>
                              )}
                            </div>

                            {proposals.length > 0 && (
                              <div className="mt-3 space-y-2">
                                {proposals.map((p) => {
                                  const matchedSentence = sentenceAt(reply, p.quote.start);
                                  return (
                                    <div
                                      key={p.id}
                                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs"
                                    >
                                      <div className="min-w-0">
                                        <div>
                                          <span className="font-semibold text-emerald-300">
                                            {TAXONOMY[p.decision].label}:
                                          </span>{' '}
                                          <span className="text-zinc-100">&ldquo;{p.quote.text}&rdquo;</span>
                                        </div>
                                        {matchedSentence !== p.quote.text && (
                                          <p className="mt-0.5 text-zinc-300">&ldquo;{matchedSentence}&rdquo;</p>
                                        )}
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAnswers({ ...answers, [p.id]: matchedSentence });
                                          setDraft(null);
                                          setItems(items.map((i) => (i.id === p.id ? p : i)));
                                          setProposals(proposals.filter((x) => x.id !== p.id));
                                        }}
                                        className="shrink-0 rounded-lg bg-emerald-400 px-3 py-1 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
                                      >
                                        Approve
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </section>

                          <div className="border-t border-white/[0.08] pt-5">
                            <DriftCheck items={items} />
                          </div>
                        </motion.div>
                      )}

                      {studioTab === 'history' && (
                        <motion.section
                          key="history"
                          id="panel-history"
                          role="tabpanel"
                          aria-labelledby="tab-history"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.15 }}
                        >
                          <History brief={draft ?? generated} />
                        </motion.section>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  );
}

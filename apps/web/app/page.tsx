'use client';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import {
  KEYS,
  TAXONOMY,
  compose,
  forks,
  rankQuestions,
  type ConfirmedItem,
  type DecisionKey,
  type ReviewItem,
} from '@briefready/core';
import ForkCards from './components/ForkCards';
import OriginalPanel from './components/OriginalPanel';
import OutputStudio, { type StudioTab } from './components/OutputStudio';
import PromptComposer, { type RequestMode } from './components/PromptComposer';
import ReviewList, { type FilterTab } from './components/ReviewList';
import SilenceMap from './components/SilenceMap';

function ReadinessRing({ confirmed, total }: { confirmed: number; total: number }) {
  const pct = total ? Math.round((confirmed / total) * 100) : 0;
  const r = 11;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;

  return (
    <div className="flex items-center gap-2.5">
      <svg width="28" height="28" viewBox="0 0 28 28" className="-rotate-90" aria-hidden="true">
        <circle cx="14" cy="14" r={r} fill="none" stroke="#e0dbd0" strokeWidth="2.5" />
        <motion.circle
          cx="14"
          cy="14"
          r={r}
          fill="none"
          stroke="#2f736b"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: offset }}
          transition={{ type: 'spring', stiffness: 180, damping: 24 }}
        />
      </svg>
      <div className="leading-tight">
        <div className="text-xs font-semibold text-[#202b33]">{pct}% settled</div>
        <div className="text-[11px] text-[#4e5b66]">
          {confirmed} of {total} decisions
        </div>
      </div>
    </div>
  );
}

export default function Page() {
  const [mode, setMode] = useState<RequestMode>('web');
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
  const [copiedTarget, setCopiedTarget] = useState<'brief' | 'markdown' | 'questions' | 'receipt' | null>(null);

  const hasResults = items.length > 0;

  async function run(nextText = text) {
    if (!nextText.trim()) return;
    setLoading(true);
    setNote('Analysing…');
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        body: JSON.stringify({ text: nextText, privacy }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSource(nextText);
      setItems(data.items);
      setAnswers({});
      setProposals([]);
      setSearchedReply(false);
      setDraft(null);
      setFilter('all');
      setSelectedDecision(null);
      setReducedMode(Boolean(data.reduced));
      setNote(data.reduced ? 'Reduced mode: rules only.' : '');
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nextText));
      setReceipt(Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join(''));
    } catch (e) {
      setNote(`Failed: ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  }

  const resetToStart = () => {
    setItems([]);
    setSource('');
    setNote('');
    setAnswers({});
    setProposals([]);
    setDraft(null);
    setSelectedDecision(null);
  };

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

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#f5f3ee]">
        <header className="sticky top-0 z-30 border-b border-[#e0dbd0] bg-[#f5f3ee]/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 sm:px-8">
            <button
              type="button"
              onClick={resetToStart}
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
            </button>

            {hasResults ? (
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={resetToStart}
                  className="text-xs font-medium text-[#4e5b66] hover:text-[#202b33] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                >
                  New request
                </button>
                <ReadinessRing confirmed={counts.confirmed} total={items.length} />
              </div>
            ) : (
              <span className="text-xs font-medium text-[#4e5b66]">
                {KEYS.length} decisions · Quote-verified
              </span>
            )}
          </div>
        </header>

        <main
          className={`mx-auto max-w-7xl px-5 sm:px-8 ${
            hasResults
              ? 'space-y-6 py-7'
              : 'flex min-h-[calc(100vh-57px)] flex-col items-center justify-center py-12'
          }`}
        >
          <PromptComposer
            hasResults={hasResults}
            mode={mode}
            onModeChange={setMode}
            text={text}
            onTextChange={setText}
            privacy={privacy}
            onPrivacyChange={setPrivacy}
            note={note}
            loading={loading}
            onAnalyse={run}
          />

          <AnimatePresence>
            {hasResults && (
              <motion.div
                key={source}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="w-full space-y-6"
              >
                {lowConfidenceLanguage && (
                  <div
                    role="note"
                    className="rounded-lg border-l-4 border-[#c47f45] bg-[#fcf4ea] px-4 py-3 text-xs text-[#5e340e]"
                  >
                    <strong className="font-semibold">Lower confidence:</strong>{' '}
                    First release targets English—review non-English or mixed-language items manually.
                  </div>
                )}

                <SilenceMap
                  items={items}
                  selectedDecision={selectedDecision}
                  onSelect={inspectDecision}
                />

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                  <div className="space-y-6 lg:col-span-5">
                    <OriginalPanel
                      source={source}
                      items={items}
                      answers={answers}
                      selectedDecision={selectedDecision}
                      onSelectDecision={inspectDecision}
                      receipt={receipt}
                      copiedReceipt={copiedTarget === 'receipt'}
                      onCopyReceipt={() => copy(receipt, 'receipt')}
                    />
                    <ForkCards
                      forkList={forkList}
                      modelUnclearOutsideLexicon={modelUnclearOutsideLexicon}
                    />
                    <ReviewList
                      items={items}
                      visibleItems={visibleItems}
                      counts={counts}
                      filter={filter}
                      onFilterChange={setFilter}
                      reducedMode={reducedMode}
                      selectedDecision={selectedDecision}
                      onSelectDecision={inspectDecision}
                      answers={answers}
                      onToggle={toggle}
                    />
                  </div>

                  <OutputStudio
                    studioTab={studioTab}
                    onTabChange={setStudioTab}
                    confirmedCount={counts.confirmed}
                    source={source}
                    items={items}
                    draft={draft}
                    onDraftChange={setDraft}
                    generated={generated}
                    markdownExport={markdownExport}
                    deliverableChecklist={deliverableChecklist}
                    answers={answers}
                    rankedQuestions={rankedQuestions}
                    questionsText={questionsText}
                    openSet={openSet}
                    reply={reply}
                    onReplyChange={(v) => {
                      setReply(v);
                      setSearchedReply(false);
                    }}
                    searchedReply={searchedReply}
                    onSearchReply={(found) => {
                      setProposals(found);
                      setSearchedReply(true);
                    }}
                    proposals={proposals}
                    onApproveProposal={(p, matchedSentence) => {
                      setAnswers({ ...answers, [p.id]: matchedSentence });
                      setDraft(null);
                      setItems(items.map((i) => (i.id === p.id ? p : i)));
                      setProposals(proposals.filter((x) => x.id !== p.id));
                    }}
                    copiedTarget={copiedTarget}
                    onCopy={copy}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  );
}

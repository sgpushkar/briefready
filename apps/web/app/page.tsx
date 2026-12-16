'use client';
import Link from 'next/link';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KEYS,
  compose,
  computeSha256Hex,
  decodeReplyPacket,
  forks,
  getPack,
  getTaxonomy,
  rankQuestions,
  type ConfirmedItem,
  type DecisionKey,
  type DomainPackId,
  type ReviewItem,
} from '@briefready/core';
import ForkCards from './components/ForkCards';
import OriginalPanel from './components/OriginalPanel';
import OutputStudio, { type DecodedPacketState, type StudioTab } from './components/OutputStudio';
import ProjectsDrawer from './components/ProjectsDrawer';
import PromptComposer, { type RequestMode } from './components/PromptComposer';
import ReviewList, { type FilterTab } from './components/ReviewList';
import SilenceMap from './components/SilenceMap';
import type { AuthUser } from './lib/auth';
import { db, deriveProjectTitle, seedDemoProjectsIfNeeded, type SavedProject } from './lib/db';

const LAST_WORKSPACE_KEY = 'briefready:lastWorkspace';

interface SavedWorkspace {
  mode: DomainPackId;
  source: string;
  items: ReviewItem[];
  receipt: string;
  answers: Record<string, string>;
  forkResolutions: Record<string, string>;
}

function saveWorkspace(ws: SavedWorkspace) {
  try {
    localStorage.setItem(LAST_WORKSPACE_KEY, JSON.stringify(ws));
  } catch {
    // Ignore storage quota or private browsing blocks
  }
}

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
  const [user, setUser] = useState<AuthUser | null>(null);
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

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
  const [decodedPacket, setDecodedPacket] = useState<DecodedPacketState | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [forkResolutions, setForkResolutions] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [studioTab, setStudioTab] = useState<StudioTab>('brief');
  const [selectedDecision, setSelectedDecision] = useState<DecisionKey | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<
    'brief' | 'markdown' | 'questions' | 'receipt' | 'clarify' | 'email' | null
  >(null);

  const hasResults = items.length > 0;
  const taxonomy = getTaxonomy(mode);
  const ownerEmail = user?.email ?? 'guest@local';

  const refreshProjects = useCallback(async (email: string) => {
    try {
      await seedDemoProjectsIfNeeded(email);
      const list = await db.projects.where('ownerEmail').equals(email).sortBy('updatedAt');
      setProjects([...list].reverse());
    } catch {
      setProjects([]);
    }
  }, []);

  useEffect(() => {
    fetch('/api/auth/session')
      .then((r) => r.json())
      .then((data) => {
        const u = (data?.user ?? null) as AuthUser | null;
        setUser(u);
        refreshProjects(u?.email ?? 'guest@local');
      })
      .catch(() => {
        refreshProjects('guest@local');
      });
  }, [refreshProjects]);

  const upsertProject = useCallback(
    async (
      customTitle?: string,
      override?: {
        mode: DomainPackId;
        source: string;
        items: ReviewItem[];
        receipt: string;
        answers: Record<string, string>;
        forkResolutions: Record<string, string>;
      },
    ) => {
      const target = override ?? { mode, source, items, receipt, answers, forkResolutions };
      if (!target.items.length || !target.receipt) return;
      const now = new Date().toISOString();
      const existing = await db.projects
        .where('ownerEmail')
        .equals(ownerEmail)
        .and((p) => p.receipt === target.receipt)
        .first();
      const title = customTitle || existing?.title || deriveProjectTitle(target.source, target.mode);
      if (existing?.id !== undefined) {
        await db.projects.update(existing.id, {
          title,
          mode: target.mode,
          source: target.source,
          items: target.items,
          answers: target.answers,
          forkResolutions: target.forkResolutions,
          updatedAt: now,
        });
      } else {
        await db.projects.add({
          ownerEmail,
          title,
          mode: target.mode,
          source: target.source,
          items: target.items,
          answers: target.answers,
          forkResolutions: target.forkResolutions,
          receipt: target.receipt,
          updatedAt: now,
        });
      }
      await refreshProjects(ownerEmail);
    },
    [mode, source, items, receipt, answers, forkResolutions, ownerEmail, refreshProjects],
  );

  // Restore saved workspace and load verified client reply packet if returning from /clarify
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const packetParam = params.get('replyPacket');
    if (!packetParam) return;

    (async () => {
      try {
        const rawWs = localStorage.getItem(LAST_WORKSPACE_KEY);
        if (!rawWs) return;
        const ws = JSON.parse(rawWs) as SavedWorkspace;
        if (!ws?.items?.length) return;

        setMode(ws.mode ?? 'web');
        setText(ws.source);
        setSource(ws.source);
        setItems(ws.items);
        setReceipt(ws.receipt);
        setAnswers(ws.answers ?? {});
        setForkResolutions(ws.forkResolutions ?? {});
        setReply(packetParam);
        setStudioTab('followup');
        setSearchedReply(true);

        const decoded = await decodeReplyPacket(packetParam);
        if (decoded) {
          setDecodedPacket({
            packet: decoded.packet,
            integrityOk: decoded.integrityOk,
            receiptMatch: decoded.packet.receipt === ws.receipt,
          });
        }
        window.history.replaceState({}, '', '/');
      } catch {
        // Ignore malformed workspace or query params
      }
    })();
  }, []);

  async function run(nextText = text, nextMode = mode) {
    if (!nextText.trim()) return;
    setLoading(true);
    setNote('Analysing…');
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        body: JSON.stringify({ text: nextText, privacy, pack: nextMode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const nextReceipt = await computeSha256Hex(nextText);
      setSource(nextText);
      setItems(data.items);
      setAnswers({});
      setForkResolutions({});
      setProposals([]);
      setDecodedPacket(null);
      setSearchedReply(false);
      setDraft(null);
      setFilter('all');
      setSelectedDecision(null);
      setReducedMode(Boolean(data.reduced));
      setReceipt(nextReceipt);
      setNote(data.reduced ? 'Reduced mode: rules only.' : '');

      const ws: SavedWorkspace = {
        mode: nextMode,
        source: nextText,
        items: data.items,
        receipt: nextReceipt,
        answers: {},
        forkResolutions: {},
      };
      saveWorkspace(ws);
      if (user) {
        await upsertProject(undefined, ws);
      }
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
    setForkResolutions({});
    setProposals([]);
    setDecodedPacket(null);
    setDraft(null);
    setSelectedDecision(null);
  };

  const loadProject = (p: SavedProject) => {
    setMode(p.mode);
    setText(p.source);
    setSource(p.source);
    setItems(p.items);
    setReceipt(p.receipt);
    setAnswers(p.answers ?? {});
    setForkResolutions(p.forkResolutions ?? {});
    setDraft(null);
    setProposals([]);
    setDecodedPacket(null);
    setSelectedDecision(null);
    setFilter('all');
    setStudioTab('brief');
    setDrawerOpen(false);
    saveWorkspace({
      mode: p.mode,
      source: p.source,
      items: p.items,
      receipt: p.receipt,
      answers: p.answers ?? {},
      forkResolutions: p.forkResolutions ?? {},
    });
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    window.location.assign('/login');
  };

  const toggle = (id: string) => {
    setDraft(null);
    const nextItems = items.map((i) =>
      i.id === id
        ? {
            ...i,
            source: 'user' as const,
            status: i.status === 'confirmed' ? ('unclear' as const) : ('confirmed' as const),
          }
        : i,
    );
    setItems(nextItems);
    saveWorkspace({ mode, source, items: nextItems, receipt, answers, forkResolutions });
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
          `${taxonomy[i.decision].label}: ${
            answers[i.id] ? `“${answers[i.id]}” (client reply)` : brief.fields[i.decision]
          }`,
      )
      .join('\n') +
    `\n\nChecklist\n${brief.checklist.map((c) => `[ ] ${c}`).join('\n')}`;

  const openSet = useMemo(
    () => new Set(items.filter((i) => i.status !== 'confirmed').map((i) => i.decision)),
    [items],
  );
  const rankedQuestions = rankQuestions(items, 5, source, mode);
  const questionsText = rankedQuestions.map((q, n) => `${n + 1}. ${q.question}`).join('\n');
  const forkList = source ? forks(source, mode) : [];

  const markdownExport = useMemo(() => {
    const rows = items.map((i) => {
      const value = answers[i.id]
        ? `“${answers[i.id]}” _(client reply)_`
        : brief.fields[i.decision];
      return `- **${taxonomy[i.decision].label}** (${i.status}): ${value}`;
    });
    const checklistMd =
      deliverableChecklist.length > 0
        ? deliverableChecklist.map(
            (i) => `- [ ] **${taxonomy[i.decision].label}**: “${i.quote?.text ?? answers[i.id] ?? ''}”`,
          )
        : ['- [ ] _No confirmed deliverables yet_'];
    const forkRows = Object.entries(forkResolutions).map(
      ([term, reading]) => `- **“${term}”** → ${reading}`,
    );
    const questionsMd =
      rankedQuestions.length > 0
        ? rankedQuestions.map((q, n) => `${n + 1}. ${q.question}`)
        : ['All key decisions confirmed.'];
    return [
      `# Project Brief — ${getPack(mode).label} (BriefReady)`,
      '',
      draft ?? rows.join('\n'),
      '',
      '## Deliverables Checklist',
      ...checklistMd,
      ...(forkRows.length > 0 ? ['', '## Clarified Terms', ...forkRows] : []),
      '',
      '## Follow-up Questions',
      ...questionsMd,
      '',
      `> Original request SHA-256 receipt: \`${receipt}\``,
    ].join('\n');
  }, [items, answers, brief, deliverableChecklist, forkResolutions, rankedQuestions, draft, receipt, taxonomy, mode]);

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

  const unsettledTriad = useMemo(() => {
    const keys: DecisionKey[] = ['budget', 'deadline', 'done'];
    return keys.filter((k) => items.find((i) => i.decision === k)?.status !== 'confirmed');
  }, [items]);

  const copy = (
    s: string,
    target: 'brief' | 'markdown' | 'questions' | 'receipt' | 'clarify' | 'email',
  ) =>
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
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-8">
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

            <div className="flex flex-wrap items-center gap-3">
              {hasResults ? (
                <>
                  <span className="hidden rounded-full border border-[#dfd9ce] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#243b4a] sm:inline">
                    {getPack(mode).label}
                  </span>
                  <button
                    type="button"
                    onClick={resetToStart}
                    className="text-xs font-medium text-[#4e5b66] hover:text-[#202b33] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                  >
                    New request
                  </button>
                  <ReadinessRing confirmed={counts.confirmed} total={items.length} />
                </>
              ) : (
                <span className="hidden text-xs font-medium text-[#4e5b66] sm:inline">
                  {KEYS.length} decisions · Quote-verified
                </span>
              )}

              <Link
                href="/verify-lab"
                className="rounded-lg border border-[#d8d2c6] bg-white px-2.5 py-1.5 text-xs font-medium text-[#243b4a] transition hover:border-[#243b4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
              >
                Verifier Lab
              </Link>

              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="rounded-lg border border-[#d8d2c6] bg-white px-2.5 py-1.5 text-xs font-medium text-[#202b33] transition hover:border-[#243b4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
              >
                Saved briefs ({projects.length})
              </button>

              {user ? (
                <div className="flex items-center gap-2">
                  <span className="hidden rounded-full border border-[#3e8c83]/45 bg-[#eef7f5] px-2.5 py-1 text-[11px] font-semibold text-[#16403a] md:inline">
                    {user.name}
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="text-xs font-medium text-[#4e5b66] underline decoration-[#d0c9bc] underline-offset-2 hover:text-[#202b33]"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <Link
                  href="/login"
                  className="rounded-lg bg-[#243b4a] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1a2c38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </header>

        <ProjectsDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          user={user}
          projects={projects}
          canSaveCurrent={hasResults}
          defaultTitle={source ? deriveProjectTitle(source, mode) : 'New project brief'}
          onSaveCurrent={(title) => upsertProject(title)}
          onLoadProject={loadProject}
          onDeleteProject={async (id) => {
            await db.projects.delete(id);
            await refreshProjects(ownerEmail);
          }}
        />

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
            onNoteChange={setNote}
            loading={loading}
            onAnalyse={run}
            quickBriefs={projects.map((p) => ({ id: p.id, title: p.title, mode: p.mode }))}
            onSelectQuickBrief={(id) => {
              const target = projects.find((p) => p.id === id);
              if (target) loadProject(target);
            }}
          />

          <AnimatePresence>
            {hasResults && (
              <motion.div
                key={`${mode}-${source}`}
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

                <div
                  role="status"
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs ${
                    unsettledTriad.length === 0
                      ? 'border-[#3e8c83]/45 bg-[#eef7f5] text-[#16403a]'
                      : 'border-[#d99a65]/55 bg-[#fcf4ea] text-[#5e340e]'
                  }`}
                >
                  <div>
                    <strong className="font-semibold">
                      {unsettledTriad.length === 0
                        ? 'Low kickoff risk:'
                        : `Quote risk (${unsettledTriad.length} commercial anchor${unsettledTriad.length === 1 ? '' : 's'} unsettled):`}
                    </strong>{' '}
                    {unsettledTriad.length === 0
                      ? 'Budget, deadline, and definition of done are verified.'
                      : unsettledTriad.map((k) => taxonomy[k].label).join(' · ')}
                  </div>
                  {unsettledTriad.length > 0 && (
                    <button
                      type="button"
                      onClick={() => inspectDecision(unsettledTriad[0])}
                      className="font-semibold underline underline-offset-2 hover:text-[#202b33]"
                    >
                      Inspect {taxonomy[unsettledTriad[0]].label}
                    </button>
                  )}
                </div>

                <SilenceMap
                  pack={mode}
                  items={items}
                  selectedDecision={selectedDecision}
                  onSelect={inspectDecision}
                />

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                  <div className="space-y-6 lg:col-span-5">
                    <OriginalPanel
                      pack={mode}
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
                      pack={mode}
                      forkList={forkList}
                      forkResolutions={forkResolutions}
                      onSelectReading={(term, reading) => {
                        const nextForks = { ...forkResolutions };
                        if (!reading) delete nextForks[term];
                        else nextForks[term] = reading;
                        setForkResolutions(nextForks);
                        saveWorkspace({
                          mode,
                          source,
                          items,
                          receipt,
                          answers,
                          forkResolutions: nextForks,
                        });
                      }}
                      modelUnclearOutsideLexicon={modelUnclearOutsideLexicon}
                    />
                    <ReviewList
                      pack={mode}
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
                    pack={mode}
                    receipt={receipt}
                    studioTab={studioTab}
                    onTabChange={setStudioTab}
                    confirmedCount={counts.confirmed}
                    source={source}
                    items={items}
                    forkList={forkList}
                    forkResolutions={forkResolutions}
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
                      const nextAnswers = { ...answers, [p.id]: matchedSentence };
                      const nextItems = items.map((i) => (i.id === p.id ? p : i));
                      setAnswers(nextAnswers);
                      setDraft(null);
                      setItems(nextItems);
                      setProposals(proposals.filter((x) => x.id !== p.id));
                      saveWorkspace({
                        mode,
                        source,
                        items: nextItems,
                        receipt,
                        answers: nextAnswers,
                        forkResolutions,
                      });
                    }}
                    decodedPacket={decodedPacket}
                    onDecodedPacket={setDecodedPacket}
                    onApprovePacketFork={(term, reading) => {
                      const nextForks = { ...forkResolutions, [term]: reading };
                      setForkResolutions(nextForks);
                      saveWorkspace({
                        mode,
                        source,
                        items,
                        receipt,
                        answers,
                        forkResolutions: nextForks,
                      });
                    }}
                    onApprovePacketAnswer={(decision, answer) => {
                      const nextAnswers = { ...answers, [decision]: answer };
                      const nextItems: ReviewItem[] = items.map((i) =>
                        i.decision === decision
                          ? {
                              ...i,
                              status: 'confirmed',
                              source: 'user',
                              reason: 'Confirmed via verified client reply.',
                            }
                          : i,
                      );
                      setAnswers(nextAnswers);
                      setItems(nextItems);
                      setDraft(null);
                      saveWorkspace({
                        mode,
                        source,
                        items: nextItems,
                        receipt,
                        answers: nextAnswers,
                        forkResolutions,
                      });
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

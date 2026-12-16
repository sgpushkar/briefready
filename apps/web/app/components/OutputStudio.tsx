'use client';
import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import {
  decodeReplyPacket,
  encodeClarifyToken,
  getTaxonomy,
  proposeMerge,
  questionIsSafe,
  sentenceAt,
  type ClarifyResponsePacket,
  type ConfirmedItem,
  type DecisionKey,
  type DomainPackId,
  type ForkCard,
  type ReviewItem,
} from '@briefready/core';
import { exportBriefPdf } from '../lib/pdfExport';
import DriftCheck from './DriftCheck';
import Editor from './Editor';
import History from './History';

export type StudioTab = 'brief' | 'questions' | 'followup' | 'history';

export interface DecodedPacketState {
  packet: ClarifyResponsePacket;
  integrityOk: boolean;
  receiptMatch: boolean;
}

export default function OutputStudio({
  pack = 'web',
  receipt,
  studioTab,
  onTabChange,
  confirmedCount,
  source,
  items,
  forkList,
  forkResolutions,
  draft,
  onDraftChange,
  generated,
  markdownExport,
  deliverableChecklist,
  answers,
  rankedQuestions,
  questionsText,
  openSet,
  reply,
  onReplyChange,
  searchedReply,
  onSearchReply,
  proposals,
  onApproveProposal,
  decodedPacket,
  onDecodedPacket,
  onApprovePacketFork,
  onApprovePacketAnswer,
  copiedTarget,
  onCopy,
}: {
  pack?: DomainPackId;
  receipt: string;
  studioTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  confirmedCount: number;
  source: string;
  items: ReviewItem[];
  forkList: ForkCard[];
  forkResolutions: Record<string, string>;
  draft: string | null;
  onDraftChange: (v: string | null) => void;
  generated: string;
  markdownExport: string;
  deliverableChecklist: ReviewItem[];
  answers: Record<string, string>;
  rankedQuestions: Array<{ decision: DecisionKey; question: string; unblocks: number }>;
  questionsText: string;
  openSet: Set<DecisionKey>;
  reply: string;
  onReplyChange: (v: string) => void;
  searchedReply: boolean;
  onSearchReply: (proposals: ConfirmedItem[]) => void;
  proposals: ConfirmedItem[];
  onApproveProposal: (p: ConfirmedItem, matchedSentence: string) => void;
  decodedPacket: DecodedPacketState | null;
  onDecodedPacket: (state: DecodedPacketState | null) => void;
  onApprovePacketFork: (term: string, reading: string) => void;
  onApprovePacketAnswer: (decision: DecisionKey, answer: string) => void;
  copiedTarget: 'brief' | 'markdown' | 'questions' | 'receipt' | 'clarify' | 'email' | null;
  onCopy: (s: string, target: 'brief' | 'markdown' | 'questions' | 'clarify' | 'email') => void;
}) {
  const taxonomy = getTaxonomy(pack);
  const [linkBusy, setLinkBusy] = useState(false);

  const studioTabs: Array<{ id: StudioTab; label: string; count?: number }> = [
    { id: 'brief', label: 'Brief' },
    { id: 'questions', label: 'Questions', count: rankedQuestions.length },
    { id: 'followup', label: 'Reply & Drift' },
    { id: 'history', label: 'History' },
  ];

  async function buildClarifyUrl(): Promise<string> {
    const maskedPreview = source
      .slice(0, 220)
      .replace(/[\w.+-]+@[\w-]+\.[\w.]+|\+?\d[\d -]{8,}\d/g, '[redacted]');
    const token = await encodeClarifyToken({
      v: 1,
      pack,
      receipt,
      createdAt: new Date().toISOString(),
      preview: maskedPreview + (source.length > 220 ? '…' : ''),
      forks: forkList,
      questions: rankedQuestions.map((q) => ({
        decision: q.decision,
        label: taxonomy[q.decision].label,
        question: q.question,
        unblocks: q.unblocks,
      })),
    });
    return `${window.location.origin}/clarify?p=${token}`;
  }

  async function handleShareClarify(openWindow: boolean) {
    setLinkBusy(true);
    try {
      const url = await buildClarifyUrl();
      if (openWindow) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        onCopy(url, 'clarify');
      }
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleCopyEmailDraft() {
    setLinkBusy(true);
    try {
      const url = await buildClarifyUrl();
      const emailBody = [
        'Subject: Quick scope check before we finalize your brief',
        '',
        'Hi,',
        '',
        'Thanks for sending this over. Before we lock timeline and pricing, could you confirm these quick points?',
        '',
        questionsText || 'No additional scope questions.',
        '',
        `You can pick your answers in 60 seconds using this clarification link:\n${url}`,
        '',
        `Ref SHA-256: ${receipt.slice(0, 12)}`,
      ].join('\n');
      onCopy(emailBody, 'email');
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleFindAnswers() {
    const foundPacket = await decodeReplyPacket(reply);
    if (foundPacket) {
      onDecodedPacket({
        packet: foundPacket.packet,
        integrityOk: foundPacket.integrityOk,
        receiptMatch: foundPacket.packet.receipt === receipt,
      });
      onSearchReply(proposeMerge(items, reply, pack));
      return;
    }
    onDecodedPacket(null);
    onSearchReply(proposeMerge(items, reply, pack));
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#dcd6ca] bg-white lg:sticky lg:top-20 lg:col-span-7">
      <div className="bg-[#243b4a] px-5 pt-4 text-white">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#cbd7df]">
            Output Studio
          </span>
          <span className="text-xs text-[#d7e0e6]">
            {confirmedCount} confirmed · {rankedQuestions.length} top questions
          </span>
        </div>

        <div role="tablist" aria-label="Brief studio sections" className="flex flex-wrap gap-6">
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
                onClick={() => onTabChange(t.id)}
                className={`relative pb-3 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  active ? 'font-semibold text-white' : 'font-medium text-[#b9c8d2] hover:text-white'
                }`}
              >
                <span>
                  {t.label}
                  {t.count !== undefined ? ` (${t.count})` : ''}
                </span>
                {active && (
                  <motion.span
                    layoutId="studio-underline"
                    transition={{ type: 'spring', stiffness: 440, damping: 36 }}
                    className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-xs bg-[#d99a65]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-5">
        <AnimatePresence mode="wait">
          {studioTab === 'brief' && (
            <motion.section
              key="brief"
              id="panel-brief"
              role="tabpanel"
              aria-labelledby="tab-brief"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-sm font-semibold text-[#202b33]">Brief</h2>
                  {draft !== null && <span className="text-xs text-[#4e5b66]">(edited)</span>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {draft !== null && (
                    <button
                      type="button"
                      onClick={() => onDraftChange(null)}
                      className="text-xs text-[#4e5b66] underline underline-offset-2 hover:text-[#202b33] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      exportBriefPdf({
                        pack,
                        items,
                        briefLines: draft ?? generated,
                        deliverableChecklist,
                        answers,
                        forkList,
                        forkResolutions,
                        rankedQuestions,
                        receipt,
                      })
                    }
                    className="rounded-lg border border-[#d8d2c6] bg-[#f5f3ee] px-3 py-1.5 text-xs font-medium text-[#202b33] transition hover:border-[#243b4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                  >
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => onCopy(markdownExport, 'markdown')}
                    className="rounded-lg border border-[#d8d2c6] bg-[#f5f3ee] px-3 py-1.5 text-xs font-medium text-[#202b33] transition hover:border-[#243b4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                  >
                    {copiedTarget === 'markdown' ? 'Copied MD' : 'Copy Markdown'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onCopy(draft ?? generated, 'brief')}
                    className="rounded-lg bg-[#2f736b] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#265f58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                  >
                    {copiedTarget === 'brief' ? 'Copied' : 'Copy brief'}
                  </button>
                </div>
              </div>

              <Editor value={draft ?? generated} onChange={onDraftChange} />

              <div className="mt-4 border-t border-[#e8e3d9] pt-3 text-xs">
                <div className="flex items-center justify-between text-[#202b33]">
                  <span className="font-semibold">Deliverables checklist (quoted only)</span>
                  <span className="font-mono font-semibold text-[#1e524b]">
                    {deliverableChecklist.length} confirmed
                  </span>
                </div>
                {deliverableChecklist.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-[#3c4852]">
                    {deliverableChecklist.map((d) => (
                      <li key={d.id} className="flex items-baseline justify-between gap-2">
                        <span>
                          [ ] <strong className="text-[#202b33]">{taxonomy[d.decision].label}:</strong>{' '}
                          &ldquo;{d.quote?.text ?? answers[d.id]}&rdquo;
                        </span>
                        {d.quote && (
                          <span className="font-mono text-[10px] text-[#4e5b66]">
                            [{d.quote.start},{d.quote.end}]
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-[#4e5b66]">No explicit deliverables confirmed yet.</p>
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
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
            >
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#202b33]">Questions</h2>
                  <p className="text-xs text-[#4e5b66]">
                    Ordered by how many open decisions each answer unblocks.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={linkBusy || (rankedQuestions.length === 0 && forkList.length === 0)}
                    onClick={() => handleShareClarify(true)}
                    className="rounded-lg border border-[#d8d2c6] bg-[#f5f3ee] px-3 py-1.5 text-xs font-medium text-[#202b33] transition hover:border-[#243b4a] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                  >
                    Open client form
                  </button>
                  <button
                    type="button"
                    disabled={linkBusy || (rankedQuestions.length === 0 && forkList.length === 0)}
                    onClick={() => handleShareClarify(false)}
                    className="rounded-lg border border-[#d8d2c6] bg-[#f5f3ee] px-3 py-1.5 text-xs font-medium text-[#202b33] transition hover:border-[#243b4a] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                  >
                    {copiedTarget === 'clarify' ? 'Copied link' : 'Share client link'}
                  </button>
                  <button
                    type="button"
                    disabled={linkBusy || (rankedQuestions.length === 0 && forkList.length === 0)}
                    onClick={handleCopyEmailDraft}
                    className="rounded-lg border border-[#d8d2c6] bg-[#f5f3ee] px-3 py-1.5 text-xs font-medium text-[#202b33] transition hover:border-[#243b4a] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                  >
                    {copiedTarget === 'email' ? 'Copied email' : 'Copy client email'}
                  </button>
                  <button
                    type="button"
                    disabled={rankedQuestions.length === 0}
                    onClick={() => onCopy(questionsText, 'questions')}
                    className="rounded-lg bg-[#2f736b] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#265f58] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                  >
                    {copiedTarget === 'questions' ? 'Copied' : 'Copy questions'}
                  </button>
                </div>
              </div>

              {rankedQuestions.length > 0 ? (
                <ol className="divide-y divide-[#ebe6dc]">
                  {rankedQuestions.map((q, idx) => {
                    const unblockedLabels = taxonomy[q.decision].unblocks
                      .filter((k) => openSet.has(k))
                      .map((k) => taxonomy[k].label);
                    const safeV4 = questionIsSafe(source, q.question);

                    return (
                      <li key={q.decision} className="py-3 first:pt-0 last:pb-0 text-sm">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5">
                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#243b4a] font-mono text-[11px] font-semibold text-white">
                              {idx + 1}
                            </span>
                            <span className="font-medium text-[#202b33]">{q.question}</span>
                          </div>
                          {q.unblocks > 0 && (
                            <span className="shrink-0 rounded-full bg-[#fcf4ea] px-2.5 py-0.5 text-[11px] font-semibold text-[#734218]">
                              Unblocks {q.unblocks}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 pl-7 text-xs text-[#4e5b66]">
                          <span>
                            {unblockedLabels.length > 0
                              ? unblockedLabels.join(' · ')
                              : taxonomy[q.decision].label}
                          </span>
                          {safeV4 && (
                            <span className="font-mono text-[11px] text-[#1e524b]">V4 safe</span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="text-xs font-medium text-[#1e524b]">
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
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="space-y-6"
            >
              <section>
                <h2 className="text-sm font-semibold text-[#202b33]">Client reply</h2>
                <p className="mt-0.5 text-xs text-[#4e5b66]">
                  Paste prose or a verified <span className="font-mono">BRIEFREADY_REPLY_V1</span> packet. Nothing merges until approved.
                </p>
                <textarea
                  aria-label="Client reply"
                  rows={3}
                  value={reply}
                  onChange={(e) => onReplyChange(e.target.value)}
                  placeholder="e.g. We need it within 10 days, budget $3000 — or paste a client reply packet."
                  className="mt-2.5 w-full rounded-lg border border-[#e0dbd0] bg-white px-3 py-2 text-sm text-[#202b33] placeholder:text-[#6b7680] transition focus:border-[#243b4a] focus:outline-none"
                />
                <div className="mt-2.5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleFindAnswers}
                    disabled={!reply.trim()}
                    className="rounded-lg bg-[#2f736b] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#265f58] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                  >
                    Find answers
                  </button>
                  {searchedReply &&
                    proposals.length === 0 &&
                    (!decodedPacket ||
                      (decodedPacket.packet.answers.length === 0 &&
                        decodedPacket.packet.forkChoices.length === 0)) && (
                      <span className="text-xs text-[#4e5b66]">No new confirmed matches found.</span>
                    )}
                </div>

                {decodedPacket && (
                  <div className="mt-3 space-y-2 rounded-lg border border-[#3e8c83]/45 bg-[#eef7f5] p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#16403a]">
                        Verified clarification packet
                      </span>
                      <span
                        className={`font-mono text-[11px] ${
                          decodedPacket.integrityOk && decodedPacket.receiptMatch
                            ? 'text-[#1e524b]'
                            : 'text-[#734218]'
                        }`}
                      >
                        {decodedPacket.integrityOk ? 'Checksum valid' : 'Checksum warning'} ·{' '}
                        {decodedPacket.receiptMatch ? 'Receipt matches' : 'Different request'}
                      </span>
                    </div>

                    {decodedPacket.packet.forkChoices.map((fc) => (
                      <div
                        key={`fc-${fc.term}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#d4e7e2] bg-white px-3 py-2"
                      >
                        <div>
                          <span className="font-semibold text-[#734218]">Fork &ldquo;{fc.term}&rdquo;:</span>{' '}
                          <span className="text-[#202b33]">{fc.reading}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onApprovePacketFork(fc.term, fc.reading)}
                          className="rounded-md bg-[#2f736b] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#265f58]"
                        >
                          {forkResolutions[fc.term] === fc.reading ? 'Approved' : 'Approve'}
                        </button>
                      </div>
                    ))}

                    {decodedPacket.packet.answers.map((ans) => (
                      <div
                        key={`ans-${ans.decision}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#d4e7e2] bg-white px-3 py-2"
                      >
                        <div>
                          <span className="font-semibold text-[#1e524b]">{ans.label}:</span>{' '}
                          <span className="font-editorial text-sm text-[#202b33]">
                            &ldquo;{ans.answer}&rdquo;
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onApprovePacketAnswer(ans.decision, ans.answer)}
                          className="rounded-md bg-[#2f736b] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#265f58]"
                        >
                          {answers[ans.decision] === ans.answer ? 'Approved' : 'Approve'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {proposals.length > 0 && (
                  <div className="mt-3 divide-y divide-[#e8e3d9] rounded-lg border border-[#3e8c83]/40 bg-[#eef7f5]">
                    {proposals.map((p) => {
                      const matchedSentence = sentenceAt(reply, p.quote.start);
                      return (
                        <div
                          key={p.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div>
                              <span className="font-semibold text-[#1e524b]">
                                {taxonomy[p.decision].label}:
                              </span>{' '}
                              <span className="font-editorial text-sm text-[#202b33]">
                                &ldquo;{p.quote.text}&rdquo;
                              </span>
                            </div>
                            {matchedSentence !== p.quote.text && (
                              <p className="mt-0.5 text-[#3c4852]">&ldquo;{matchedSentence}&rdquo;</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onApproveProposal(p, matchedSentence)}
                            className="shrink-0 rounded-lg bg-[#2f736b] px-3 py-1 text-xs font-medium text-white transition hover:bg-[#265f58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
                          >
                            Approve
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <div className="border-t border-[#e8e3d9] pt-5">
                <DriftCheck items={items} pack={pack} />
              </div>
            </motion.div>
          )}

          {studioTab === 'history' && (
            <motion.section
              key="history"
              id="panel-history"
              role="tabpanel"
              aria-labelledby="tab-history"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
            >
              <History brief={draft ?? generated} />
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

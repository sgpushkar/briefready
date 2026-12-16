'use client';
import { motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { MAX_INTAKE_CHARS, type DomainPackId } from '@briefready/core';

export type RequestMode = DomainPackId;

const MODE_TABS: Array<{ id: RequestMode; label: string; starter: string }> = [
  { id: 'web', label: 'Web project', starter: 'Build a modern website quickly' },
  {
    id: 'mobile',
    label: 'Mobile app',
    starter: 'Build a simple mobile app with sign up and booking ASAP',
  },
  {
    id: 'design',
    label: 'Design brief',
    starter: 'Need a clean, modern portfolio redesign in Figma within 2 weeks',
  },
];

const STARTER_PILLS: Array<{ label: string; mode: RequestMode; dot: string; text: string }> = [
  {
    label: '5-page cafe website in Next.js within 3 weeks',
    mode: 'web',
    dot: 'bg-[#2f736b]',
    text: 'We need a clean 5-page website with a home page, menu page, and contact form in Next.js within 3 weeks. We will provide text and photos. Budget is $2500 with two rounds of revisions. Reach me at owner@roastcafe.example.',
  },
  {
    label: 'Online store with checkout launched ASAP',
    mode: 'web',
    dot: 'bg-[#c47f45]',
    text: 'Looking for a sleek, scalable online store with checkout and sign up, launched ASAP. Must look premium and simple for our customers.',
  },
  {
    label: 'Mobile app with booking for students',
    mode: 'mobile',
    dot: 'bg-[#243b4a]',
    text: 'Build a simple mobile app for our students with booking and sign up in Flutter. We will send the text and photos before 15 May.',
  },
  {
    label: 'Brand & portfolio redesign in Figma',
    mode: 'design',
    dot: 'bg-[#3e8c83]',
    text: 'Need a minimal brand identity and 6-frame portfolio redesign in Figma with prototype and two rounds of revisions.',
  },
];

export default function PromptComposer({
  hasResults,
  mode,
  onModeChange,
  text,
  onTextChange,
  privacy,
  onPrivacyChange,
  note,
  onNoteChange,
  loading,
  onAnalyse,
  quickBriefs = [],
  onSelectQuickBrief,
}: {
  hasResults: boolean;
  mode: RequestMode;
  onModeChange: (m: RequestMode) => void;
  text: string;
  onTextChange: (s: string) => void;
  privacy: boolean;
  onPrivacyChange: (v: boolean) => void;
  note: string;
  onNoteChange: (s: string) => void;
  loading: boolean;
  onAnalyse: (overrideText?: string, overrideMode?: RequestMode) => void;
  quickBriefs?: Array<{ id?: number; title: string; mode: RequestMode }>;
  onSelectQuickBrief?: (id: number) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsingFile, setParsingFile] = useState(false);
  const [dragging, setDragging] = useState(false);

  async function handleFileUpload(file: File) {
    setParsingFile(true);
    onNoteChange(`Reading ${file.name}…`);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/parse-document', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not read document');
      onTextChange(data.text);
      const meta = [
        data.pages ? `${data.pages}p` : null,
        data.format && data.format !== 'plain' ? data.format : null,
        data.truncated ? 'trimmed to 24k chars' : null,
      ]
        .filter(Boolean)
        .join(' · ');
      onNoteChange(`Loaded ${file.name}${meta ? ` (${meta})` : ''}`);
    } catch (err) {
      onNoteChange(`Failed: ${(err as Error).message}`);
    } finally {
      setParsingFile(false);
    }
  }

  return (
    <motion.section
      layout
      aria-label="Client request composer"
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={hasResults ? 'w-full' : 'w-full max-w-2xl'}
    >
      {hasResults && <h1 className="sr-only">Hear what your client didn’t say.</h1>}

      {!hasResults && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="mb-7 text-center"
        >
          <h1 className="font-editorial text-3xl font-normal tracking-tight text-[#202b33] sm:text-4xl">
            Hear what your client didn’t say.
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm text-[#4e5b66]">
            Paste a request or drop a client PDF/email to surface missing scope, unpack vague words, and draft a quote-verified brief.
          </p>
        </motion.div>
      )}

      {!hasResults && (
        <div className="flex items-end gap-1 pl-3">
          {MODE_TABS.map((t) => {
            const active = mode === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  onModeChange(t.id);
                  onTextChange(t.starter);
                }}
                className={`inline-flex items-center gap-2 rounded-t-xl border border-b-0 px-3.5 py-2 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a] ${
                  active
                    ? 'relative z-10 border-[#dad4c8] bg-white text-[#202b33] shadow-[0_-2px_6px_rgba(32,43,51,0.03)]'
                    : 'border-transparent bg-[#ebe7dd]/75 text-[#4e5b66] hover:bg-[#ebe7dd] hover:text-[#202b33]'
                }`}
              >
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFileUpload(file);
        }}
        className={`border bg-white shadow-[0_10px_32px_rgba(36,59,74,0.06)] transition-colors ${
          dragging ? 'border-[#2f736b] ring-2 ring-[#2f736b]/25' : 'border-[#dad4c8]'
        } ${hasResults ? 'rounded-xl p-4' : 'rounded-2xl rounded-tl-none p-4 sm:p-5'}`}
      >
        <textarea
          aria-label="Client request"
          rows={hasResults ? 2 : 4}
          maxLength={MAX_INTAKE_CHARS}
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              onAnalyse();
            }
          }}
          placeholder="Paste your client's email, chat thread, or drop a .pdf / .docx / .eml / .txt file…"
          className="w-full resize-y border-0 bg-transparent p-1 font-editorial text-base leading-relaxed text-[#202b33] placeholder:font-sans placeholder:text-sm placeholder:text-[#6b7680] focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#efece4] pt-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#4e5b66]">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#3c4852]">
              <input
                type="checkbox"
                checked={privacy}
                onChange={(e) => onPrivacyChange(e.target.checked)}
                className="h-3.5 w-3.5 rounded-xs border-[#c8c1b4] bg-white accent-[#2f736b]"
              />
              <span>Mask emails and phones</span>
            </label>
            <button
              type="button"
              disabled={parsingFile}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd9ce] bg-[#f5f3ee] px-2.5 py-1 text-xs font-medium text-[#202b33] transition hover:border-[#243b4a] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
            >
              <span>{parsingFile ? 'Reading…' : 'Upload PDF / DOCX / Email'}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.eml,.txt,.md,.csv"
              aria-label="Upload PDF, Word document, email, or text document"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
                e.target.value = '';
              }}
            />
            <span className="hidden font-mono text-[11px] text-[#6b7680] sm:inline">
              {text.length}/{MAX_INTAKE_CHARS}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span
              role="status"
              className={`text-xs ${note.startsWith('Failed') ? 'font-medium text-rose-800' : 'text-[#4e5b66]'}`}
            >
              {note}
            </span>
            <button
              type="button"
              onClick={() => onAnalyse()}
              disabled={loading || parsingFile || !text.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2f736b] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#265f58] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
            >
              <span>{loading ? 'Analysing…' : 'Analyse'}</span>
              {!loading && (
                <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="M10 15V5M5 9l5-4 5 4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {!hasResults && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08, duration: 0.25 }}
          className="mt-6 text-center"
        >
          <p className="text-xs font-medium text-[#4e5b66]">
            Not sure where to start? Try these
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
            {STARTER_PILLS.map((pill) => (
              <button
                key={pill.label}
                type="button"
                onClick={() => {
                  onModeChange(pill.mode);
                  onTextChange(pill.text);
                  onAnalyse(pill.text, pill.mode);
                }}
                className="inline-flex items-center gap-2 rounded-full border border-[#dfd9ce] bg-white px-3.5 py-1.5 text-xs font-medium text-[#202b33] transition hover:border-[#243b4a] hover:bg-[#faf9f6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
              >
                <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${pill.dot}`} />
                <span>{pill.label}</span>
              </button>
            ))}
          </div>

          {quickBriefs.length > 0 && onSelectQuickBrief && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-[#4e5b66]">
              <span>Saved briefs:</span>
              {quickBriefs.slice(0, 3).map((qb) =>
                qb.id !== undefined ? (
                  <button
                    key={qb.id}
                    type="button"
                    onClick={() => onSelectQuickBrief(qb.id!)}
                    className="rounded-lg border border-[#dfd9ce] bg-[#faf9f6] px-2.5 py-1 text-xs font-medium text-[#243b4a] transition hover:border-[#243b4a] hover:bg-white"
                  >
                    {qb.title}
                  </button>
                ) : null,
              )}
            </div>
          )}
        </motion.div>
      )}
    </motion.section>
  );
}

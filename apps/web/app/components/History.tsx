'use client';
import { useEffect, useRef, useState } from 'react';
import Dexie, { type EntityTable } from 'dexie';

type Version = { id: number; at: string; brief: string };
const db = new Dexie('briefready') as Dexie & { versions: EntityTable<Version, 'id'> };
db.version(1).stores({ versions: '++id' });

export default function History({ brief }: { brief: string }) {
  const [list, setList] = useState<Version[]>([]);
  const [open, setOpen] = useState<Version | null>(null);
  const [historyNote, setHistoryNote] = useState('');
  const importRef = useRef<HTMLInputElement>(null);
  const load = () => db.versions.reverse().toArray().then(setList);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'briefready-history.json';
    a.click();
    URL.revokeObjectURL(url);
    setHistoryNote('Exported history JSON');
  };

  const importJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as Array<{ at?: string; brief?: string }>;
      if (!Array.isArray(parsed)) throw new Error('Invalid format');
      const rows = parsed
        .filter((x) => typeof x?.brief === 'string')
        .map((x) => ({ at: x.at || new Date().toLocaleString(), brief: x.brief! }));
      await db.versions.bulkAdd(rows as Version[]);
      await load();
      setHistoryNote(`Imported ${rows.length} snapshot${rows.length === 1 ? '' : 's'}`);
    } catch {
      setHistoryNote('Could not import JSON file');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const currentLines = brief.split('\n');
  const openLines = open ? open.brief.split('\n') : [];
  const added = open ? currentLines.filter((l) => !openLines.includes(l)) : [];
  const removed = open ? openLines.filter((l) => !currentLines.includes(l)) : [];

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#202b33]">History (this browser only)</h2>
          <p className="mt-0.5 text-xs text-[#4e5b66]">
            Stored locally in IndexedDB.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => db.versions.add({ at: new Date().toLocaleString(), brief } as Version).then(load)}
            className="rounded-lg bg-[#2f736b] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#265f58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
          >
            Save version
          </button>
          <button
            type="button"
            disabled={list.length === 0}
            onClick={exportJson}
            className="rounded-lg border border-[#d8d2c6] bg-[#f5f3ee] px-2.5 py-1.5 text-xs font-medium text-[#202b33] transition hover:border-[#243b4a] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
          >
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="rounded-lg border border-[#d8d2c6] bg-[#f5f3ee] px-2.5 py-1.5 text-xs font-medium text-[#202b33] transition hover:border-[#243b4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
          >
            Import JSON
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            aria-label="Import history JSON"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importJson(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={list.length === 0}
            onClick={() => db.versions.clear().then(() => { setOpen(null); return load(); })}
            className="text-xs font-medium text-[#4e5b66] underline decoration-[#d0c9bc] underline-offset-2 transition hover:text-rose-800 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
          >
            Wipe all
          </button>
        </div>
      </div>
      {historyNote && <p className="mt-2 text-xs font-medium text-[#1e524b]">{historyNote}</p>}

      {list.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {list.map((v) => {
            const active = open?.id === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setOpen(active ? null : v)}
                aria-pressed={active}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a] ${
                  active
                    ? 'border-[#243b4a] bg-[#243b4a] text-white'
                    : 'border-[#e0dbd0] bg-[#f5f3ee] text-[#202b33] hover:border-[#243b4a]'
                }`}
              >
                Compare {v.at}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-3 border-t border-[#e8e3d9] pt-3 text-xs text-[#4e5b66]">
          No saved snapshots yet. Save a version before editing or merging replies.
        </p>
      )}

      {open && (
        <div className="mt-3 overflow-hidden rounded-lg border border-[#e0dbd0] bg-[#f5f3ee]/60">
          <div className="flex items-center justify-between border-b border-[#e0dbd0] bg-white px-3 py-1.5 text-xs font-medium text-[#202b33]">
            <span>Diff vs {open.at}</span>
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="text-[#4e5b66] underline underline-offset-2 hover:text-[#202b33] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243b4a]"
            >
              Close
            </button>
          </div>
          <div className="max-h-52 overflow-y-auto p-3 font-mono text-xs leading-relaxed">
            {removed.length === 0 && added.length === 0 ? (
              <span className="text-[#4e5b66]">No changes</span>
            ) : (
              <div className="space-y-1">
                {removed.map((l, idx) => (
                  <div key={`r-${idx}`} className="bg-rose-50 px-2 py-0.5 text-rose-900">
                    - {l || '(blank line)'}
                  </div>
                ))}
                {added.map((l, idx) => (
                  <div key={`a-${idx}`} className="bg-[#3e8c83]/15 px-2 py-0.5 text-[#1e524b]">
                    + {l || '(blank line)'}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

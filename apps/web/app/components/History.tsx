'use client';
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import Dexie, { type EntityTable } from 'dexie';

type Version = { id: number; at: string; brief: string };
const db = new Dexie('briefready') as Dexie & { versions: EntityTable<Version, 'id'> };
db.version(1).stores({ versions: '++id' });

export default function History({ brief }: { brief: string }) {
  const [list, setList] = useState<Version[]>([]);
  const [open, setOpen] = useState<Version | null>(null);
  const load = () => db.versions.reverse().toArray().then(setList);

  useEffect(() => {
    load();
  }, []);

  const currentLines = brief.split('\n');
  const openLines = open ? open.brief.split('\n') : [];
  const added = open ? currentLines.filter((l) => !openLines.includes(l)) : [];
  const removed = open ? openLines.filter((l) => !currentLines.includes(l)) : [];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-white">History (this browser only)</h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Saved in IndexedDB on this device.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => db.versions.add({ at: new Date().toLocaleString(), brief } as Version).then(load)}
            className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
          >
            Save version
          </motion.button>
          <button
            type="button"
            disabled={list.length === 0}
            onClick={() => db.versions.clear().then(() => { setOpen(null); return load(); })}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/15 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
          >
            Wipe all
          </button>
        </div>
      </div>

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
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200 ${
                  active
                    ? 'border-white bg-white text-zinc-950'
                    : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/25 hover:text-white'
                }`}
              >
                Compare {v.at}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-3 rounded-xl border border-dashed border-white/10 bg-[#050507]/50 px-3.5 py-3 text-xs text-zinc-400">
          No saved snapshots yet. Save a version before editing or merging replies.
        </p>
      )}

      {open && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-[#050507]/85"
        >
          <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300">
            <span>Diff vs {open.at}</span>
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="text-zinc-400 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-200"
            >
              Close
            </button>
          </div>
          <div className="max-h-52 overflow-y-auto p-3 font-mono text-xs leading-relaxed">
            {removed.length === 0 && added.length === 0 ? (
              <span className="text-zinc-400">No changes</span>
            ) : (
              <div className="space-y-1">
                {removed.map((l, idx) => (
                  <div key={`r-${idx}`} className="rounded bg-rose-500/15 px-2 py-0.5 text-rose-300">
                    - {l || '(blank line)'}
                  </div>
                ))}
                {added.map((l, idx) => (
                  <div key={`a-${idx}`} className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                    + {l || '(blank line)'}
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}

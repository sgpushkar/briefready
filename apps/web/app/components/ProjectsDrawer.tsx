'use client';
import Link from 'next/link';
import { useState } from 'react';
import { getPack } from '@briefready/core';
import type { AuthUser } from '../lib/auth';
import type { SavedProject } from '../lib/db';

export default function ProjectsDrawer({
  open,
  onClose,
  user,
  projects,
  canSaveCurrent,
  defaultTitle,
  onSaveCurrent,
  onLoadProject,
  onDeleteProject,
}: {
  open: boolean;
  onClose: () => void;
  user: AuthUser | null;
  projects: SavedProject[];
  canSaveCurrent: boolean;
  defaultTitle: string;
  onSaveCurrent: (title: string) => void;
  onLoadProject: (p: SavedProject) => void;
  onDeleteProject: (id: number) => void;
}) {
  const [titleInput, setTitleInput] = useState('');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#202b33]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="projects-heading"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-[#f5f3ee] shadow-2xl">
        <div className="flex items-center justify-between bg-[#243b4a] px-5 py-4 text-white">
          <div>
            <h2 id="projects-heading" className="font-editorial text-lg font-normal text-white">
              Saved Briefs
            </h2>
            <p className="text-xs text-[#cbd7df]">
              {user ? `${user.name} (${user.email})` : 'Guest browser workspace'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved briefs"
            className="rounded-lg border border-white/25 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Close
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {!user && (
            <div className="rounded-xl border border-[#d99a65]/50 bg-[#fcf4ea] p-3.5 text-xs text-[#5e340e]">
              <p className="font-semibold">Sign in for demo judge workspaces</p>
              <p className="mt-1">
                Sign in with 1-click Demo Judge access to explore pre-seeded multi-domain briefs and keep account-scoped projects separate.
              </p>
              <Link
                href="/login"
                className="mt-2.5 inline-flex rounded-lg bg-[#2f736b] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#265f58]"
              >
                Open Sign in / Demo Login
              </Link>
            </div>
          )}

          {canSaveCurrent && (
            <div className="rounded-xl border border-[#dcd6ca] bg-white p-4">
              <label
                htmlFor="save-project-title"
                className="block text-xs font-semibold text-[#202b33]"
              >
                Save active brief to {user ? user.name : 'workspace'}
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="save-project-title"
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder={defaultTitle}
                  className="min-w-0 flex-1 rounded-lg border border-[#d8d2c6] bg-[#faf9f6] px-3 py-1.5 text-xs text-[#202b33] focus:border-[#243b4a] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    onSaveCurrent((titleInput || defaultTitle).trim());
                    setTitleInput('');
                  }}
                  className="shrink-0 rounded-lg bg-[#2f736b] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#265f58]"
                >
                  Save
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {projects.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#d8d2c6] bg-white p-4 text-xs text-[#4e5b66]">
                No saved briefs yet for this account. Analyse a request to save or load demo projects.
              </p>
            ) : (
              projects.map((p) => {
                const settled = p.items.filter((i) => i.status === 'confirmed').length;
                return (
                  <article
                    key={p.id ?? p.receipt}
                    className="rounded-xl border border-[#e0dbd0] bg-white p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-[#202b33]">{p.title}</h3>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#4e5b66]">
                          <span className="rounded bg-[#f5f3ee] px-1.5 py-0.5 font-medium text-[#243b4a]">
                            {getPack(p.mode).label}
                          </span>
                          <span className="font-medium text-[#1e524b]">
                            {settled}/{p.items.length} settled
                          </span>
                          <span>{new Date(p.updatedAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs text-[#4e5b66]">{p.source}</p>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onLoadProject(p)}
                        className="rounded-lg bg-[#243b4a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a2c38]"
                      >
                        Open workspace
                      </button>
                      {p.id !== undefined && (
                        <button
                          type="button"
                          onClick={() => onDeleteProject(p.id!)}
                          className="rounded-lg border border-[#e0dbd0] px-2.5 py-1.5 text-xs font-medium text-[#4e5b66] hover:border-rose-300 hover:text-rose-800"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

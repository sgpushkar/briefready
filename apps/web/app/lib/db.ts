import Dexie, { type EntityTable } from 'dexie';
import {
  analyze,
  computeSha256Hex,
  type DomainPackId,
  type ReviewItem,
} from '@briefready/core';

export type Version = { id: number; at: string; brief: string };

export interface SavedProject {
  id?: number;
  ownerEmail: string;
  title: string;
  mode: DomainPackId;
  source: string;
  items: ReviewItem[];
  answers: Record<string, string>;
  forkResolutions: Record<string, string>;
  receipt: string;
  updatedAt: string;
}

class BriefReadyDB extends Dexie {
  versions!: EntityTable<Version, 'id'>;
  projects!: EntityTable<SavedProject, 'id'>;

  constructor() {
    super('briefready');
    this.version(1).stores({ versions: '++id' });
    this.version(2).stores({
      versions: '++id',
      projects: '++id, ownerEmail, receipt, updatedAt',
    });
  }
}

export const db = new BriefReadyDB();

export function deriveProjectTitle(source: string, mode: DomainPackId): string {
  const firstLine = source
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 0 && !l.startsWith('Subject:')) ?? '';
  const cleaned = firstLine.replace(/^Subject:\s*/i, '').trim();
  if (!cleaned) return `Untitled ${mode} brief`;
  return cleaned.length > 54 ? `${cleaned.slice(0, 51)}…` : cleaned;
}

const DEMO_SEEDS: Array<{ title: string; mode: DomainPackId; source: string }> = [
  {
    title: 'Roast Cafe — 5-Page Website',
    mode: 'web',
    source:
      'We need a clean 5-page website with a home page, menu page, and contact form in Next.js within 3 weeks. We will provide text and photos. Budget is $2500 with two rounds of revisions.',
  },
  {
    title: 'CampusBook — Student Mobile MVP',
    mode: 'mobile',
    source:
      'Build a simple mobile app for our students with booking and sign up in Flutter. We will send the text and photos before 15 May.',
  },
  {
    title: 'Atelier — Luxury Brand & UI Redesign',
    mode: 'design',
    source:
      'Need a luxury brand identity and 6-frame portfolio redesign in Figma quickly with complete visual guidelines.',
  },
];

export async function seedDemoProjectsIfNeeded(ownerEmail: string): Promise<void> {
  if (!ownerEmail.endsWith('.demo')) return;
  const existing = await db.projects.where('ownerEmail').equals(ownerEmail).count();
  if (existing > 0) return;

  const now = new Date().toISOString();
  const rows: SavedProject[] = [];
  for (const seed of DEMO_SEEDS) {
    const res = analyze(seed.source, seed.mode);
    const receipt = await computeSha256Hex(seed.source);
    rows.push({
      ownerEmail,
      title: seed.title,
      mode: seed.mode,
      source: seed.source,
      items: res.items,
      answers: {},
      forkResolutions: {},
      receipt,
      updatedAt: now,
    });
  }
  await db.projects.bulkAdd(rows);
}

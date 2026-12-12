import { getPack } from './packs';
import type { DomainPackId } from './types';

export interface ForkCard {
  term: string;
  readings: string[];
  changes: string[];
  question: string;
}

export function forks(text: string, pack: DomainPackId = 'web'): ForkCard[] {
  return getPack(pack).groups.flatMap((g) =>
    g.terms.flatMap((term) => {
      const m = new RegExp(`(?<![\\w-])${term}(?![\\w-])`, 'i').exec(text);
      return m
        ? [{ term: m[0], readings: g.readings, changes: g.changes, question: g.question }]
        : [];
    }),
  );
}

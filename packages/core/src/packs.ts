import webTaxonomyRaw from '../../../data/packs/taxonomy-v1.json';
import webForksRaw from '../../../data/packs/web-v1.json';
import mobilePackRaw from '../../../data/packs/mobile-v1.json';
import designPackRaw from '../../../data/packs/design-v1.json';
import type { DecisionKey, DomainPackId } from './types';

export interface DecisionRule {
  label: string;
  question: string;
  unblocks: DecisionKey[];
  pattern: RegExp;
  vague?: RegExp;
}

export interface ForkGroup {
  terms: string[];
  readings: string[];
  changes: string[];
  question: string;
}

interface RawDecisionRule {
  label: string;
  question: string;
  unblocks: string[];
  pattern: string;
  vague?: string;
}

interface RawPackWithDecisions {
  label?: string;
  decisions: Record<string, RawDecisionRule>;
  groups: Array<{
    terms: string[];
    readings: string[];
    changes?: string[];
    question: string;
  }>;
}

export const KEYS = Object.keys(webTaxonomyRaw) as DecisionKey[];

function compileDecisions(raw: Record<string, RawDecisionRule>): Record<DecisionKey, DecisionRule> {
  return Object.fromEntries(
    KEYS.map((k) => {
      const d = raw[k];
      return [
        k,
        {
          label: d.label,
          question: d.question,
          unblocks: d.unblocks as DecisionKey[],
          pattern: new RegExp(d.pattern, 'i'),
          vague: d.vague ? new RegExp(d.vague, 'i') : undefined,
        },
      ];
    }),
  ) as Record<DecisionKey, DecisionRule>;
}

function compileGroups(
  groups: Array<{ terms: string[]; readings: string[]; changes?: string[]; question: string }>,
): ForkGroup[] {
  return groups.map((g) => ({
    terms: g.terms,
    readings: g.readings,
    changes: g.changes ?? [],
    question: g.question,
  }));
}

export interface CompiledPack {
  id: DomainPackId;
  label: string;
  decisions: Record<DecisionKey, DecisionRule>;
  groups: ForkGroup[];
}

const mobileRaw = mobilePackRaw as RawPackWithDecisions;
const designRaw = designPackRaw as RawPackWithDecisions;

export const PACKS: Record<DomainPackId, CompiledPack> = {
  web: {
    id: 'web',
    label: 'Web project',
    decisions: compileDecisions(webTaxonomyRaw as Record<string, RawDecisionRule>),
    groups: compileGroups(webForksRaw.groups),
  },
  mobile: {
    id: 'mobile',
    label: mobileRaw.label ?? 'Mobile app',
    decisions: compileDecisions(mobileRaw.decisions),
    groups: compileGroups(mobileRaw.groups),
  },
  design: {
    id: 'design',
    label: designRaw.label ?? 'Design brief',
    decisions: compileDecisions(designRaw.decisions),
    groups: compileGroups(designRaw.groups),
  },
};

export const PACK_IDS = ['web', 'mobile', 'design'] as const;

export function getPack(pack: DomainPackId = 'web'): CompiledPack {
  return PACKS[pack] ?? PACKS.web;
}

export function getTaxonomy(pack: DomainPackId = 'web'): Record<DecisionKey, DecisionRule> {
  return getPack(pack).decisions;
}

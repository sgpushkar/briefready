import pack from '../../../data/packs/taxonomy-v1.json';
import type { DecisionKey } from './types';
interface Decision { label: string; question: string; unblocks: DecisionKey[]; pattern: RegExp; vague?: RegExp }
export const KEYS = Object.keys(pack) as DecisionKey[];
export const TAXONOMY = Object.fromEntries(KEYS.map((k) => {
  const d: { label: string; question: string; unblocks: string[]; pattern: string; vague?: string } = pack[k];
  return [k, { ...d, unblocks: d.unblocks as DecisionKey[], pattern: new RegExp(d.pattern, 'i'), vague: d.vague ? new RegExp(d.vague, 'i') : undefined }];
})) as Record<DecisionKey, Decision>;

import { KEYS, getTaxonomy } from './packs';
import type { Brief, ConfirmedItem, DecisionKey, DomainPackId, Quote, ReviewItem } from './types';
export * from './types';
export * from './taxonomy';
export * from './intake';
export * from './clarify';
export * from './benchmark';

export function sentenceAt(text: string, at: number): string {
  for (const m of text.matchAll(/(?:[^.!?\n]|[.!?](?=\S))+[.!?]?/g))
    if (at >= m.index! && at < m.index! + m[0].length) return m[0].trim();
  return text;
}

export function extract(text: string, pack: DomainPackId = 'web'): ReviewItem[] {
  const taxonomy = getTaxonomy(pack);
  return KEYS.map((decision): ReviewItem => {
    const { pattern, vague } = taxonomy[decision];
    const base = { id: decision, decision, source: 'rule' as const };
    const hit = pattern.exec(text);
    const m = hit ?? vague?.exec(text);
    if (!m) return { ...base, status: 'missing', reason: 'No rule matched.' };
    const quote = { start: m.index, end: m.index + m[0].length, text: m[0] };
    const line = sentenceAt(text, m.index);
    return hit && !/\b(maybe|might|not sure|possibly|probably|if possible)\b/i.test(line) && !line.endsWith('?')
      ? { ...base, status: 'confirmed', quote, value: m[0], reason: 'Stated in the request.' }
      : { ...base, status: 'unclear', quote, reason: 'Vague, hedged or a question.' };
  });
}

const demote = (i: ReviewItem, status: 'unclear' | 'missing', why: string): ReviewItem => ({
  id: i.id, decision: i.decision, source: i.source, status,
  quote: status === 'unclear' ? i.quote : undefined,
  reason: `Downgraded by verifier: ${why}`,
});

const typedValueSupported = (quoteText: string, value: string): boolean => {
  const qLower = quoteText.toLowerCase();
  const vLower = value.toLowerCase();
  if (!qLower.includes(vLower)) return false;
  // V2: typed tokens (numbers, currencies, time units, months) in value must re-parse from quote
  const typedTokens =
    vLower.match(/\d+|₹|\$|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|days?|weeks?|months?/g) ?? [];
  return typedTokens.every((tok) => qLower.includes(tok));
};

/** V1, V2, V3, V5. Fails closed. */
export function verify(text: string, items: ReviewItem[]): ReviewItem[] {
  return items.map((i) => {
    if (i.status === 'missing') return i.quote || i.value ? demote(i, 'missing', 'missing item carried data') : i;
    const q = i.quote;
    if (!q || !q.text || q.start < 0 || text.slice(q.start, q.end) !== q.text)
      return demote(i, 'missing', 'quote not found at position');
    if (i.value && (i.status !== 'confirmed' || !typedValueSupported(q.text, i.value)))
      return demote(i, 'unclear', 'value not supported by quote');
    return i;
  });
}

/** V4: no numbers or tool names that the request never mentioned. */
export function questionIsSafe(text: string, question: string): boolean {
  const risky =
    question.match(
      /\d+|wordpress|shopify|react native|react|next\.?js|php|webflow|flutter|swift|kotlin|figma|framer|canva/gi,
    ) ?? [];
  return risky.every((t) => text.toLowerCase().includes(t.toLowerCase()));
}

export function compose(text: string, items: ConfirmedItem[]): Brief {
  const fields = Object.fromEntries(KEYS.map((k) => [k, 'To be confirmed'])) as Brief['fields'];
  for (const i of items) fields[i.decision] = sentenceAt(text, i.quote.start);
  const deliverable: DecisionKey[] = ['deliverable_type', 'pages', 'features'];
  return { fields, checklist: items.filter((i) => deliverable.includes(i.decision)).map((i) => i.quote.text) };
}

export function rankQuestions(
  items: ReviewItem[],
  limit = 5,
  sourceText?: string,
  pack: DomainPackId = 'web',
) {
  const taxonomy = getTaxonomy(pack);
  const open = new Set(items.filter((i) => i.status !== 'confirmed').map((i) => i.decision));
  return [...open]
    .map((decision) => ({
      decision,
      question: taxonomy[decision].question,
      unblocks: taxonomy[decision].unblocks.filter((k) => open.has(k)).length,
    }))
    .filter((q) => (sourceText === undefined ? true : questionIsSafe(sourceText, q.question)))
    .sort((a, b) => b.unblocks - a.unblocks)
    .slice(0, limit);
}

/** Proposals only. Quotes point into the reply. */
export function proposeMerge(
  items: ReviewItem[],
  reply: string,
  pack: DomainPackId = 'web',
): ConfirmedItem[] {
  const open = new Set(items.filter((i) => i.status !== 'confirmed').map((i) => i.decision));
  return verify(reply, extract(reply, pack)).filter(
    (i): i is ConfirmedItem => i.status === 'confirmed' && open.has(i.decision),
  );
}

export function analyze(text: string, pack: DomainPackId = 'web') {
  const items = verify(text, extract(text, pack));
  const confirmed = items.filter((i): i is ConfirmedItem => i.status === 'confirmed');
  return { items, brief: compose(text, confirmed), questions: rankQuestions(items, 5, text, pack) };
}

export type DriftVerdict = 'inside' | 'outside' | 'undecided';
export interface DriftResult {
  decision?: DecisionKey;
  label: string;
  verdict: DriftVerdict;
  quote?: Quote;
  reason: string;
}

/** Compare a later client message against the current brief items. */
export function checkDrift(
  currentItems: ReviewItem[],
  message: string,
  pack: DomainPackId = 'web',
): DriftResult[] {
  const taxonomy = getTaxonomy(pack);
  const trimmed = message.trim();
  if (!trimmed) return [];
  const extracted = verify(trimmed, extract(trimmed, pack)).filter((i) => i.status !== 'missing');
  const results: DriftResult[] = extracted.map((item) => {
    const existing = currentItems.find((c) => c.decision === item.decision);
    const label = taxonomy[item.decision].label;
    if (item.status === 'unclear') {
      return {
        decision: item.decision,
        label,
        verdict: 'undecided',
        quote: item.quote,
        reason: 'Phrased vaguely or as a question in the follow-up; clarify before accepting.',
      };
    }
    const existingQuote = existing?.quote?.text.toLowerCase() ?? '';
    const newQuote = item.quote?.text.toLowerCase() ?? '';
    if (existing?.status === 'confirmed' && existingQuote && newQuote && existingQuote.includes(newQuote)) {
      return {
        decision: item.decision,
        label,
        verdict: 'inside',
        quote: item.quote,
        reason: `Already covered by confirmed brief (“${existing.quote!.text}”).`,
      };
    }
    return {
      decision: item.decision,
      label,
      verdict: 'outside',
      quote: item.quote,
      reason:
        existing?.status === 'confirmed'
          ? `Adds or changes confirmed ${label.toLowerCase()} (“${existing.quote?.text ?? ''}”).`
          : `${label} was not settled in the original brief.`,
    };
  });

  if (results.length === 0) {
    return [
      {
        label: 'Unclassified request',
        verdict: trimmed.endsWith('?') ? 'undecided' : 'outside',
        quote: { start: 0, end: trimmed.length, text: trimmed },
        reason: 'Not matched to an existing confirmed brief item. Confirm whether this is in scope.',
      },
    ];
  }
  return results;
}
export * from './forks';

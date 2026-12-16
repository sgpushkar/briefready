import { expect, it } from 'vitest';
import { KEYS, SYNTHETIC_CASES, analyze, forks } from '../packages/core/src';
import webLexicon from '../data/packs/web-v1.json';

it('enforces 0% unsupported-confirmed and 100% quote validity across 40 synthetic cases', () => {
  expect(SYNTHETIC_CASES).toHaveLength(40);
  let missingExpected = 0;
  let missingMatched = 0;
  const durationsMs: number[] = [];

  for (const c of SYNTHETIC_CASES) {
    const start = performance.now();
    const { items } = analyze(c.text);
    durationsMs.push(performance.now() - start);

    const confirmed = items.filter((i) => i.status === 'confirmed');
    expect(confirmed.map((i) => i.decision).sort(), c.text).toEqual([...c.confirmed].sort());

    // V1/V3 check across every item
    for (const item of items) {
      if (item.status === 'missing') {
        expect(item.quote).toBeUndefined();
        expect(item.value).toBeUndefined();
      } else {
        expect(item.quote).toBeDefined();
        expect(c.text.slice(item.quote!.start, item.quote!.end)).toBe(item.quote!.text);
      }
    }

    const expectedPresent = new Set([...c.confirmed, ...(c.unclear ?? [])]);
    const expectedMissing = KEYS.filter((k) => !expectedPresent.has(k));
    missingExpected += expectedMissing.length;
    missingMatched += items.filter((i) => i.status === 'missing' && expectedMissing.includes(i.decision)).length;
  }

  const missingRecall = missingMatched / missingExpected;
  expect(missingRecall).toBeGreaterThanOrEqual(0.85);

  durationsMs.sort((a, b) => a - b);
  const p95 = durationsMs[Math.floor(durationsMs.length * 0.95)];
  expect(p95).toBeLessThan(8000);
});

it('achieves 100% vague-term recall across all curated lexicon terms', () => {
  const allTerms = webLexicon.groups.flatMap((g) => g.terms);
  const detected = allTerms.filter((term) => forks(`We need a ${term} project`).length > 0);
  expect(detected.length / allTerms.length).toBe(1);
});

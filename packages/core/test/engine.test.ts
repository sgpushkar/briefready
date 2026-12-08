import { expect, it } from 'vitest';
import { analyze, checkDrift, forks, proposeMerge, questionIsSafe, rankQuestions, verify } from '../src';
const text = 'Build a modern website quickly';
it('gives 1 confirmed, 2 unclear, 11 missing', () => {
  const n = (s: string) => analyze(text).items.filter((i) => i.status === s).length;
  expect([n('confirmed'), n('unclear'), n('missing')]).toEqual([1, 2, 11]);
});
it('rejects an invented quote (V1) and unsupported typed value (V2)', () => {
  const [outV1] = verify(text, [{ id: 'f', decision: 'features', status: 'confirmed', source: 'model', reason: '', quote: { start: 31, end: 41, text: 'user login' } }]);
  expect(outV1.status).toBe('missing');
  expect(outV1.reason).toContain('Downgraded by verifier');

  const [outV2] = verify(text, [{ id: 'd', decision: 'deadline', status: 'confirmed', source: 'model', value: '2 days', reason: '', quote: { start: 23, end: 30, text: 'quickly' } }]);
  expect(outV2.status).toBe('unclear');
  expect(outV2.value).toBeUndefined();
  expect(outV2.reason).toContain('Downgraded by verifier');
});
it('asks about pages first and checks V4 safety', () => {
  const { items, questions } = analyze(text);
  expect(questions[0].decision).toBe('pages');
  expect(rankQuestions(items, 5, text).length).toBe(5);
  expect(questionIsSafe(text, 'Should we use WordPress or 5 pages?')).toBe(false);
});
it('returns fork cards with competing readings and impact tags', () => {
  const f = forks(text);
  expect(f.map((x) => x.term)).toEqual(['quickly', 'modern']);
  expect(f[0].changes.length).toBe(3);
});
it('proposes answers from a reply', () => {
  expect(proposeMerge(analyze(text).items, 'We need it within 10 days.').map((i) => i.decision)).toEqual(['deadline']);
});
it('flags scope drift against confirmed brief', () => {
  const { items } = analyze(text);
  expect(checkDrift(items, 'Can you also add a blog?')[0].verdict).toBe('undecided');
  expect(checkDrift(items, 'Add a contact form and checkout.')[0].verdict).toBe('outside');
  expect(checkDrift(items, 'This is a website.')[0].verdict).toBe('inside');
});

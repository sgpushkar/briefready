import { expect, it } from 'vitest';
import {
  analyze,
  checkDrift,
  decodeClarifyToken,
  decodeReplyPacket,
  encodeClarifyToken,
  encodeReplyPacket,
  forks,
  getTaxonomy,
  normalizeClientIntake,
  proposeMerge,
  questionIsSafe,
  rankQuestions,
  verify,
} from '../src';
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

it('supports dedicated mobile and design packs dynamically', () => {
  const mobileRes = analyze('Build a simple mobile app for Flutter with push notifications ASAP', 'mobile');
  expect(getTaxonomy('mobile').deliverable_type.label).toBe('App type');
  expect(mobileRes.items.find((i) => i.decision === 'tech')?.status).toBe('confirmed');
  expect(mobileRes.items.find((i) => i.decision === 'features')?.status).toBe('confirmed');
  expect(forks('Build a cross-platform mvp mobile app offline', 'mobile').map((f) => f.term)).toEqual([
    'mvp',
    'offline',
  ]);

  const designRes = analyze('Need a luxury brand identity and 6-frame design in Figma quickly', 'design');
  expect(getTaxonomy('design').deliverable_type.label).toBe('Design scope');
  expect(designRes.items.find((i) => i.decision === 'deliverable_type')?.status).toBe('confirmed');
  expect(forks('Need complete luxury branding', 'design').map((f) => f.term)).toEqual(['luxury', 'complete']);
});

it('normalizes .eml and WhatsApp chat exports into clean intake text', () => {
  const eml = [
    'From: client@example.com',
    'Subject: Website brief',
    'Content-Type: text/plain; charset="utf-8"',
    '',
    'We need a 5-page website within 2 weeks.',
    '> On Mon, Agency wrote:',
    '> Old quoted line to strip.',
  ].join('\n');
  const parsedEmail = normalizeClientIntake(eml, 'request.eml');
  expect(parsedEmail.format).toBe('email');
  expect(parsedEmail.subject).toBe('Website brief');
  expect(parsedEmail.text).toContain('We need a 5-page website');
  expect(parsedEmail.text).not.toContain('Old quoted line');

  const chat = [
    '[12/05/2025, 10:15] Priya: Need an online store with checkout.',
    '[12/05/2025, 10:16] Priya: <Media omitted>',
    '[12/05/2025, 10:17] Priya: Budget $3000.',
  ].join('\n');
  const parsedChat = normalizeClientIntake(chat, 'chat.txt');
  expect(parsedChat.format).toBe('chat');
  expect(parsedChat.text).toBe('Priya: Need an online store with checkout.\nPriya: Budget $3000.');
});

it('signs and verifies /clarify link tokens and reply packets', async () => {
  const token = await encodeClarifyToken({
    v: 1,
    pack: 'design',
    receipt: 'abc123receipt',
    createdAt: '2026-12-12T00:00:00Z',
    preview: 'Need a minimal brand identity',
    forks: forks('Need a minimal brand identity', 'design'),
    questions: [{ decision: 'budget', label: 'Design fee + split', question: 'What is your design budget?', unblocks: 0 }],
  });
  const decoded = await decodeClarifyToken(token);
  expect(decoded?.integrityOk).toBe(true);
  expect(decoded?.payload.pack).toBe('design');

  const packet = await encodeReplyPacket({
    v: 1,
    pack: 'design',
    receipt: 'abc123receipt',
    submittedAt: '2026-12-12T00:05:00Z',
    forkChoices: [{ term: 'minimal', reading: 'Layout density and whitespace' }],
    answers: [{ decision: 'budget', label: 'Design fee + split', answer: '$2000 fixed' }],
  });
  const parsedPacket = await decodeReplyPacket(`Client note:\n${packet}`);
  expect(parsedPacket?.integrityOk).toBe(true);
  expect(parsedPacket?.packet.answers[0].answer).toBe('$2000 fixed');
});

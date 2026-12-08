import { expect, it } from 'vitest';
import { KEYS, analyze, forks, type DecisionKey } from '../packages/core/src';
import webLexicon from '../data/packs/web-v1.json';

/**
 * SYNTHETIC BENCHMARK ONLY (40 cases).
 * Do not report these numbers as real-world Silence Audit results;
 * add consented, anonymised real client requests before publishing field metrics.
 */
const SYNTHETIC_CASES: Array<{ text: string; confirmed: DecisionKey[]; unclear?: DecisionKey[] }> = [
  { text: 'Build a modern website quickly', confirmed: ['deliverable_type'], unclear: ['visual_direction', 'deadline'] },
  { text: 'We need a landing page within 2 weeks.', confirmed: ['deliverable_type', 'deadline'] },
  { text: 'Maybe add payments?', confirmed: [], unclear: ['features'] },
  { text: 'Online store with checkout, budget ₹20000.', confirmed: ['deliverable_type', 'features', 'budget'] },
  { text: 'Build a 5-page portfolio with a home page and contact form.', confirmed: ['deliverable_type', 'pages', 'features'] },
  { text: 'Looking for a web app in React before 15 May.', confirmed: ['deliverable_type', 'tech', 'deadline'] },
  { text: 'Need a dashboard for our students with sign up and search.', confirmed: ['deliverable_type', 'audience', 'features'] },
  { text: 'Mobile app with booking, we will provide text and photos.', confirmed: ['deliverable_type', 'features', 'content'] },
  { text: 'Website with dark theme and two rounds of revisions.', confirmed: ['deliverable_type', 'visual_direction', 'revisions'] },
  { text: 'We already have a domain and hosting on Shopify.', confirmed: ['hosting', 'tech'] },
  { text: 'Final sign-off by Sarah, done when checkout works.', confirmed: ['approver', 'done', 'features'] },
  { text: 'Need post-launch maintenance and a pricing page.', confirmed: ['support', 'pages'] },
  { text: 'Build an online store with cart in Next.js, budget $3,500.', confirmed: ['deliverable_type', 'features', 'tech', 'budget'] },
  { text: 'Create a simple website ASAP for our patients.', confirmed: ['deliverable_type', 'audience'], unclear: ['visual_direction', 'deadline'] },
  { text: 'Need a clean gallery page and about page within 10 days.', confirmed: ['pages', 'deadline'], unclear: ['visual_direction'] },
  { text: 'Build a portfolio in Webflow with brand guidelines and 3 revisions.', confirmed: ['deliverable_type', 'tech', 'visual_direction', 'revisions'] },
  { text: 'Landing page for target audience, we will send the logo and content.', confirmed: ['deliverable_type', 'audience', 'content'] },
  { text: 'Website with admin panel, Rs. 45000, approved by Vikram.', confirmed: ['deliverable_type', 'features', 'budget', 'approver'] },
  { text: 'Possibly add a login later?', confirmed: [], unclear: ['features'] },
  { text: 'Could we launch a cool web app soon?', confirmed: [], unclear: ['visual_direction', 'deliverable_type', 'deadline'] },
  { text: 'Build a menu page in WordPress within 3 weeks.', confirmed: ['pages', 'tech', 'deadline'] },
  { text: 'Dashboard with search, light theme, and after launch support.', confirmed: ['deliverable_type', 'features', 'visual_direction', 'support'] },
  { text: 'Online store with payments by 20 Jun, budget INR 50000.', confirmed: ['deliverable_type', 'features', 'deadline', 'budget'] },
  { text: 'We will write the text; you build the 8-screens mobile app.', confirmed: ['content', 'pages', 'deliverable_type'] },
  { text: 'Website with brand colours, hosting needed, one revision.', confirmed: ['deliverable_type', 'visual_direction', 'hosting', 'revisions'] },
  { text: 'Finished when the contact form sends emails.', confirmed: ['done', 'features'] },
  { text: 'Need an affordable, scalable website.', confirmed: ['deliverable_type'], unclear: [] },
  { text: 'Build a sleek landing page with Figma already ready.', confirmed: ['deliverable_type', 'visual_direction'], unclear: [] },
  { text: 'Web app for our members with login and payments in PHP.', confirmed: ['deliverable_type', 'audience', 'features', 'tech'] },
  { text: 'Portfolio website. Maybe within 4 weeks?', confirmed: ['deliverable_type'], unclear: ['deadline'] },
  { text: '12-page website with home page, about page, and contact page.', confirmed: ['pages', 'deliverable_type'] },
  { text: 'Build an online store, budget $1200, two revisions.', confirmed: ['deliverable_type', 'budget', 'revisions'] },
  { text: 'Need a minimal website urgent.', confirmed: ['deliverable_type'], unclear: ['visual_direction', 'deadline'] },
  { text: 'Sign-off by the founder, maintenance included.', confirmed: ['approver', 'support'] },
  { text: 'Website for our customers, complete when search and booking work.', confirmed: ['deliverable_type', 'audience', 'done', 'features'] },
  { text: 'I will share photos by 5 Apr for the gallery page.', confirmed: ['content', 'deadline', 'pages'] },
  { text: 'Can you make it look premium and fast?', confirmed: [], unclear: ['visual_direction', 'deadline'] },
  { text: 'Landing page in Next.js with domain setup and $900 budget.', confirmed: ['deliverable_type', 'tech', 'hosting', 'budget'] },
  { text: '3-page website for our students, finished when login works.', confirmed: ['pages', 'deliverable_type', 'audience', 'done', 'features'] },
  { text: 'Just an idea right now, nothing decided yet.', confirmed: [] },
];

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

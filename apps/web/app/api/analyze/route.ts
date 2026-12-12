import { z } from 'zod';
import { MAX_INTAKE_CHARS, extract, verify, type ReviewItem } from '@briefready/core';
import { modelExtract } from './provider';

export const dynamic = 'force-dynamic';
export const maxDuration = 10;

const Body = z.object({
  text: z.string().min(1).max(MAX_INTAKE_CHARS),
  privacy: z.boolean(),
  pack: z.enum(['web', 'mobile', 'design']).default('web'),
});
// Same-length masking keeps quote offsets valid
const mask = (s: string) => s.replace(/[\w.+-]+@[\w-]+\.[\w.]+|\+?\d[\d -]{8,}\d/g, (m) => '*'.repeat(m.length));
const hits = new Map<string, number[]>(); // per instance only

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim();
  const recent = (hits.get(ip) ?? []).filter((t) => Date.now() - t < 60_000);
  if (recent.length >= 20) return Response.json({ error: 'Too many requests' }, { status: 429 });
  hits.set(ip, [...recent, Date.now()]);

  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: 'Invalid request' }, { status: 400 });
  const { text, privacy, pack } = body.data;
  let items: ReviewItem[] = extract(text, pack);
  let reduced = false;
  try {
    const found = await modelExtract(privacy ? mask(text) : text, pack);
    items = items.map((item): ReviewItem => {
      const f = item.status === 'missing' && found.find((x) => x.decision === item.decision && x.quote);
      const start = f ? text.indexOf(f.quote) : -1;
      if (!f || start < 0) return item;
      // Model finds are never auto-confirmed
      return { ...item, status: 'unclear', source: 'model', reason: 'Model-detected. Check it.',
        quote: { start, end: start + f.quote.length, text: f.quote } };
    });
  } catch { reduced = true; }
  return Response.json({ items: verify(text, items), reduced, pack });
}

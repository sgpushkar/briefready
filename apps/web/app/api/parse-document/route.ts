import { extractText } from 'unpdf';
import { normalizeClientIntake } from '@briefready/core';

export const dynamic = 'force-dynamic';
export const maxDuration = 15;

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXT = /\.(pdf|eml|txt|md|csv)$/i;

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return Response.json({ error: 'Attach a .pdf, .eml, or .txt file.' }, { status: 400 });
    }
    if (!ALLOWED_EXT.test(file.name)) {
      return Response.json(
        { error: 'Unsupported file type. Use .pdf, .eml, .txt, or .md.' },
        { status: 400 },
      );
    }
    if (file.size === 0) {
      return Response.json({ error: 'File is empty.' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return Response.json({ error: 'File exceeds the 5 MB limit.' }, { status: 413 });
    }

    let rawText = '';
    let pages: number | undefined;
    if (/\.pdf$/i.test(file.name)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const parsed = await extractText(bytes, { mergePages: true });
      rawText = parsed.text ?? '';
      pages = parsed.totalPages;
    } else {
      rawText = await file.text();
    }

    const normalized = normalizeClientIntake(rawText, file.name);
    if (!normalized.text) {
      return Response.json(
        { error: 'No readable text found in the uploaded file.' },
        { status: 422 },
      );
    }

    return Response.json({
      ...normalized,
      filename: file.name,
      pages,
    });
  } catch {
    return Response.json({ error: 'Could not read document contents.' }, { status: 400 });
  }
}

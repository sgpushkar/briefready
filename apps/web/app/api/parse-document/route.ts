import { inflateRawSync } from 'node:zlib';
import { extractText } from 'unpdf';
import { normalizeClientIntake } from '@briefready/core';

export const dynamic = 'force-dynamic';
export const maxDuration = 15;

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXT = /\.(pdf|docx|eml|txt|md|csv)$/i;

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

/**
 * Extract plain text from word/document.xml inside a .docx ZIP container
 * using built-in Node zlib without native addons or external deps.
 */
function extractDocxText(buffer: Buffer): string {
  let offset = 0;
  let xml = '';

  while (offset + 30 <= buffer.length) {
    // ZIP Local File Header signature: 0x04034b50 ("PK\x03\x04")
    if (buffer.readUInt32LE(offset) !== 0x04034b50) break;

    const flags = buffer.readUInt16LE(offset + 6);
    const method = buffer.readUInt16LE(offset + 8);
    let compSize = buffer.readUInt32LE(offset + 18);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const nameEnd = nameStart + nameLen;
    if (nameEnd + extraLen > buffer.length) break;

    const fileName = buffer.toString('utf8', nameStart, nameEnd);
    const dataStart = nameEnd + extraLen;

    // Handle data descriptor (bit 3) by scanning for next PK header if compressed size is 0
    if ((flags & 0x08) !== 0 && compSize === 0) {
      const nextSig = buffer.indexOf(Buffer.from([0x50, 0x4b]), dataStart);
      compSize = nextSig >= dataStart ? nextSig - dataStart : buffer.length - dataStart;
    }

    const dataEnd = dataStart + compSize;
    if (dataEnd > buffer.length) break;

    if (fileName === 'word/document.xml') {
      const slice = buffer.subarray(dataStart, dataEnd);
      if (method === 0) {
        xml = slice.toString('utf8');
      } else if (method === 8) {
        xml = inflateRawSync(slice).toString('utf8');
      }
      break;
    }

    offset = dataEnd;
    if ((flags & 0x08) !== 0 && offset + 12 <= buffer.length) {
      if (buffer.readUInt32LE(offset) === 0x08074b50) offset += 16;
      else offset += 12;
    }
  }

  if (!xml) return '';
  return decodeXmlEntities(
    xml
      .replace(/<w:(br|cr)\b[^>]*\/>/gi, '\n')
      .replace(/<\/w:(p|tr)>/gi, '\n')
      .replace(/<w:tab\b[^>]*\/>/gi, ' ')
      .replace(/<[^>]+>/g, ''),
  );
}

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return Response.json({ error: 'Attach a .pdf, .docx, .eml, or .txt file.' }, { status: 400 });
    }
    if (!ALLOWED_EXT.test(file.name)) {
      return Response.json(
        { error: 'Unsupported file type. Use .pdf, .docx, .eml, .txt, or .md.' },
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
    } else if (/\.docx$/i.test(file.name)) {
      const buf = Buffer.from(await file.arrayBuffer());
      rawText = extractDocxText(buf);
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

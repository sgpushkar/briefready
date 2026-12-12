export const MAX_INTAKE_CHARS = 24_000;

export type IntakeFormat = 'email' | 'chat' | 'document' | 'plain';

export interface NormalizedIntake {
  text: string;
  format: IntakeFormat;
  subject?: string;
  lineCount: number;
  originalLength: number;
  truncated: boolean;
}

function decodeQuotedPrintable(input: string): string {
  const joined = input.replace(/=\r?\n/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < joined.length; i++) {
    if (joined[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(joined.slice(i + 1, i + 3))) {
      bytes.push(parseInt(joined.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const encoded = new TextEncoder().encode(joined[i]);
      for (const b of encoded) bytes.push(b);
    }
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes));
}

function decodeBase64Utf8(input: string): string {
  try {
    const clean = input.replace(/\s+/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return input;
  }
}

function stripHtmlBasic(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"');
}

function extractEmailBody(raw: string): { subject?: string; body: string } {
  const splitIdx = raw.search(/\n\n/);
  const headerBlock = splitIdx >= 0 ? raw.slice(0, splitIdx) : raw;
  let bodyBlock = splitIdx >= 0 ? raw.slice(splitIdx + 2) : '';

  const unfoldedHeaders = headerBlock.replace(/\n[ \t]+/g, ' ');
  const subjectMatch = /^Subject:\s*(.+)$/im.exec(unfoldedHeaders);
  const subject = subjectMatch?.[1]?.trim();

  const boundaryMatch = /boundary="?([^";\n]+)"?/i.exec(unfoldedHeaders);
  const topTransfer = /Content-Transfer-Encoding:\s*([^\s;]+)/i.exec(unfoldedHeaders)?.[1]?.toLowerCase();

  if (boundaryMatch) {
    const boundary = boundaryMatch[1];
    const parts = bodyBlock.split(`--${boundary}`);
    let plainPart = '';
    let htmlPart = '';

    for (const part of parts) {
      if (!part.trim() || part.trim() === '--') continue;
      const partSplit = part.trimStart().search(/\n\n/);
      if (partSplit < 0) continue;
      const pHeaders = part.trimStart().slice(0, partSplit);
      const pBody = part.trimStart().slice(partSplit + 2).replace(/\n--$/, '');
      const encoding = /Content-Transfer-Encoding:\s*([^\s;]+)/i.exec(pHeaders)?.[1]?.toLowerCase();
      const decoded =
        encoding === 'quoted-printable'
          ? decodeQuotedPrintable(pBody)
          : encoding === 'base64'
            ? decodeBase64Utf8(pBody)
            : pBody;

      if (/Content-Type:\s*text\/plain/i.test(pHeaders) && !plainPart) {
        plainPart = decoded;
      } else if (/Content-Type:\s*text\/html/i.test(pHeaders) && !htmlPart) {
        htmlPart = stripHtmlBasic(decoded);
      }
    }
    bodyBlock = plainPart || htmlPart || bodyBlock;
  } else if (topTransfer === 'quoted-printable') {
    bodyBlock = decodeQuotedPrintable(bodyBlock);
  } else if (topTransfer === 'base64') {
    bodyBlock = decodeBase64Utf8(bodyBlock);
  } else if (/Content-Type:\s*text\/html/i.test(unfoldedHeaders)) {
    bodyBlock = stripHtmlBasic(bodyBlock);
  }

  // Drop quoted thread history lines so only the fresh client message stays verified
  const cleanedLines = bodyBlock
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => {
      const t = line.trim();
      if (t.startsWith('>')) return false;
      if (/^On .+ wrote:$/i.test(t)) return false;
      if (/^-{2,}\s*Original Message\s*-{2,}$/i.test(t)) return false;
      return true;
    });

  return { subject, body: cleanedLines.join('\n').trim() };
}

function normalizeChatThread(raw: string): { isChat: boolean; text: string } {
  const bracketed = /^\[[^\]]+\]\s*([^:\n]+):\s*(.*)$/;
  const hyphenated = /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4},\s*[^-\n]+-\s*([^:\n]+):\s*(.*)$/;
  const lines = raw.split('\n');
  let matched = 0;

  const normalized = lines.flatMap((line) => {
    const trimmed = line.trim();
    if (/^(<Media omitted>|image omitted|document omitted|video omitted)$/i.test(trimmed)) {
      matched++;
      return [];
    }
    const m1 = bracketed.exec(trimmed);
    const m2 = m1 ? null : hyphenated.exec(trimmed);
    const m = m1 ?? m2;
    if (m) {
      matched++;
      const msg = m[2].trim();
      if (/^(<Media omitted>|image omitted|document omitted|video omitted)$/i.test(msg)) {
        return [];
      }
      return [`${m[1].trim()}: ${msg}`];
    }
    return [line];
  });

  return { isChat: matched >= 2, text: normalized.join('\n') };
}

/**
 * Normalize raw client emails (.eml), chat exports, or extracted document text
 * into clean UTF-8 text bounded to MAX_INTAKE_CHARS while preserving readability.
 */
export function normalizeClientIntake(raw: string, filename = ''): NormalizedIntake {
  const unified = raw.replace(/\r\n?/g, '\n').replace(/\u0000/g, '');
  const lowerName = filename.toLowerCase();
  const looksLikeEmail =
    lowerName.endsWith('.eml') ||
    (/^(From|Subject|MIME-Version|Return-Path):/im.test(unified.slice(0, 1200)) &&
      unified.includes('\n\n'));

  let format: IntakeFormat = lowerName.endsWith('.pdf') ? 'document' : 'plain';
  let subject: string | undefined;
  let working = unified;

  if (looksLikeEmail) {
    format = 'email';
    const parsed = extractEmailBody(unified);
    subject = parsed.subject;
    working = [subject ? `Subject: ${subject}` : '', parsed.body].filter(Boolean).join('\n\n');
  } else {
    const chat = normalizeChatThread(unified);
    if (chat.isChat) {
      format = 'chat';
      working = chat.text;
    }
  }

  const collapsed = working
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const originalLength = collapsed.length;
  const truncated = originalLength > MAX_INTAKE_CHARS;
  const text = truncated ? collapsed.slice(0, MAX_INTAKE_CHARS).trimEnd() : collapsed;

  return {
    text,
    format,
    subject,
    lineCount: text ? text.split('\n').length : 0,
    originalLength,
    truncated,
  };
}

import type { ForkCard } from './forks';
import type { DecisionKey, DomainPackId } from './types';

export interface ClarifyQuestion {
  decision: DecisionKey;
  label: string;
  question: string;
  unblocks: number;
}

export interface ClarifyPayload {
  v: 1;
  pack: DomainPackId;
  receipt: string;
  createdAt: string;
  preview: string;
  forks: ForkCard[];
  questions: ClarifyQuestion[];
}

export interface ClarifyResponsePacket {
  v: 1;
  pack: DomainPackId;
  receipt: string;
  submittedAt: string;
  forkChoices: Array<{ term: string; reading: string }>;
  answers: Array<{ decision: DecisionKey; label: string; answer: string }>;
  signature?: string;
}

export const REPLY_PACKET_PREFIX = 'BRIEFREADY_REPLY_V1:';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64u: string): string {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export async function computeSha256Hex(text: string): Promise<string> {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function encodeClarifyToken(payload: ClarifyPayload): Promise<string> {
  const json = JSON.stringify(payload);
  const sig = (await computeSha256Hex(json)).slice(0, 16);
  return toBase64Url(JSON.stringify({ d: payload, sig }));
}

export async function decodeClarifyToken(
  token: string,
): Promise<{ payload: ClarifyPayload; integrityOk: boolean } | null> {
  try {
    const parsed = JSON.parse(fromBase64Url(token.trim())) as { d?: ClarifyPayload; sig?: string };
    if (!parsed?.d || parsed.d.v !== 1 || !parsed.d.receipt) return null;
    const expected = (await computeSha256Hex(JSON.stringify(parsed.d))).slice(0, 16);
    return {
      payload: parsed.d,
      integrityOk: parsed.sig === expected,
    };
  } catch {
    return null;
  }
}

export async function encodeReplyPacket(
  packet: Omit<ClarifyResponsePacket, 'signature'>,
): Promise<string> {
  const signature = (await computeSha256Hex(JSON.stringify(packet))).slice(0, 20);
  const full: ClarifyResponsePacket = { ...packet, signature };
  return `${REPLY_PACKET_PREFIX}${toBase64Url(JSON.stringify(full))}`;
}

export async function decodeReplyPacket(
  rawText: string,
): Promise<{ packet: ClarifyResponsePacket; integrityOk: boolean } | null> {
  const m = /BRIEFREADY_REPLY_V1:([A-Za-z0-9_-]+)/.exec(rawText);
  if (!m) return null;
  try {
    const packet = JSON.parse(fromBase64Url(m[1])) as ClarifyResponsePacket;
    if (!packet || packet.v !== 1 || !packet.receipt) return null;
    const { signature, ...unsigned } = packet;
    const expected = (await computeSha256Hex(JSON.stringify(unsigned))).slice(0, 20);
    return {
      packet,
      integrityOk: signature === expected,
    };
  } catch {
    return null;
  }
}

export function formatReplySummary(packet: ClarifyResponsePacket): string {
  const parts: string[] = [];
  for (const fc of packet.forkChoices) {
    if (fc.reading.trim()) parts.push(`For "${fc.term}", we mean: ${fc.reading.trim()}.`);
  }
  for (const ans of packet.answers) {
    if (ans.answer.trim()) parts.push(`${ans.label}: ${ans.answer.trim()}`);
  }
  return parts.join('\n');
}

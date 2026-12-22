import type { Envelope, TreePayload } from '../types/tree';

const treeIdPattern = /^[A-Za-z0-9_-]{16,32}$/;
export const MAX_AMOUNT = 100_000_000;
export const DENOMINATIONS = [10_000, 20_000, 50_000, 100_000, 200_000, 500_000] as const;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isTreeId(value: string): boolean {
  return treeIdPattern.test(value);
}

export function sanitizeText(value: string, max: number): string {
  return Array.from(value.trim())
    .filter(character => {
      const code = character.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('')
    .slice(0, max);
}

export function parseAmount(raw: string): number {
  const value = Math.round(Number(raw));
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_AMOUNT, Math.max(0, value));
}

export function validateEnvelope(envelope: Envelope): string[] {
  const errors: string[] = [];
  if (!sanitizeText(envelope.label, 50)) errors.push('label');
  if (!Number.isInteger(envelope.amount) || envelope.amount < 0 || envelope.amount > MAX_AMOUNT) errors.push('amount');
  if (envelope.wish.length > 140) errors.push('wish');
  return errors;
}

export function validateDraft(draft: { title: string; senderName: string; hideAmountsBeforeOpen: boolean; envelopes: Envelope[] }): string[] {
  const errors: string[] = [];
  if (!sanitizeText(draft.title, 80)) errors.push('title');
  if (draft.senderName.length > 60) errors.push('senderName');
  if (draft.envelopes.length < 1 || draft.envelopes.length > 30) errors.push('count');
  draft.envelopes.forEach((envelope, index) => validateEnvelope(envelope).forEach(error => errors.push(`${error}:${index}`)));
  return errors;
}

export function randomDenominations(count: number, random: () => number = Math.random): number[] {
  return Array.from({ length: count }, () => DENOMINATIONS[Math.floor(random() * DENOMINATIONS.length)] ?? 10_000);
}

export function randomVndSplit(total: number, count: number, random: () => number = Math.random): number[] {
  const denominations = randomDenominations(count, random);
  const sum = denominations.reduce((acc, value) => acc + value, 0) || 1;
  return denominations.map(value => Math.min(MAX_AMOUNT, Math.max(0, Math.round((value / sum) * total / 1000) * 1000)));
}

export function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} đ`;
}

export function receiptCode(treeId: string, envelopeId: string, openedAt: number): string {
  const seed = `${treeId}:${envelopeId}:${openedAt}`;
  let hash = 2166136261;
  for (const character of seed) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(-6);
}

export function parseTreePayload(value: unknown): TreePayload | null {
  if (!isRecord(value) || !isRecord(value.meta) || !isRecord(value.envelopes)) return null;
  const meta = value.meta;
  if (typeof meta.title !== 'string' || typeof meta.senderName !== 'string' || typeof meta.ownerDeviceId !== 'string' || typeof meta.createdAt !== 'number' || typeof meta.envelopeCount !== 'number' || typeof meta.totalAmount !== 'number' || typeof meta.hideAmountsBeforeOpen !== 'boolean') return null;
  const envelopes: Record<string, Envelope> = {};
  for (const [key, raw] of Object.entries(value.envelopes)) {
    if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.label !== 'string' || typeof raw.amount !== 'number' || typeof raw.wish !== 'string' || typeof raw.order !== 'number') return null;
    envelopes[key] = { id: raw.id, label: sanitizeText(raw.label, 50), amount: raw.amount, wish: sanitizeText(raw.wish, 140), order: raw.order };
  }
  const count = Object.keys(envelopes).length;
  if (count < 1 || count > 30) return null;
  const claims: NonNullable<TreePayload['claims']> = {};
  if (isRecord(value.claims)) {
    for (const [key, raw] of Object.entries(value.claims)) {
      if (isRecord(raw) && typeof raw.openedAt === 'number' && typeof raw.claimedByDevice === 'string') claims[key] = { openedAt: raw.openedAt, claimedByDevice: raw.claimedByDevice };
    }
  }
  return {
    meta: { title: sanitizeText(meta.title, 80), senderName: sanitizeText(meta.senderName, 60), ownerDeviceId: meta.ownerDeviceId, createdAt: meta.createdAt, envelopeCount: meta.envelopeCount, totalAmount: meta.totalAmount, hideAmountsBeforeOpen: meta.hideAmountsBeforeOpen },
    envelopes,
    claims,
  };
}



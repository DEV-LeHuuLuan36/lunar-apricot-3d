import type { Draft, Envelope } from '../types/tree';

export const MAX_ENVELOPES = 20;
export const MIN_ENVELOPES = 1;
export const DEFAULT_AMOUNT = 50_000;

export function createEnvelope(index: number): Envelope {
  return {
    id: `env_${index}`,
    label: `Bao lì xì ${index + 1}`,
    amount: DEFAULT_AMOUNT,
    wish: '',
    order: index,
  };
}

export function createDraft(): Draft {
  return {
    title: 'Xuân an lành',
    senderName: '',
    hideAmountsBeforeOpen: true,
    envelopes: [createEnvelope(0)],
  };
}

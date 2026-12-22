import type { Draft, Envelope } from '../types/tree';
import { draftStore } from './draftStore';
import { createEnvelope, MAX_ENVELOPES, MIN_ENVELOPES } from './draftFactory';
import { randomDenominations, randomVndSplit, sanitizeText } from './validators';
import { shuffleOrder } from './shuffle';

export type StoreListener = (state: Draft) => void;

export class AppStore {
  private state: Draft;
  private readonly listeners = new Set<StoreListener>();

  constructor(initial: Draft) {
    this.state = structuredClone(initial);
  }

  get snapshot(): Draft {
    return structuredClone(this.state);
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setTitle(value: string): void {
    this.update({ ...this.state, title: sanitizeText(value, 80) });
  }

  setSender(value: string): void {
    this.update({ ...this.state, senderName: sanitizeText(value, 60) });
  }

  setHideAmounts(value: boolean): void {
    this.update({ ...this.state, hideAmountsBeforeOpen: value });
  }

  addEnvelope(): boolean {
    if (this.state.envelopes.length >= MAX_ENVELOPES) return false;
    const index = this.state.envelopes.length;
    this.update({ ...this.state, envelopes: [...this.state.envelopes, createEnvelope(index)] });
    return true;
  }

  removeEnvelope(index: number): boolean {
    if (this.state.envelopes.length <= MIN_ENVELOPES || index < 0 || index >= this.state.envelopes.length) return false;
    const envelopes = this.state.envelopes.filter((_, current) => current !== index).map((envelope, order) => ({ ...envelope, id: `env_${order}`, order }));
    this.update({ ...this.state, envelopes });
    return true;
  }

  updateEnvelope(index: number, patch: Partial<Pick<Envelope, 'label' | 'amount' | 'wish'>>): void {
    const target = this.state.envelopes[index];
    if (!target) return;
    const next: Envelope = {
      ...target,
      label: patch.label === undefined ? target.label : sanitizeText(patch.label, 50),
      amount: patch.amount === undefined ? target.amount : Math.max(0, Math.min(100_000_000, Math.round(patch.amount))),
      wish: patch.wish === undefined ? target.wish : sanitizeText(patch.wish, 140),
    };
    this.update({ ...this.state, envelopes: this.state.envelopes.map((envelope, current) => current === index ? next : envelope) });
  }

  shuffle(): void {
    const envelopes = shuffleOrder(this.state.envelopes).map((envelope, order) => ({ ...envelope, order }));
    this.update({ ...this.state, envelopes });
  }

  randomize(): void {
    const total = this.state.envelopes.reduce((sum, envelope) => sum + envelope.amount, 0);
    const amounts = total > 0
      ? randomVndSplit(total, this.state.envelopes.length)
      : randomDenominations(this.state.envelopes.length);
    this.update({
      ...this.state,
      envelopes: this.state.envelopes.map((envelope, index) => ({ ...envelope, amount: amounts[index] ?? 0 })),
    });
  }

  replace(draft: Draft): void {
    this.update(structuredClone(draft));
  }

  private update(next: Draft): void {
    this.state = next;
    draftStore.save(next);
    const snapshot = this.snapshot;
    this.listeners.forEach(listener => listener(snapshot));
  }
}

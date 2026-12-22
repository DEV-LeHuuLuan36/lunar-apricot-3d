import { beforeEach, describe, expect, it } from 'vitest';
import { draftStore } from '../../src/state/draftStore';
const draft = { title: 'Xuân', senderName: 'Lan', hideAmountsBeforeOpen: false, envelopes: [{ id: 'env_0', label: 'Lộc', amount: 10000, wish: '', order: 0 }] };
describe('commit-only draft store', () => { beforeEach(() => localStorage.clear()); it('persists only when save is explicitly called', () => { expect(draftStore.load()).toBeNull(); draftStore.save(draft); expect(draftStore.load()).toEqual(draft); }); });


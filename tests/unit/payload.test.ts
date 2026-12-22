import { describe, expect, it } from 'vitest';
import { parseTreePayload } from '../../src/state/validators';
const valid = { meta: { title: 'Xuân\u0007', senderName: 'Lan', ownerDeviceId: 'abcdefghijklmnopqrstuvwx', createdAt: 1, envelopeCount: 1, totalAmount: 10000, hideAmountsBeforeOpen: false }, envelopes: { env_0: { id: 'env_0', label: 'Lộc', amount: 10000, wish: 'An', order: 0 } }, claims: { env_0: { openedAt: 2, claimedByDevice: 'abcdefghijklmnopqrstuvwx' } } };
describe('Firebase payload parsing', () => {
 it('sanitizes control characters and keeps valid claims', () => { const parsed = parseTreePayload(valid); expect(parsed?.meta.title).toBe('Xuân'); expect(parsed?.claims?.env_0?.openedAt).toBe(2); });
 it('rejects payloads with the wrong shape instead of rendering them', () => { expect(parseTreePayload({ meta: { title: 1 }, envelopes: {} })).toBeNull(); expect(parseTreePayload(null)).toBeNull(); });
 it('rejects envelope counts outside 1-30', () => { expect(parseTreePayload({ ...valid, envelopes: {} })).toBeNull(); });
});

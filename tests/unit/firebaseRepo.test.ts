import { describe, expect, it } from 'vitest';
import { MockTreeRepository } from '../../src/services/treeRepository';
const tree = { meta: { title: 'Xuân', senderName: '', ownerDeviceId: '0123456789abcdef', createdAt: 1, envelopeCount: 1, totalAmount: 0, hideAmountsBeforeOpen: false }, envelopes: { env_0: { id: 'env_0', label: 'Lộc', amount: 0, wish: '', order: 0 } } };
describe('mock tree repository', () => {
 it('allows exactly one claim per envelope', async () => { const repository = new MockTreeRepository(); await repository.publish('abcdefghijklmnop', tree, 'device'); expect(await repository.claim('abcdefghijklmnop', 'env_0', 'device')).toMatchObject({ kind: 'claimed' }); expect(await repository.claim('abcdefghijklmnop', 'env_0', 'other')).toMatchObject({ kind: 'conflict' }); });
 it('lists trees for the owning device only', async () => { const repository = new MockTreeRepository(); await repository.publish('abcdefghijklmnop', tree, 'device'); expect(await repository.listDeviceTrees('device')).toHaveLength(1); expect(await repository.listDeviceTrees('other')).toEqual([]); });
});


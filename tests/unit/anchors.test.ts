import { describe, expect, it } from 'vitest';
import { distributeAnchors } from '../../src/scene/anchors';
describe('envelope anchor distribution', () => {
 it('creates one distinct anchor per envelope for the full 1-30 range', () => { for (let count = 1; count <= 30; count++) { const anchors = distributeAnchors(count); expect(anchors).toHaveLength(count); const keys = new Set(anchors.map(a => `${a.x.toFixed(3)},${a.y.toFixed(3)},${a.z.toFixed(3)}`)); expect(keys.size).toBe(count); } });
 it('rejects counts outside 1-30', () => { expect(() => distributeAnchors(0)).toThrow(RangeError); expect(() => distributeAnchors(31)).toThrow(RangeError); });
});

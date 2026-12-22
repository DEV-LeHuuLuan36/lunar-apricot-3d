import { describe, expect, it } from 'vitest';
import { shuffleOrder } from '../../src/state/shuffle';

describe('shuffleOrder', () => {
  it('keeps every item while changing the order for a non-trivial input', () => {
    const input = [0, 1, 2, 3, 4, 5];
    const shuffled = shuffleOrder(input, () => 0);
    expect([...shuffled].sort()).toEqual(input);
    expect(shuffled).not.toEqual(input);
  });
});

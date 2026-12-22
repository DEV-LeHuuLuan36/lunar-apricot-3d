import { describe, expect, it } from 'vitest';
import { DENOMINATIONS, formatVnd, randomDenominations, randomVndSplit, receiptCode } from '../../src/state/validators';

describe('VND helpers', () => {
  it('draws only standard denominations', () => {
    const amounts = randomDenominations(5, () => 0.5);
    expect(amounts).toHaveLength(5);
    amounts.forEach(amount => expect(DENOMINATIONS).toContain(amount));
  });
  it('splits an existing budget into bounded VND amounts', () => {
    const split = randomVndSplit(300_000, 3, () => 0.5);
    expect(split).toHaveLength(3);
    split.forEach(amount => {
      expect(amount).toBeGreaterThanOrEqual(0);
      expect(amount).toBeLessThanOrEqual(100_000_000);
      expect(amount % 1000).toBe(0);
    });
  });
  it('formats VND with dots and a đ suffix', () => {
    expect(formatVnd(50000)).toBe('50.000 đ');
  });
  it('produces a stable 6-character verification code', () => {
    const code = receiptCode('abcdefghijklmnop', 'env_0', 1700000000000);
    expect(code).toMatch(/^[0-9A-Z]{6}$/);
    expect(receiptCode('abcdefghijklmnop', 'env_0', 1700000000000)).toBe(code);
  });
});

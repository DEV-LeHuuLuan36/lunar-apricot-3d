import { describe, expect, it } from 'vitest';
import { randomBase64Url } from '../../src/state/ids';

describe('cryptographic ids', () => {
  it('creates URL-safe tree ids and device ids with expected lengths', () => {
    expect(randomBase64Url(16)).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(randomBase64Url(18)).toMatch(/^[A-Za-z0-9_-]{24}$/);
  });
});

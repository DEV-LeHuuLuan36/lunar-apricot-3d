import { describe, expect, it } from 'vitest';
import { isTreeId, sanitizeText, validateDraft } from '../../src/state/validators';
const valid = { title: 'Xuân', senderName: '', hideAmountsBeforeOpen: false, envelopes: [{ id: 'env_0', label: 'Lì xì', amount: 10000, wish: '', order: 0 }] };
describe('payload validation', () => { it('accepts valid tree ids only', () => { expect(isTreeId('abcdefghijklmnop')).toBe(true); expect(isTreeId('bad')).toBe(false); }); it('sanitizes control characters', () => { expect(sanitizeText(' a\n b ', 10)).toBe('a b'); }); it('validates amount bounds and labels', () => { expect(validateDraft(valid)).toEqual([]); expect(validateDraft({ ...valid, envelopes: [{ ...valid.envelopes[0]!, amount: -1 }] })).toContain('amount:0'); }); });


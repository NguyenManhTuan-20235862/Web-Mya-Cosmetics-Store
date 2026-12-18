import { describe, expect, it } from 'vitest';
import { formatVnd, formatVndDecimal } from '../../apps/web/src/shared/vnd-format.js';

describe('fixed VND display', () => {
  it.each([
    [0, '0 ₫'], ['-0', '0 ₫'], [1234, '1.234 ₫'], [-1234567n, '-1.234.567 ₫'],
    ['999999999999999999', '999.999.999.999.999.999 ₫'],
    [null, '—'], [undefined, '—'], ['', '—'], ['10.5', '—'], [10.5, '—'],
    [Number.MAX_SAFE_INTEGER + 1, '—'],
  ] as const)('formats whole-dong value %s', (value, expected) => {
    expect(formatVnd(value)).toBe(expected);
  });

  it.each([
    ['1234.567890', '1.234,56789 ₫'], ['123456789012.123456', '123.456.789.012,123456 ₫'],
    ['-0.000001', '-0,000001 ₫'], ['-0.000000', '0 ₫'], ['0.1', '0,1 ₫'],
    ['1.000000', '1 ₫'], ['1.0000001', '—'], [null, '—'],
  ] as const)('keeps exact unit price/cost %s', (value, expected) => {
    expect(formatVndDecimal(value)).toBe(expected);
  });

  it('supports columns that already label VND', () => {
    expect(formatVnd(1234567, '')).toBe('1.234.567');
  });
});

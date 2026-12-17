import { describe, expect, it } from 'vitest';
import { unitSchema } from '../../apps/server/src/modules/catalog/units.js';
import { productSchema } from '../../apps/server/src/modules/catalog/service.js';

describe('catalog unit validation', () => {
  it('normalizes whitespace and composed Vietnamese text while preserving display case', () => {
    expect(unitSchema.parse({ name: '  Ho\u0323̂p   Lớn\t' })).toEqual({ name: 'Hộp Lớn' });
  });

  it('rejects blank or oversized names after normalization', () => {
    expect(unitSchema.safeParse({ name: ' \t ' }).success).toBe(false);
    expect(unitSchema.safeParse({ name: 'a'.repeat(101) }).success).toBe(false);
    expect(unitSchema.safeParse({ name: ' ' + 'a'.repeat(100) + ' ' }).success).toBe(true);
  });

  it('requires a base unit UUID when creating an SKU', () => {
    expect(productSchema.safeParse({ sku: ' new-01 ', name: 'Mẫu' }).success).toBe(false);
    expect(productSchema.safeParse({ sku: 'NEW-01', name: 'Mẫu', baseUnitId: 'not-a-uuid' }).success).toBe(false);
    expect(productSchema.parse({ sku: ' new-01 ', name: 'Mẫu', baseUnitId: '571fb2f1-39ee-4790-a25c-d5888fe23dfd' }).sku)
      .toBe('NEW-01');
  });
});

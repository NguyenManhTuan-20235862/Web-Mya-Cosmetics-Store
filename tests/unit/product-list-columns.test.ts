import { describe, expect, it } from 'vitest';
import { productListColumnsSchema } from '../../apps/server/src/modules/catalog/product-list-columns.js';

describe('product list column validation', () => {
  it('preserves the submitted column order', () => {
    expect(productListColumnsSchema.parse({ columns: ['status', 'sku'] })).toEqual({ columns: ['status', 'sku'] });
  });

  it.each([
    { columns: [] },
    { columns: ['sku', 'sku'] },
    { columns: ['saleChannel'] },
    { columns: ['sku'], userId: 'some-account' },
  ])('rejects invalid preferences %j', input => {
    expect(productListColumnsSchema.safeParse(input).success).toBe(false);
  });
});

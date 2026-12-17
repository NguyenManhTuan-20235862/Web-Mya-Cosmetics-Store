import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { productGroupSchema } from '../../apps/server/src/modules/catalog/product-variants.js';

const attributeId = randomUUID();
const baseUnitId = randomUUID();
const variant = { sku: '  son-01 ', baseUnitId: baseUnitId.toUpperCase(), salePriceVnd: 0, values: [' Đo\u0309    đậm '], barcode: '  ' };
const draft = {
  name: '  Son kem ',
  attributes: [{ attributeId: attributeId.toUpperCase(), values: [' Đo\u0309    đậm '] }],
  variants: [variant],
};

describe('product group input', () => {
  it('normalizes IDs, SKU, optional barcode and display values', () => {
    expect(productGroupSchema.parse(draft)).toEqual({
      name: 'Son kem',
      attributes: [{ attributeId, values: ['Đỏ đậm'] }],
      variants: [{ ...variant, sku: 'SON-01', baseUnitId, values: ['Đỏ đậm'], barcode: null }],
    });
  });

  it('rejects invalid fields and out-of-range values', () => {
    for (const entry of [
      { ...variant, onHand: 5 },
      { ...variant, barcode: ' x\ty ' },
      { ...variant, barcode: 'X'.repeat(65) },
      { ...variant, salePriceVnd: 0.5 },
      { ...variant, salePriceVnd: -1 },
      { ...variant, salePriceVnd: 1_000_000_000_000 },
      { ...variant, values: ['\u0000đỏ'] },
      { ...variant, values: ['   '] },
      { ...variant, values: ['X'.repeat(101)] },
    ]) {
      expect(productGroupSchema.safeParse({ ...draft, variants: [entry] }).success).toBe(false);
    }
    expect(productGroupSchema.safeParse({ ...draft, attributes: [] }).success).toBe(false);
    expect(productGroupSchema.safeParse({ ...draft, variants: [] }).success).toBe(false);
  });

  it('accepts five attributes when there is only one combination', () => {
    const attributes = Array.from({ length: 5 }, () => ({ attributeId: randomUUID(), values: ['A'] }));
    const variants = [{ ...variant, values: attributes.map(() => 'A') }];
    expect(productGroupSchema.safeParse({ ...draft, attributes, variants }).success).toBe(true);
  });
});

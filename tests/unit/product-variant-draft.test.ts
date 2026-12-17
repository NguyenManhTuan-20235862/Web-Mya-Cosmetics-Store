import { describe, expect, it } from 'vitest';
import { buildProductGroup, generateVariants } from '../../apps/web/src/features/products/product-variants.js';

const color = '7c3182c2-5858-4bda-a2cc-b84b57aa9810';
const size = '6c3182c2-5858-4bda-a2cc-b84b57aa9811';
const bottle = 'd8850f21-4262-4e2c-9add-de9a32baee2b';
const box = 'c8850f21-4262-4e2c-9add-de9a32baee2b';
const axes = [
  { attributeId: color, rawValues: 'Hồng\nXanh' },
  { attributeId: size, rawValues: '30 ml\n50 ml\n100 ml' },
];

describe('product variant drafts', () => {
  it('creates five SKU inputs from a 2 × 3 matrix after excluding a row', () => {
    const generated = generateVariants(axes, bottle, []);
    if ('error' in generated) throw new Error(generated.error);
    expect(generated.rows).toHaveLength(6);
    const rows = generated.rows.map((row, index) => ({
      ...row, sku: ' son-0' + (index + 1) + ' ', excluded: index === 4,
    }));
    const input = buildProductGroup(' Son tint ', generated.attributes, rows);
    if ('error' in input) throw new Error(input.error);
    expect(input).toEqual({
      name: 'Son tint',
      attributes: [{ attributeId: color, values: ['Hồng', 'Xanh'] },
        { attributeId: size, values: ['30 ml', '50 ml', '100 ml'] }],
      variants: [
        { values: ['Hồng', '30 ml'], sku: 'SON-01', baseUnitId: bottle, salePriceVnd: 0 },
        { values: ['Hồng', '50 ml'], sku: 'SON-02', baseUnitId: bottle, salePriceVnd: 0 },
        { values: ['Hồng', '100 ml'], sku: 'SON-03', baseUnitId: bottle, salePriceVnd: 0 },
        { values: ['Xanh', '30 ml'], sku: 'SON-04', baseUnitId: bottle, salePriceVnd: 0 },
        { values: ['Xanh', '100 ml'], sku: 'SON-06', baseUnitId: bottle, salePriceVnd: 0 },
      ],
    });
  });

  it('retains edits by canonical tuple across changes to order, case and spaces', () => {
    const generated = generateVariants(axes, bottle, []);
    if ('error' in generated) throw new Error(generated.error);
    const first = { ...generated.rows[0]!, sku: 'SON-01', barcode: 'Box:01', salePrice: '24500', baseUnitId: box, excluded: true };
    const regenerated = generateVariants([
      { attributeId: size, rawValues: '  30   ML  \n200 ml' },
      { attributeId: color, rawValues: 'HO\u0302\u0300NG' },
    ], bottle, [first, ...generated.rows.slice(1)]);
    if ('error' in regenerated) throw new Error(regenerated.error);
    expect(regenerated.rows).toEqual([
      { ...first, values: ['30 ML', 'HỒNG'] },
      { key: expect.any(String), values: ['200 ml', 'HỒNG'], sku: '', barcode: '', salePrice: '0', baseUnitId: bottle, excluded: false },
    ]);
  });

  it('blocks oversized matrices before allocating candidates', () => {
    const values = Array.from({ length: 11 }, (_, index) => String(index + 1)).join('\n');
    expect(generateVariants([
      { attributeId: color, rawValues: values }, { attributeId: size, rawValues: values },
    ], bottle, [])).toHaveProperty('error', expect.stringContaining('100 tổ hợp'));
  });

  it('can combine five attributes when each has one value', () => {
    const attributes = Array.from({ length: 5 }, (_, index) => ({ attributeId: `attr-${index}`, rawValues: 'A' }));
    expect(generateVariants(attributes, bottle, [])).toHaveProperty('rows', [
      expect.objectContaining({ values: ['A', 'A', 'A', 'A', 'A'] }),
    ]);
  });

  it('rejects duplicate normalized values while preserving accent distinctions', () => {
    expect(generateVariants([{ attributeId: color, rawValues: 'Hồng\n  HO\u0302\u0300NG ' }], bottle, []))
      .toHaveProperty('error', expect.stringContaining('trùng'));
    expect(generateVariants([{ attributeId: color, rawValues: 'Đỏ\nDo' }], bottle, []))
      .toHaveProperty('rows', [
        expect.objectContaining({ values: ['Đỏ'] }), expect.objectContaining({ values: ['Do'] }),
      ]);
  });

  it('rejects an empty selection, invalid prices and overlong child names', () => {
    const generated = generateVariants([{ attributeId: color, rawValues: 'Hồng' }], bottle, []);
    if ('error' in generated) throw new Error(generated.error);
    const row = { ...generated.rows[0]!, sku: 'SON-01' };
    expect(buildProductGroup('Son tint', generated.attributes, [{ ...row, excluded: true }]))
      .toHaveProperty('error', expect.stringContaining('ít nhất một biến thể'));
    expect(buildProductGroup('Son tint', generated.attributes, [{ ...row, salePrice: '0.5' }]))
      .toHaveProperty('error', expect.stringContaining('số nguyên'));
    expect(buildProductGroup('A'.repeat(200), generated.attributes, [row]))
      .toHaveProperty('error', expect.stringContaining('200 ký tự'));
  });
});

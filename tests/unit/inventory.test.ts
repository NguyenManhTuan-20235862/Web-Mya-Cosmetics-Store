import { describe, it, expect } from 'vitest';
import { draftSchema } from '../../apps/server/src/modules/receiving/receipts.js';
import { renderReceiptHtml } from '../../apps/server/src/modules/documents/receipt-pdf.js';

describe('receipt validations', () => {
  const productId = '571fb2f1-39ee-4790-a25c-d5888fe23dfd';
  it('rejects duplicate products, zero quantities and non-integer prices', () => {
    const line = { productId, quantity: 1, unitPriceMinor: '1000' };
    expect(draftSchema.safeParse({ supplier: 'Test', lines: [line, line] }).success).toBe(false);
    expect(draftSchema.safeParse({ supplier: 'Test', lines: [{ ...line, quantity: 0 }] }).success).toBe(false);
    expect(draftSchema.safeParse({ supplier: 'Test', lines: [{ ...line, unitPriceMinor: '2.4' }] }).success).toBe(false);
    expect(draftSchema.parse({ supplier: 'Test', lines: [line] }).note).toBe('');
  });
  it('escapes user fields and preserves Vietnamese text in the PDF template', () => {
    const html = renderReceiptHtml({ templateVersion: 'receipt-v1', code: 'PN3', supplier: '<script>alert(1)</script>',
      note: 'Hàng mẫu', completedAt: '2026-11-21T12:00:00.000Z', totalMinor: '1000',
      lines: [{ sku: 'A', name: 'Dầu gội', quantity: 2, unitPriceMinor: '500', lineTotalMinor: '1000' }],
    });
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).toContain('Dầu gội');
    expect(html).toContain('1.000 ₫');
  });
});

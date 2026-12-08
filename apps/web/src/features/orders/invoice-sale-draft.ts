import { invoicePreviewProducts } from './invoice-preview-data.js';

export const saleModes = { quick: 'Bán nhanh', counter: 'Bán thường', delivery: 'Bán giao hàng' } as const;
export type SaleMode = keyof typeof saleModes;
export type SaleProduct = typeof invoicePreviewProducts[number];
export const saleDiscountLimits = { vnd: 1_000_000_000, percent: 100 };
export type SaleDiscount = Record<keyof typeof saleDiscountLimits, string> & { unit: keyof typeof saleDiscountLimits };

export function newSaleDraft(id: number) {
  return {
    id, mode: 'delivery' as SaleMode, lines: [] as { product: SaleProduct; quantity: number }[],
    discount: { unit: 'vnd', vnd: '', percent: '' } as SaleDiscount,
    note: '', seller: 'Minh Anh', customer: '', recipient: '', phone: '', address: '',
    area: '', ward: '', pickup: '', courierNote: '', parcels: '1', weight: '500',
    weightUnit: 'gram', length: '10', width: '10', height: '10', sizeUnit: 'cm',
    carrier: 'partner' as 'partner' | 'self', cod: true, payment: 'Tiền mặt',
  };
}
export type SaleDraft = ReturnType<typeof newSaleDraft>;

export function saleSearch(value: string) {
  return value.trim().toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd');
}

export function saleTotals(draft: SaleDraft) {
  const quantity = draft.lines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = draft.lines.reduce((sum, line) => sum + line.quantity * line.product.price, 0);
  const { unit } = draft.discount;
  const input = Number(draft.discount[unit]) || 0;
  const value = Math.min(saleDiscountLimits[unit], Math.max(0, input));
  const discountAmount = Math.min(subtotal, unit === 'percent' ? Math.round(subtotal * value / 100) : Math.trunc(value));
  return { quantity, subtotal, discountAmount, payable: subtotal - discountAmount };
}

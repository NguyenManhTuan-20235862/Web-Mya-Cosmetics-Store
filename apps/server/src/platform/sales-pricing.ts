import {z} from 'zod';
import { Problem } from './problem.js';

const maxVnd = 999_999_999_999_999_999n;
const percentScale = 1_000_000n;
const denominator = 100n * percentScale;
export type SalesDiscountInput = Readonly<{ kind: 'AMOUNT' | 'PERCENT'; value: string }>;
export type SalesPricingLine = Readonly<{ lineId: string; unitPriceVnd: string; quantity: number; discount?: SalesDiscountInput|undefined }>;
export const salesDiscountInput=z.strictObject({kind:z.enum(['AMOUNT','PERCENT']),value:z.string().max(18)});
const zeroDiscount: SalesDiscountInput = Object.freeze({ kind: 'AMOUNT', value: '0' });
const problem = (detail: string) => new Problem(422, 'SALES_DISCOUNT_INVALID', detail);
const stale = () => new Problem(409, 'SALES_PRICING_CHANGED', 'Giá hoặc giảm giá đã thay đổi. Hãy xác nhận lại.');
const halfUp = (n: bigint, d: bigint) => (2n * n + d) / (2n * d);
function money(value: string) {
  if (!/^(0|[1-9]\d{0,17})$/u.test(value)) throw problem('Số tiền VND phải là số nguyên không âm, tối đa 18 chữ số.');
  return BigInt(value);
}
function percentage(value: string) {
  if (!/^(0|[1-9]\d{0,2})(?:\.\d{1,6})?$/u.test(value)) throw problem('Phần trăm giảm giá không hợp lệ.');
  const [whole, fraction = ''] = value.split('.');
  const scaled = BigInt(whole!) * percentScale + BigInt(fraction.padEnd(6, '0'));
  if (scaled > denominator) throw problem('Giảm giá phần trăm không vượt 100%.');
  return scaled;
}
function discount(base: bigint, input: SalesDiscountInput): { value: bigint; rule: SalesDiscountInput } {
  if (input.kind !== 'AMOUNT' && input.kind !== 'PERCENT') throw problem('Loại giảm giá không hợp lệ.');
  const value = input.kind === 'AMOUNT' ? money(input.value) : halfUp(base * percentage(input.value), denominator);
  if (value > base) throw problem('Giảm giá không vượt tiền hàng tương ứng.');
  const rule = Object.freeze({ kind: input.kind, value: input.value });
  return { value, rule };
}
function checkTotal(total: bigint) {
  if (total > maxVnd) throw problem('Tổng tiền vượt giới hạn chứng từ.');
  return total;
}

/**
 * DEC-PND-005 / INV2-D116–119. Pure pricing kernel; the caller must supply
 * freshly locked source prices, stable line IDs and the intended document order.
 * No posting, mutation, or silent clamping. The result contains only JSON-safe
 * strings/numbers and frozen copies, suitable for an immutable persisted snapshot.
 */
export function priceSalesDocument(input: readonly SalesPricingLine[], documentDiscount = zeroDiscount) {
  if (!input.length || input.length > 100) throw problem('Chứng từ phải có từ 1 đến 100 dòng.');
  const ids = new Set<string>();
  const rows = input.map((line, index) => {
    if (!line.lineId || ids.has(line.lineId)) throw problem('ID dòng trống hoặc bị trùng.');
    ids.add(line.lineId);
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 2147483647) throw problem('Số lượng bán không hợp lệ.');
    const gross = checkTotal(money(line.unitPriceVnd) * BigInt(line.quantity));
    const applied = discount(gross, line.discount ?? zeroDiscount);
    return { position: index + 1, lineId: line.lineId, quantity: line.quantity, unitPriceVnd: line.unitPriceVnd,
      gross, lineDiscount: applied.value, lineRule: applied.rule, merchandise: gross - applied.value, allocated: 0n };
  });
  const gross = checkTotal(rows.reduce((sum, row) => sum + row.gross, 0n));
  const merchandise = rows.reduce((sum, row) => sum + row.merchandise, 0n);
  const doc = discount(merchandise, documentDiscount);
  if (doc.value > 0n) {
    for (const row of rows) row.allocated = halfUp(doc.value * row.merchandise, merchandise);
    let residual = doc.value - rows.reduce((sum, row) => sum + row.allocated, 0n);
    // ADR: assign rounding residual to the last row first. If the last row
    // is zero/saturated, step backwards only as necessary to conserve VND
    // without over-discounting or giving any row a negative allocation.
    for (let index = rows.length - 1; index >= 0 && residual !== 0n; index--) {
      const row = rows[index]!;
      const lower = -row.allocated, upper = row.merchandise - row.allocated;
      const adjust = residual < lower ? lower : residual > upper ? upper : residual;
      row.allocated += adjust;
      residual -= adjust;
    }
    if (residual !== 0n) throw new Error('Discount allocation did not conserve VND');
  }
  return Object.freeze({
    version: 1 as const, grossVnd: String(gross), lineDiscountVnd: String(gross - merchandise),
    merchandiseVnd: String(merchandise), documentDiscount: doc.rule, documentDiscountVnd: String(doc.value),
    payableVnd: String(merchandise - doc.value),
    lines: Object.freeze(rows.map(row => Object.freeze({
      position: row.position, lineId: row.lineId, quantity: row.quantity, unitPriceVnd: row.unitPriceVnd,
      grossVnd: String(row.gross), discount: row.lineRule, lineDiscountVnd: String(row.lineDiscount),
      merchandiseVnd: String(row.merchandise), allocatedDiscountVnd: String(row.allocated),
      netVnd: String(row.merchandise - row.allocated),
    }))),
  });
}
export type SalesPricingSnapshot = ReturnType<typeof priceSalesDocument> & {readonly allocationMode?:'CAPTURED'};

function pricingIdentity(snapshot: SalesPricingSnapshot) {
  // JSONB may reorder object keys. Keep array/line order meaningful, but compare
  // fields in canonical order so an unchanged persisted snapshot still matches.
  return JSON.stringify([snapshot.version,snapshot.grossVnd,snapshot.lineDiscountVnd,snapshot.merchandiseVnd,
    snapshot.documentDiscount.kind,snapshot.documentDiscount.value,snapshot.documentDiscountVnd,snapshot.payableVnd,
    snapshot.lines.map(line=>[line.position,line.lineId,line.quantity,line.unitPriceVnd,line.grossVnd,
      line.discount.kind,line.discount.value,line.lineDiscountVnd,line.merchandiseVnd,line.allocatedDiscountVnd,line.netVnd])]);
}
export function assertSalesPricingUnchanged(reviewed: SalesPricingSnapshot, current: SalesPricingSnapshot) {
  if (pricingIdentity(reviewed) !== pricingIdentity(current)) throw stale();
}

/** Refund a successive portion from the captured line net, never current catalogue price.
 * Use previous cumulative returned quantity to allocate rounded residual exactly once.
 * The final piece always reconciles to original line net. No actual posting here.
 */
export function salesRefundForQuantity(line: Pick<SalesPricingSnapshot['lines'][number], 'quantity' | 'netVnd'>,
  alreadyReturned: number, quantity: number) {
  if (!Number.isInteger(alreadyReturned) || !Number.isInteger(quantity) || !Number.isInteger(line.quantity) ||
      line.quantity < 1 || alreadyReturned < 0 || quantity < 1 || alreadyReturned + quantity > line.quantity) {
    throw new Problem(409, 'SALES_RETURN_EXCEEDS_SALE', 'Số lượng trả vượt lượng còn lại.');
  }
  const net = money(line.netVnd), denominator = BigInt(line.quantity);
  return String(halfUp(net * BigInt(alreadyReturned + quantity), denominator) -
    halfUp(net * BigInt(alreadyReturned), denominator));
}

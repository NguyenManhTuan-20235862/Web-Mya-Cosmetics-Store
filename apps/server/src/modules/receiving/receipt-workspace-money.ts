import { Problem } from '../../platform/problem.js';

const scale = 1_000_000n;
const maxVnd = 999_999_999_999_999_999n;
const maxQuantity = 2_147_483_647;
type Discount = { type: 'AMOUNT' | 'PERCENT' | null; value: string };
export type PricedReceiptLine = {
  id: string; productId: string; quantity: number; factor: number; price: string | null; discount: Discount;
};

function scaledDecimal(value: string) {
  if (!/^\d{1,12}(?:\.\d{1,6})?$/u.test(value)) throw new Problem(422, 'RECEIPT_MONEY_FORMAT', 'Tiền phải có tối đa 12 chữ số nguyên và 6 chữ số thập phân.');
  const [integer, decimal = ''] = value.split('.');
  return BigInt(integer!) * scale + BigInt(decimal.padEnd(6, '0'));
}

function halfUp(numerator: bigint, denominator: bigint) {
  return (2n * numerator + denominator) / (2n * denominator);
}

function discountVnd(input: Discount, base: bigint) {
  if (!input.type) return 0n;
  const value = scaledDecimal(input.value);
  if (input.type === 'PERCENT' && value > 100n * scale) throw new Problem(422, 'RECEIPT_DISCOUNT_RANGE', 'Giảm giá phần trăm không vượt quá 100%.');
  if (input.type === 'AMOUNT' && value > base * scale) throw new Problem(422, 'RECEIPT_DISCOUNT_RANGE', 'Giảm giá không vượt quá thành tiền.');
  return input.type === 'AMOUNT' ? halfUp(value, scale) : halfUp(base * value, 100n * scale);
}

export function priceWorkspaceReceipt(lines: readonly PricedReceiptLine[], headerDiscount: Discount) {
  if (!lines.length) throw new Problem(422, 'RECEIPT_EMPTY', 'Phiếu nhập chưa có hàng.');
  const priced = lines.map(line => {
    if (line.price === null) throw new Problem(422, 'RECEIPT_PRICE_REQUIRED', 'Cần nhập đủ đơn giá trước khi hoàn thành. Giá 0 hợp lệ.');
    const qty = line.quantity * line.factor;
    if (!Number.isInteger(line.quantity) || !Number.isInteger(line.factor) || line.quantity <= 0 || line.factor <= 0 || qty > maxQuantity) {
      throw new Problem(422, 'QUANTITY_OVERFLOW', 'Số lượng quy đổi vượt giới hạn.');
    }
    const gross = halfUp(scaledDecimal(line.price) * BigInt(line.quantity), scale);
    const discount = discountVnd(line.discount, gross);
    return { line, qty, gross, discount, netBefore: gross - discount, allocated: 0n };
  });
  const merchandise = priced.reduce((total, line) => total + line.netBefore, 0n);
  if (merchandise > maxVnd) throw new Problem(422, 'RECEIPT_VALUE_RANGE', 'Tổng tiền hàng vượt giới hạn.');
  const discount = discountVnd(headerDiscount, merchandise);
  if (discount > 0n) {
    for (const line of priced) line.allocated = halfUp(discount * line.netBefore, merchandise);
    let delta = discount - priced.reduce((sum, line) => sum + line.allocated, 0n);
    // ADR 0018 assigns rounding residue to the final row. If a zero/small final row
    // cannot absorb it without invalidating its value, carry backwards deterministically.
    for (let i = priced.length - 1; i >= 0 && delta !== 0n; i--) {
      const line = priced[i]!;
      const min = -line.allocated;
      const max = line.netBefore - line.allocated;
      const adjust = delta < min ? min : delta > max ? max : delta;
      line.allocated += adjust;
      delta -= adjust;
    }
    if (delta !== 0n) throw new Error('Receipt allocation did not conserve discount');
  }

  const groups = new Map<string, { quantity: number; value: bigint }>();
  const amounts = priced.map(({ line, qty, gross, discount: itemDiscount, netBefore, allocated }) => {
    const net = netBefore - allocated;
    const group = groups.get(line.productId) ?? { quantity: 0, value: 0n };
    group.quantity += qty; group.value += net;
    if (group.quantity > maxQuantity) throw new Problem(422, 'QUANTITY_OVERFLOW', 'Tổng số lượng cùng SKU vượt giới hạn.');
    groups.set(line.productId, group);
    return { id: line.id, productId: line.productId, quantityBase: qty, grossVnd: gross.toString(), discountVnd: itemDiscount.toString(),
      allocatedDiscountVnd: allocated.toString(), netVnd: net.toString() };
  });
  return { merchandiseVnd: merchandise.toString(), discountVnd: discount.toString(), payableVnd: (merchandise - discount).toString(), amounts, groups };
}

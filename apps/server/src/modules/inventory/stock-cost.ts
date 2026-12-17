import { Problem } from '../../platform/problem.js';

export const costScale = 1_000_000n;
const maxCost = 999_999_999_999_999_999n;

export function parseCost(value: string) {
  if (!/^\d{1,12}(\.\d{1,6})?$/.test(value)) {
    throw new Problem(422, 'STOCK_COST_INVALID', 'Giá vốn phải có tối đa 12 chữ số phần nguyên và 6 chữ số thập phân');
  }
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole!) * costScale + BigInt(fraction.padEnd(6, '0'));
}

export function formatCost(value: bigint) {
  if (value > maxCost) throw new Problem(409, 'STOCK_COST_RANGE', 'Giá vốn vượt giới hạn cho phép');
  return `${value / costScale}.${String(value % costScale).padStart(6, '0')}`;
}

export function divideCost(total: bigint, quantity: number) {
  const divisor = BigInt(quantity);
  return (total * 2n + divisor) / (divisor * 2n);
}

export function incomingAverage(onHand: number, currentCost: bigint | null, incoming: number, totalCost: bigint) {
  if (onHand <= 0) return divideCost(totalCost, incoming);
  if (currentCost === null) throw new Problem(409, 'STOCK_COST_UNKNOWN', 'Cần đối soát giá vốn trước khi ghi sổ');
  return divideCost(BigInt(onHand) * currentCost + totalCost, onHand + incoming);
}

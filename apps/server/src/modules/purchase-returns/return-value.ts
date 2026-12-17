import { Problem } from '../../platform/problem.js';

const allocated = (net: bigint, quantity: bigint, sourceQuantity: bigint) =>
  (2n * net * quantity + sourceQuantity) / (sourceQuantity * 2n);

/** Preserve the exact original line total after any number of partial returns. */
export function returnLineValue(net: bigint, sourceQuantity: number, requested: number, previousQuantity: number, previousValue: bigint) {
  if (!Number.isSafeInteger(sourceQuantity) || !Number.isSafeInteger(requested) || !Number.isSafeInteger(previousQuantity) ||
    sourceQuantity <= 0 || requested <= 0 || previousQuantity < 0 || previousQuantity + requested > sourceQuantity) {
    throw new Problem(409, 'PURCHASE_RETURN_LIMIT', 'Số lượng vượt phần còn được trả của dòng nhập.');
  }
  const denominator = BigInt(sourceQuantity);
  if (net < 0n || previousValue !== allocated(net, BigInt(previousQuantity), denominator)) {
    throw new Problem(409, 'PURCHASE_RETURN_RECONCILE', 'Giá trị trả trước đây cần được đối soát.');
  }
  return allocated(net, BigInt(previousQuantity + requested), denominator) - previousValue;
}

import { z } from 'zod';
import { Problem } from '../../platform/problem.js';

const value = z.string().refine(s => /^\d{1,12}(?:\.\d{1,6})?$/.exec(s)?.[0] === s, 'Nhập số không âm, tối đa 12 chữ số nguyên và 6 chữ số thập phân.');
const settings = { direction: z.enum(['INCREASE', 'DECREASE']), mode: z.enum(['VND', 'PERCENT']), value };
export const manualFormulaSchema = z.strictObject({ source: z.enum(['CURRENT', 'COST', 'LAST_RECEIPT', 'COMMON']), ...settings });
export const initialFormulaSchema = z.union([
  z.strictObject({ source: z.enum(['COST', 'LAST_RECEIPT', 'COMMON']), ...settings }),
  z.strictObject({ source: z.literal('OTHER_LIST'), listId: z.uuid().toLowerCase(), ...settings }),
]);
export type InitialPriceFormula = z.infer<typeof initialFormulaSchema>;
export type PriceFormula = z.infer<typeof manualFormulaSchema> | InitialPriceFormula;

const scale = 1_000_000n;
const limit = 999_999_999_999n;
function scaled(input: string) {
  if (/^\d{1,12}(?:\.\d{1,6})?$/.exec(input)?.[0] !== input)
    throw new Problem(422, 'PRICE_SOURCE_INVALID', 'Giá nguồn không hợp lệ.');
  const [whole, fraction = ''] = input.split('.');
  return BigInt(whole!) * scale + BigInt(fraction.padEnd(6, '0'));
}

// Use exact rational VND arithmetic and round half-up only once, to the final đồng.
export function calculatePrice(source: string | null, factor: number, formula: PriceFormula) {
  if (source === null) throw new Problem(422, 'PRICE_SOURCE_MISSING', 'Thiếu giá nguồn, không thể tính công thức.');
  const base = scaled(source) * BigInt(factor);
  const adjustment = scaled(formula.value) * (formula.direction === 'INCREASE' ? 1n : -1n);
  const denominator = formula.mode === 'VND' ? scale : scale * 100n * scale;
  const numerator = formula.mode === 'VND' ? base + adjustment : base * (100n * scale + adjustment);
  if (numerator < 0n) throw new Problem(422, 'PRICE_FORMULA_RANGE', 'Công thức không được tạo giá âm.');
  const rounded = (2n * numerator + denominator) / (2n * denominator);
  if (rounded > limit) throw new Problem(422, 'PRICE_FORMULA_RANGE', 'Giá tính được vượt giới hạn 999.999.999.999 đồng.');
  return Number(rounded);
}

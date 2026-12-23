import { expect, it } from 'vitest';
import { calculatePrice, initialFormulaSchema, manualFormulaSchema } from '../../apps/server/src/modules/pricing/price-formula.js';

it('calculates base-unit costs with exact half-up rounding, VND and percent', () => {
  expect(calculatePrice('100.125000', 4, {source:'COST',direction:'INCREASE',mode:'VND',value:'0'})).toBe(401);
  expect(calculatePrice('100', 1, {source:'COMMON',direction:'INCREASE',mode:'PERCENT',value:'0.5'})).toBe(101);
  expect(calculatePrice('100', 1, {source:'CURRENT',direction:'DECREASE',mode:'PERCENT',value:'10'})).toBe(90);
  expect(calculatePrice('5', 1, {source:'COMMON',direction:'DECREASE',mode:'VND',value:'5'})).toBe(0);
  expect(calculatePrice('0', 3, {source:'COST',direction:'INCREASE',mode:'VND',value:'0'})).toBe(0);
  expect(calculatePrice('999999999998.500000', 1, {source:'LAST_RECEIPT',direction:'INCREASE',mode:'VND',value:'0'})).toBe(999999999999);
});

it('distinguishes missing from zero; rejects exact negative and overflow', () => {
  const formula = {source:'COST',direction:'DECREASE',mode:'VND',value:'0.000001'} as const;
  expect(() => calculatePrice(null, 1, formula)).toThrow('Thiếu giá nguồn');
  expect(() => calculatePrice('0',1,formula)).toThrow('giá âm');
  expect(() => calculatePrice('999999999999.000000',2,formula)).toThrow('vượt giới hạn');
  expect(manualFormulaSchema.safeParse({...formula,value:'-1'}).success).toBe(false);
  expect(manualFormulaSchema.safeParse({...formula,value:'1\n'}).success).toBe(false);
  expect(initialFormulaSchema.safeParse({...formula,source:'CURRENT'}).success).toBe(false);
});

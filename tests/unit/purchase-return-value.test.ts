import { expect, it } from 'vitest';
import { returnLineValue } from '../../apps/server/src/modules/purchase-returns/return-value.js';

it('preserves 100,000 VND exactly across three partial returns', () => {
  const values: bigint[] = [];
  let paid = 0n;
  for (let previous = 0; previous < 3; previous++) {
    const value = returnLineValue(100_000n, 3, 1, previous, paid);
    values.push(value); paid += value;
  }
  expect(values).toEqual([33_333n, 33_334n, 33_333n]);
  expect(paid).toBe(100_000n);
});

it('rejects exceeded source or inconsistent historic value and allows real zero', () => {
  expect(() => returnLineValue(9n, 3, 2, 2, 6n)).toThrow(/vượt/u);
  expect(() => returnLineValue(9n, 3, 1, 2, 5n)).toThrow(/đối soát/u);
  expect(returnLineValue(0n, 3, 1, 2, 0n)).toBe(0n);
});

import { expect, it } from 'vitest';
import { costScale, formatCost, incomingAverage, parseCost } from '../../apps/server/src/modules/inventory/stock-cost.js';

it.each([
  [10, 5, '130000', '110000.000000'],
  [-3, 10, '120000', '120000.000000'],
  [-8, 5, '120000', '120000.000000'],
] as const)('prices a receipt from %i units on hand and %i units received', (onHand, incoming, cost, expected) => {
  expect(formatCost(incomingAverage(onHand, parseCost('100000'), incoming, BigInt(incoming) * parseCost(cost)))).toBe(expected);
});

it('keeps zero distinct from unknown and rounds exact weighted cost half-up only at storage', () => {
  expect(formatCost(incomingAverage(2, 0n, 1, costScale))).toBe('0.333333');
  expect(formatCost(incomingAverage(1, 0n, 1, 1n))).toBe('0.000001');
  expect(formatCost(incomingAverage(0, null, 1, 0n))).toBe('0.000000');
  expect(() => incomingAverage(1, null, 1, 0n)).toThrow('giá vốn');
});

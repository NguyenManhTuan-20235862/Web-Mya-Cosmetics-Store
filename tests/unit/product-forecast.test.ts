import { describe, expect, it } from 'vitest';
import { completedForecastWindow, estimateStockout, forecastDateRange, hasForecastCoverage, matchesForecastDate,
  type ForecastEvidence } from '../../apps/server/src/modules/catalog/product-forecast.js';

const window = completedForecastWindow(new Date('2026-12-16T17:00:00Z'));
const full = { startsAt: window.startsAt, endsBefore: window.endsBefore };
const complete = { skuCreatedAt: window.startsAt, sales: full, returns: full } satisfies ForecastEvidence;

describe('HH36 stock forecast from completed store calendar days', () => {
  it('changes windows at Vietnam midnight, not UTC midnight, and excludes the current local day', () => {
    const before = completedForecastWindow(new Date('2026-12-16T16:59:59.999Z'));
    expect(before.today).toBe('2026-12-16');
    expect(before.startsAt.toISOString()).toBe('2026-11-15T17:00:00.000Z');
    expect(before.endsBefore.toISOString()).toBe('2026-12-15T17:00:00.000Z');
    expect(window.today).toBe('2026-12-17');
    expect(window.startsAt.toISOString()).toBe('2026-11-16T17:00:00.000Z');
    expect(window.endsBefore.toISOString()).toBe('2026-12-16T17:00:00.000Z');
    expect(completedForecastWindow(new Date('2024-03-01T00:35:00Z')).startsAt.toISOString())
      .toBe('2024-01-30T17:00:00.000Z');
    expect(() => completedForecastWindow(new Date('invalid'))).toThrow(RangeError);
  });

  it('follows §17.5 precedence and calculates integer ceilings without losing precision', () => {
    const estimate = (onHand: bigint | null, netSales: bigint | null, coverage = complete as ForecastEvidence) =>
      estimateStockout({ onHand, netSales, coverage, window });
    expect(estimate(70n, 30n)).toEqual({ kind: 'estimated', days: '70', date: '2027-02-25' });
    expect(estimate(7n, 10n)).toEqual({ kind: 'estimated', days: '21', date: '2027-01-07' });
    expect(estimate(7n, 11n)).toEqual({ kind: 'estimated', days: '20', date: '2027-01-06' });
    expect(estimate(0n, null, { skuCreatedAt: null, returns: null, sales: null }))
      .toEqual({ kind: 'estimated', days: '0', date: '2026-12-17' });
    expect(estimate(-1n, 0n)).toEqual({ kind: 'estimated', days: '0', date: '2026-12-17' });
    expect(estimate(null, 1n)).toEqual({ kind: 'unknown', reason: 'stock-unavailable' });
    expect(estimate(7n, 0n)).toEqual({ kind: 'unknown', reason: 'no-net-sales' });
    expect(estimate(7n, -20n)).toEqual({ kind: 'unknown', reason: 'no-net-sales' });
    expect(estimate(7n, null)).toEqual({ kind: 'unknown', reason: 'history-incomplete' });
    expect(estimate(9_007_199_254_740_993n, 1n))
      .toEqual({ kind: 'estimated', days: '270215977642229790', date: null });
  });

  it('does not confuse missing/partial sales, missing/partial returns or a new SKU with a full zero-sales period', () => {
    expect(hasForecastCoverage(window, complete)).toBe(true);
    for (const evidence of [
      { ...complete, sales: null }, { ...complete, returns: null }, { ...complete, skuCreatedAt: null },
      { ...complete, sales: { ...full, startsAt: new Date(+full.startsAt + 1) } },
      { ...complete, returns: { ...full, endsBefore: new Date(+full.endsBefore - 1) } },
      { ...complete, skuCreatedAt: new Date(+full.startsAt + 1) },
      { ...complete, returns: { ...full, startsAt: new Date(Number.NaN) } },
    ]) {
      expect(hasForecastCoverage(window, evidence)).toBe(false);
      expect(estimateStockout({ onHand: 2n, netSales: 200n, coverage: evidence, window }))
        .toEqual({ kind: 'unknown', reason: 'history-incomplete' });
    }
  });

  it('sets inclusive date-range bounds across week/month/year transitions and filters only known dates', () => {
    const today = '2023-12-31';
    expect(forecastDateRange(today, 'this-week')).toEqual({ from: '2023-12-25', to: '2023-12-31' });
    expect(forecastDateRange(today, 'next-week')).toEqual({ from: '2024-01-01', to: '2024-01-07' });
    expect(forecastDateRange(today, 'next-2-weeks')).toEqual({ from: '2024-01-01', to: '2024-01-14' });
    expect(forecastDateRange(today, 'tomorrow')).toEqual({ from: '2024-01-01', to: '2024-01-01' });
    expect(forecastDateRange(today, 'day-after-tomorrow')).toEqual({ from: '2024-01-02', to: '2024-01-02' });
    expect(forecastDateRange(today, 'next-3-days')).toEqual({ from: '2024-01-01', to: '2024-01-03' });
    expect(forecastDateRange(today, 'next-30-days')).toEqual({ from: '2024-01-01', to: '2024-01-30' });
    expect(forecastDateRange(today, 'next-2-months')).toEqual({ from: '2024-01-01', to: '2024-02-29' });
    expect(forecastDateRange(today, 'next-3-months')).toEqual({ from: '2024-01-01', to: '2024-03-31' });
    const interval = forecastDateRange(today, 'custom', { from: '2024-02-28', to: '2024-02-29' });
    expect(matchesForecastDate({ kind: 'estimated', days: '60', date: '2024-02-29' }, interval)).toBe(true);
    expect(matchesForecastDate({ kind: 'estimated', days: '61', date: '2024-03-01' }, interval)).toBe(false);
    expect(matchesForecastDate({ kind: 'estimated', days: '99999999', date: null }, interval)).toBe(false);
    expect(matchesForecastDate({ kind: 'unknown', reason: 'no-net-sales' }, interval)).toBe(false);
    expect(matchesForecastDate({ kind: 'unknown', reason: 'history-incomplete' }, forecastDateRange(today, 'all'))).toBe(true);
    expect(() => forecastDateRange(today, 'custom')).toThrow(RangeError);
    expect(() => forecastDateRange(today, 'custom', { from: '2025-02-29', to: '2025-03-01' })).toThrow(RangeError);
    expect(() => forecastDateRange(today, 'custom', { from: '2024-03-01', to: '2024-02-29' })).toThrow(RangeError);
  });
});

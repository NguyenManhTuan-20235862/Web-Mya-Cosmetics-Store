import { expect, it } from 'vitest';
import { dateRange, isValidDateRange } from '../../apps/web/src/features/products/product-date.js';

it('starts a new local Monday when UTC is still Sunday', () => {
  const now = new Date('2026-01-04T17:00:00Z');
  expect(dateRange('today', now)).toEqual({ from: '2026-01-05', to: '2026-01-05' });
  expect(dateRange('thisWeek', now)).toEqual({ from: '2026-01-05', to: '2026-01-05' });
  expect(dateRange('lastWeek', now)).toEqual({ from: '2025-12-29', to: '2026-01-04' });
  expect(dateRange('last7Days', now)).toEqual({ from: '2025-12-30', to: '2026-01-05' });
});

it('keeps previous quarter, month and year boundaries at the start of January', () => {
  const now = new Date('2025-12-31T17:00:00Z');
  expect(dateRange('lastQuarter', now)).toEqual({ from: '2025-10-01', to: '2025-12-31' });
  expect(dateRange('lastMonth', now)).toEqual({ from: '2025-12-01', to: '2025-12-31' });
  expect(dateRange('lastYear', now)).toEqual({ from: '2025-01-01', to: '2025-12-31' });
  expect(isValidDateRange('2026-02-29', '')).toBe(false);
  expect(isValidDateRange('2024-02-29', '2024-02-28')).toBe(false);
  expect(isValidDateRange('2024-02-29', '2024-02-29')).toBe(true);
});

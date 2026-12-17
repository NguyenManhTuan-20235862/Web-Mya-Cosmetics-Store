/**
 * HH36 (SCR-PRODUCT-001 §17.5). This module is pure; a caller must establish
 * independent coverage of completed sales and recognized returns.
 */
const storeTimeZone = 'Asia/Ho_Chi_Minh';
const historyDays = 30;
const millisecondsPerDay = 86_400_000;
const localParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: storeTimeZone, calendar: 'iso8601', numberingSystem: 'latn', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

export type ForecastWindow = {
  today: string;
  startsAt: Date;
  endsBefore: Date;
};
export type CoverageSpan = { startsAt: Date; endsBefore: Date };
export type ForecastEvidence = {
  skuCreatedAt: Date | null;
  sales: CoverageSpan | null;
  returns: CoverageSpan | null;
};
export type StockForecast =
  | { kind: 'unknown'; reason: 'stock-unavailable' | 'history-incomplete' | 'no-net-sales' }
  | { kind: 'estimated'; days: string; date: string | null };

function validInstant(value: Date) { return Number.isFinite(value.getTime()); }

function utcDate(year: number, month: number, day: number, hour = 0, minute = 0, second = 0) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, 0);
  return date;
}

function readDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) throw new RangeError('Ngày lịch không hợp lệ');
  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  const date = utcDate(year, month, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) {
    throw new RangeError('Ngày lịch không hợp lệ');
  }
  return date;
}

function formatDay(value: Date) {
  const year = value.getUTCFullYear();
  if (!Number.isInteger(year) || year < 1 || year > 9_999) return null;
  return [String(year).padStart(4, '0'), String(value.getUTCMonth() + 1).padStart(2, '0'),
    String(value.getUTCDate()).padStart(2, '0')].join('-');
}

function shiftDay(value: Date, days: number) {
  return new Date(value.getTime() + days * millisecondsPerDay);
}

function localAsUtc(value: Date) {
  const parts = Object.fromEntries(localParts.formatToParts(value).map(({ type, value: label }) => [type, Number(label)]));
  return utcDate(parts.year!, parts.month!, parts.day!, parts.hour!, parts.minute!, parts.second!);
}

function storeMidnight(day: Date) {
  const target = day.getTime();
  let instant = target;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const offset = target - localAsUtc(new Date(instant)).getTime();
    if (offset === 0) return new Date(instant);
    instant += offset;
  }
  throw new RangeError('Không thể xác định đầu ngày của cửa hàng');
}

export function completedForecastWindow(asOf: Date): ForecastWindow {
  if (!validInstant(asOf)) throw new RangeError('Mốc dự báo không hợp lệ');
  const today = formatDay(localAsUtc(asOf));
  if (!today) throw new RangeError('Ngày dự báo ngoài khoảng hỗ trợ');
  const day = readDay(today);
  return { today, startsAt: storeMidnight(shiftDay(day, -historyDays)), endsBefore: storeMidnight(day) };
}

export function hasForecastCoverage(window: ForecastWindow, evidence: ForecastEvidence) {
  const { startsAt, endsBefore } = window;
  const covered = (span: CoverageSpan | null) => span !== null && validInstant(span.startsAt) &&
    validInstant(span.endsBefore) && span.startsAt <= startsAt && span.endsBefore >= endsBefore;
  return evidence.skuCreatedAt !== null && validInstant(evidence.skuCreatedAt) && evidence.skuCreatedAt <= startsAt &&
    covered(evidence.sales) && covered(evidence.returns);
}

export function estimateStockout(input: {
  onHand: bigint | null;
  netSales: bigint | null;
  coverage: ForecastEvidence;
  window: ForecastWindow;
}): StockForecast {
  const { onHand, netSales, coverage, window } = input;
  if (onHand === null) return { kind: 'unknown', reason: 'stock-unavailable' };
  if (onHand <= 0n) return { kind: 'estimated', days: '0', date: window.today };
  if (netSales === null || !hasForecastCoverage(window, coverage)) return { kind: 'unknown', reason: 'history-incomplete' };
  if (netSales <= 0n) return { kind: 'unknown', reason: 'no-net-sales' };
  const days = (onHand * BigInt(historyDays) + netSales - 1n) / netSales;
  const maxDays = BigInt((utcDate(9_999, 12, 31).getTime() - readDay(window.today).getTime()) / millisecondsPerDay);
  return { kind: 'estimated', days: days.toString(),
    date: days > maxDays ? null : formatDay(shiftDay(readDay(window.today), Number(days))) };
}

export const forecastDatePresets = [
  'all', 'tomorrow', 'day-after-tomorrow', 'next-3-days', 'next-5-days', 'next-7-days',
  'this-week', 'next-week', 'next-2-weeks', 'this-month', 'next-month', 'next-30-days',
  'next-2-months', 'next-3-months', 'custom',
] as const;
export type ForecastDatePreset = typeof forecastDatePresets[number];
export type ForecastDayRange = { from: string; to: string };

/** Draft calendar preset semantics; exposing filters still depends on the live source contract. */
export function forecastDateRange(
  today: string, preset: ForecastDatePreset, custom?: ForecastDayRange,
): ForecastDayRange | null {
  const day = readDay(today);
  const range = (first: Date, last: Date): ForecastDayRange => {
    const from = formatDay(first);
    const to = formatDay(last);
    if (!from || !to || from > to) throw new RangeError('Khoảng ngày dự báo không hợp lệ');
    return { from, to };
  };
  const offset = (first: number, last: number) => range(shiftDay(day, first), shiftDay(day, last));
  const monday = shiftDay(day, -((day.getUTCDay() + 6) % 7));
  const week = (offsetWeeks: number, count: number) =>
    range(shiftDay(monday, offsetWeeks * 7), shiftDay(monday, (offsetWeeks + count) * 7 - 1));
  const month = (offsetMonths: number, count: number) =>
    range(utcDate(day.getUTCFullYear(), day.getUTCMonth() + 1 + offsetMonths, 1),
      utcDate(day.getUTCFullYear(), day.getUTCMonth() + 1 + offsetMonths + count, 0));
  switch (preset) {
    case 'all': return null;
    case 'tomorrow': return offset(1, 1);
    case 'day-after-tomorrow': return offset(2, 2);
    case 'next-3-days': return offset(1, 3);
    case 'next-5-days': return offset(1, 5);
    case 'next-7-days': return offset(1, 7);
    case 'next-30-days': return offset(1, 30);
    case 'this-week': return week(0, 1);
    case 'next-week': return week(1, 1);
    case 'next-2-weeks': return week(1, 2);
    case 'this-month': return month(0, 1);
    case 'next-month': return month(1, 1);
    case 'next-2-months': return month(1, 2);
    case 'next-3-months': return month(1, 3);
    case 'custom': {
      if (!custom) throw new RangeError('Cần nhập ngày bắt đầu và kết thúc');
      return range(readDay(custom.from), readDay(custom.to));
    }
  }
}

export function matchesForecastDate(forecast: StockForecast, range: ForecastDayRange | null) {
  return range === null || (forecast.kind === 'estimated' && forecast.date !== null &&
    range.from <= forecast.date && forecast.date <= range.to);
}

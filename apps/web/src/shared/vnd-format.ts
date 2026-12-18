const grouped = new Intl.NumberFormat('vi-VN', { useGrouping: 'always' });
const absent = '—';

function signedAmount(whole: string, negative: boolean, fraction: string) {
  const magnitude = BigInt(whole);
  const sign = negative && (magnitude !== 0n || fraction !== '') ? '-' : '';
  return sign + grouped.format(magnitude) + (fraction === '' ? '' : ',' + fraction);
}

/** Whole-dong values only. A malformed/fractional total must not be rounded at display time. */
export function formatVnd(value: string | number | bigint | null | undefined, suffix = ' ₫') {
  if (value == null || (typeof value === 'number' && !Number.isSafeInteger(value))) return absent;
  const match = /^(-?)(\d+)$/u.exec(String(value));
  return match ? signedAmount(match[2]!, match[1] === '-', '') + suffix : absent;
}

/** Exact decimal unit prices and costs; never coerce through JS Number. */
export function formatVndDecimal(value: string | null | undefined, suffix = ' ₫') {
  if (value == null) return absent;
  const match = /^(-?)(\d+)(?:\.(\d{1,6}))?$/u.exec(value);
  return match ? signedAmount(match[2]!, match[1] === '-', (match[3] ?? '').replace(/0+$/u, '')) + suffix : absent;
}

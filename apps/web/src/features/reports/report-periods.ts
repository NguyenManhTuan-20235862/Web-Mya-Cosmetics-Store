import type { components } from '@mya/api-client';

type Report = components['schemas']['ReportSampleInput']['report'];
export const reportSections: readonly { id: string; label: string; title: string; reports: readonly { report: Report; label: string }[] }[] = [
  { id: 'daily', label: 'Cuối ngày', title: 'Báo cáo cuối ngày', reports: [
    { report: 'DAILY_SALES', label: 'Bán hàng (theo ngày bán)' }, { report: 'DAILY_GOODS', label: 'Hàng hóa' }, { report: 'DAILY_CASH', label: 'Thu chi' }] },
  { id: 'sales', label: 'Bán hàng', title: 'Báo cáo bán hàng', reports: [
    { report: 'SALES_TIME', label: 'Thời gian' }, { report: 'SALES_GROSS_PROFIT', label: 'Lợi nhuận gộp' }, { report: 'SALES_RETURNS', label: 'Trả hàng' }] },
  { id: 'goods', label: 'Hàng hóa', title: 'Báo cáo hàng hóa', reports: [{ report: 'GOODS_SALES', label: 'Bán hàng theo hàng hóa' }] },
];

export const reportPeriods = {
  today: 'Hôm nay', yesterday: 'Hôm qua', week: '7 ngày qua', month: 'Tháng này', previous: 'Tháng trước', custom: 'Tùy chỉnh',
} as const;
export type ReportPeriod = keyof typeof reportPeriods;

const day = 86_400_000;
const shift = (date: string, days: number) => new Date(Date.parse(date + 'T00:00:00Z') + days * day).toISOString().slice(0, 10);

/** Từ ngày và đến ngày của kỳ chọn nhanh, theo giờ Việt Nam. */
export function periodRange(period: Exclude<ReportPeriod, 'custom'>, now = Date.now()) {
  const today = new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);
  const first = today.slice(0, 8) + '01';
  switch (period) {
    case 'today': return { from: today, to: today };
    case 'yesterday': return { from: shift(today, -1), to: shift(today, -1) };
    case 'week': return { from: shift(today, -6), to: today };
    case 'month': return { from: first, to: today };
    case 'previous': { const to = shift(first, -1); return { from: to.slice(0, 8) + '01', to }; }
  }
}

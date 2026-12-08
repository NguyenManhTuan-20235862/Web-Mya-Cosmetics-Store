export type ReportPeriod = 'current' | 'previous';
export type RevenueGrouping = 'day' | 'hour' | 'weekday';
export type RankingMetric = 'revenue' | 'quantity';

export type RankingEntry = {
  name: string;
  revenue: number;
  quantity: number;
};

const number = new Intl.NumberFormat('vi-VN');
const currency = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});
const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'short', timeZone: 'UTC' });

export const formatNumber = (value: number) => number.format(value);
export const formatMoney = (value: number) => currency.format(value);

export const demoDate = { label: '23/11/2026', iso: '2026-11-23' };
export const today = { revenue: 4_860_000, invoices: 27, refundAmount: 312_000, returns: 2 };

const novemberRevenue = [
  1420, 3580, 2450, 5120, 3880, 2090, 4870, 3080, 4210, 5600, 1820, 3780,
  5920, 3260, 2150, 5460, 3740, 2980, 4100, 4600, 2710, 3670, 4860,
];
const octoberRevenue = [
  1690, 2040, 3200, 1520, 3980, 4220, 2850, 3550, 2010, 4100, 5760, 2670,
  3180, 2480, 3290, 4580, 2720, 1850, 3960, 3020, 2830, 4320, 2800, 1500,
  2870, 3010, 4110, 3530, 1800, 3820, 2130,
];

export const reportPeriods = {
  current: { label: 'Tháng 11/2026', month: 11, amounts: novemberRevenue, share: 1 },
  previous: { label: 'Tháng 10/2026', month: 10, amounts: octoberRevenue, share: 0.86 },
} satisfies Record<ReportPeriod, { label: string; month: number; amounts: number[]; share: number }>;

const hourDistribution = [
  { label: '09h', percentage: 8 },
  { label: '10h', percentage: 10 },
  { label: '11h', percentage: 11 },
  { label: '12h', percentage: 7 },
  { label: '13h', percentage: 5 },
  { label: '14h', percentage: 7 },
  { label: '15h', percentage: 11 },
  { label: '16h', percentage: 12 },
  { label: '17h', percentage: 14 },
  { label: '18h', percentage: 15 },
];

export const revenueGroups = [
  { value: 'day', label: 'Theo ngày' },
  { value: 'hour', label: 'Theo giờ' },
  { value: 'weekday', label: 'Theo thứ' },
] as const;

export function getRevenueReport(period: ReportPeriod, grouping: RevenueGrouping) {
  const { amounts, month } = reportPeriods[period];
  const entries = amounts.map((amount, index) => ({
    label: String(index + 1).padStart(2, '0'),
    value: amount * 1000,
    date: new Date(Date.UTC(2026, month - 1, index + 1)),
  }));
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);

  if (grouping === 'hour') {
    return { total, points: hourDistribution.map(({ label, percentage }) => ({
      label,
      value: total * percentage / 100,
    })) };
  }

  if (grouping === 'weekday') {
    const days = Array.from({ length: 7 }, (_, index) => new Date(Date.UTC(2026, 10, 23 + index)));
    return { total, points: days.map(day => ({
      label: weekday.format(day),
      value: entries.filter(entry => entry.date.getUTCDay() === day.getUTCDay())
        .reduce((sum, entry) => sum + entry.value, 0),
    })) };
  }

  return { total, points: entries.map(({ label, value }) => ({ label, value })) };
}

export function getRanking(entries: readonly RankingEntry[], period: ReportPeriod, metric: RankingMetric) {
  const { share } = reportPeriods[period];
  return entries.map(entry => ({
    name: entry.name,
    value: metric === 'revenue'
      ? Math.round(entry.revenue * share / 1000) * 1000
      : Math.round(entry.quantity * share),
  })).sort((a, b) => b.value - a.value);
}

export const products: RankingEntry[] = [
  { name: 'Son dưỡng có màu M03', revenue: 12_460_000, quantity: 89 },
  { name: 'Kem chống nắng Daily SPF50+', revenue: 10_820_000, quantity: 48 },
  { name: 'Sữa rửa mặt dịu nhẹ', revenue: 8_640_000, quantity: 64 },
  { name: 'Tinh chất phục hồi B5', revenue: 7_280_000, quantity: 33 },
  { name: 'Nước tẩy trang dịu nhẹ', revenue: 6_150_000, quantity: 72 },
  { name: 'Kem dưỡng ẩm Ceramide', revenue: 5_780_000, quantity: 29 },
  { name: 'Phấn phủ kiềm dầu', revenue: 4_390_000, quantity: 25 },
  { name: 'Chì kẻ mày nâu tự nhiên', revenue: 3_780_000, quantity: 42 },
  { name: 'Mascara cong mi', revenue: 2_840_000, quantity: 21 },
  { name: 'Mặt nạ làm dịu', revenue: 1_690_000, quantity: 51 },
];

export const customers: RankingEntry[] = [
  { name: 'Khách hàng KH-001', revenue: 11_320_000, quantity: 12 },
  { name: 'Khách hàng KH-002', revenue: 8_760_000, quantity: 15 },
  { name: 'Khách hàng KH-003', revenue: 6_480_000, quantity: 9 },
  { name: 'Khách hàng KH-004', revenue: 5_110_000, quantity: 7 },
  { name: 'Khách hàng KH-005', revenue: 4_390_000, quantity: 8 },
  { name: 'Khách hàng KH-006', revenue: 3_680_000, quantity: 6 },
  { name: 'Khách hàng KH-007', revenue: 2_970_000, quantity: 4 },
  { name: 'Khách hàng KH-008', revenue: 2_510_000, quantity: 6 },
  { name: 'Khách hàng KH-009', revenue: 1_880_000, quantity: 3 },
  { name: 'Khách hàng KH-010', revenue: 1_460_000, quantity: 4 },
];

export const staff: RankingEntry[] = [
  { name: 'Nhân viên bán hàng 01', revenue: 34_620_000, quantity: 89 },
  { name: 'Nhân viên bán hàng 02', revenue: 28_480_000, quantity: 107 },
  { name: 'Nhân viên bán hàng 03', revenue: 18_180_000, quantity: 58 },
];

export const activities = [
  { code: 'HD000128', label: 'Bán hàng', actor: 'Thu ngân', time: '16:42', amount: 620_000, tone: 'sale' },
  { code: 'PN000068', label: 'Nhập hàng', actor: 'Nhân viên kho', time: '15:18', amount: 2_450_000, tone: 'stock' },
  { code: 'HD000127', label: 'Bán hàng', actor: 'Thu ngân', time: '14:36', amount: 380_000, tone: 'sale' },
  { code: 'TH000009', label: 'Trả hàng', actor: 'Thu ngân', time: '13:50', amount: 312_000, tone: 'return' },
  { code: 'KK000015', label: 'Kiểm kho', actor: 'Nhân viên kho', time: '10:15', amount: null, tone: 'stock' },
] as const;

export const attendance = {
  present: { label: 'Đi làm', entries: [
    { name: 'Nhân viên bán hàng 01', detail: '08:29' },
    { name: 'Nhân viên bán hàng 02', detail: '08:34' },
    { name: 'Nhân viên kho 01', detail: '08:40' },
  ] },
  late: { label: 'Đi muộn / về sớm', entries: [
    { name: 'Nhân viên bán hàng 03', detail: 'Muộn 12 phút' },
  ] },
  overtime: { label: 'Làm thêm', entries: [] },
  leave: { label: 'Nghỉ', entries: [
    { name: 'Nhân viên kho 02', detail: 'Nghỉ có phép' },
  ] },
} satisfies Record<string, { label: string; entries: { name: string; detail: string }[] }>;

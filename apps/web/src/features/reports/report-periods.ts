import type { DatePresetGroup } from '../../app/FilterDate.js';

import type { components } from '@mya/api-client';

type Report = components['schemas']['ReportSampleInput']['report'];
export const reportSections: readonly { id: string; path: string; label: string; title: string; reports: readonly { report: Report; label: string }[] }[] = [
  { id: 'daily', path: '/reports/daily', label: 'Cuối ngày', title: 'Báo cáo cuối ngày', reports: [
    { report: 'DAILY_SALES', label: 'Bán hàng' }, { report: 'DAILY_GOODS', label: 'Hàng hóa' }, { report: 'DAILY_CASH', label: 'Thu chi' }] },
  { id: 'sales', path: '/reports/sales', label: 'Bán hàng', title: 'Báo cáo bán hàng', reports: [
    { report: 'SALES_TIME', label: 'Thời gian' }, { report: 'SALES_GROSS_PROFIT', label: 'Lợi nhuận gộp' }, { report: 'SALES_RETURNS', label: 'Trả hàng' }, { report:'SALES_DISCOUNTS',label:'Giảm giá hóa đơn' }, { report:'SALES_EMPLOYEES',label:'Nhân viên' }] },
  { id: 'booking', path: '/reports/bookings', label: 'Đặt hàng', title: 'Báo cáo đặt hàng', reports: [{ report: 'BOOKING_GOODS', label: 'Hàng hóa' }] },
  { id: 'goods', path: '/reports/goods', label: 'Hàng hóa', title: 'Báo cáo hàng hóa', reports: [{ report: 'GOODS_SALES', label: 'Bán hàng theo hàng hóa' }, {report:'GOODS_PROFIT',label:'Lợi nhuận'}, {report:'GOODS_STOCK_VALUE',label:'Giá trị kho'}, {report:'GOODS_STOCK_MOVEMENT',label:'Xuất nhập tồn'}, {report:'GOODS_STOCK_DETAIL',label:'Xuất nhập tồn chi tiết'}] },
  { id: 'customer', path: '/reports/customers', label: 'Khách hàng', title: 'Báo cáo khách hàng', reports: [
    { report: 'CUSTOMER_SALES', label: 'Bán hàng' }, { report: 'CUSTOMER_PROFIT', label: 'Lợi nhuận' }, { report: 'CUSTOMER_DEBT', label: 'Công nợ' }, { report: 'CUSTOMER_GOODS', label: 'Hàng bán theo khách' }] },
  { id: 'supplier', path: '/reports/suppliers', label: 'Nhà cung cấp', title: 'Báo cáo nhà cung cấp', reports: [
    { report: 'SUPPLIER_PURCHASES', label: 'Nhập hàng' }, { report: 'SUPPLIER_DEBT', label: 'Công nợ' }, { report: 'SUPPLIER_GOODS', label: 'Hàng nhập theo NCC' }] },
  { id: 'employee', path: '/reports/employees', label: 'Nhân viên', title: 'Báo cáo nhân viên', reports: [
    { report: 'EMPLOYEE_SALES', label: 'Bán hàng' }, { report: 'EMPLOYEE_PROFIT', label: 'Lợi nhuận' }, { report: 'EMPLOYEE_GOODS', label: 'Hàng bán theo người bán' }] },
];

export const reportPeriods = {
  today: 'Hôm nay', yesterday: 'Hôm qua', thisWeek: 'Tuần này', week: '7 ngày qua', month: 'Tháng này', previous: 'Tháng trước', custom: 'Tùy chỉnh',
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
    case 'thisWeek': { const weekday = new Date(today + 'T00:00:00Z').getUTCDay(); const from=shift(today,-((weekday+6)%7)); return {from,to:shift(from,6)}; }
    case 'week': return { from: shift(today, -6), to: today };
    case 'month': return { from: first, to: today };
    case 'previous': { const to = shift(first, -1); return { from: to.slice(0, 8) + '01', to }; }
  }
}

const pick = (...keys: Exclude<ReportPeriod, 'custom'>[]) => keys.map(key => [key, reportPeriods[key]] as const);
/** Khoảng có sẵn cho bộ lọc thời gian của các danh sách. */
export const periodGroups: readonly DatePresetGroup[] = [
  { title: 'Theo ngày', items: pick('today', 'yesterday') },
  { title: 'Theo tuần', items: pick('thisWeek', 'week') },
  { title: 'Theo tháng', items: pick('month', 'previous') },
];

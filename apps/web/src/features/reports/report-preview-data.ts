import { sampleInvoices } from '../orders/invoice-preview-data.js';

export const defaultReportDay = '2026-11-26';
export const reportPageSize = 10;
export const reportStaff = [...new Set(sampleInvoices.map(invoice => invoice.seller))];
export const reportCreators = [...new Set(sampleInvoices.map(invoice => invoice.creator))];
export const reportPayments = [...new Set(sampleInvoices.map(invoice => invoice.payment))];
export const reportChannels = [...new Set(sampleInvoices.map(invoice => invoice.channel))];

export function reportPeriod(params: URLSearchParams) {
  const day = params.get('day') || defaultReportDay;
  if (params.get('range') !== 'custom') return { from: day, to: day };
  return { from: params.get('from') || day, to: params.get('to') || day };
}

export function reportDateText(day: string) {
  return day.split('-').reverse().join('/');
}

export const reportNumber = new Intl.NumberFormat('vi-VN').format;

function normalized(text: string) {
  return text.trim().toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd');
}

export function salesReportRows(params: URLSearchParams) {
  const { from, to } = reportPeriod(params);
  const since = params.get('since') ?? '';
  const until = params.get('until') ?? '';
  const query = normalized(params.get('customer') ?? '');
  const phone = /^[\d\s+().-]+$/.test(query) ? query.replace(/\D/g, '') : '';
  const matches = (key: string, actual: string) => !params.get(key) || params.get(key) === actual;
  return sampleInvoices.filter(invoice => {
    const { date, time, customer } = invoice;
    return invoice.status === 'COMPLETE' && date >= from && date <= to && (!since || time >= since) && (!until || time <= until) &&
      (!query || normalized(customer.code + ' ' + customer.name).includes(query) ||
        (Boolean(phone) && customer.phone.replace(/\D/g, '').includes(phone))) &&
      matches('staff', invoice.seller) && matches('creator', invoice.creator) &&
      matches('payment', invoice.payment) && matches('channel', invoice.channel);
  }).map(invoice => ({
    code: invoice.code, date: invoice.date, time: invoice.time,
    quantity: invoice.items.reduce((total, item) => total + item.quantity, 0),
    revenue: invoice.total, net: invoice.paid,
  }));
}

export type SalesReportRow = ReturnType<typeof salesReportRows>[number];


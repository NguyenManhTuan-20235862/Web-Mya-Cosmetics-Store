import { invoicePreviewCustomers, invoiceSelectFilters, sampleInvoices } from '../orders/invoice-preview-data.js';

export const customerSearchFields = [
  ['q', 'Theo mã, tên, số điện thoại'], ['email', 'Theo email'], ['address', 'Theo địa chỉ'],
  ['note', 'Theo ghi chú'], ['invoice', 'Theo mã hóa đơn'],
] as const;
export type CustomerSearch = Record<typeof customerSearchFields[number][0], string>;
export const customerCreators = invoiceSelectFilters.find(filter => filter.key === 'creator')!.options;
export const customerAreas = invoiceSelectFilters.find(filter => filter.key === 'area')!.options;
export const sampleCustomerGroups = ['Khách thân thiết', 'Khách mua lẻ', 'Đại lý'];
export const customerPreviewDate = '2026-11-25';
export const customerTypes = { person: 'Cá nhân', company: 'Công ty' } as const;
export const customerGenders = { male: 'Nam', female: 'Nữ' } as const;
export const customerInvoiceDefaults = {
  organization: '', identityNumber: '', buyerName: '', address: '', city: '', ward: '',
  email: '', passport: '', bank: '', phone: '', bankAccount: '',
};
export type CustomerInvoiceFields = typeof customerInvoiceDefaults;

export const customerEditableDefaults = {
  phone2: '', ward: '', photo: null as File | null, invoice: customerInvoiceDefaults,
  name: '', phone: '', email: '', address: '', area: '', group: '', birthday: '', note: '', facebook: '', taxCode: '',
  type: 'person' as keyof typeof customerTypes, gender: '' as '' | keyof typeof customerGenders,
};
export type CustomerFields = typeof customerEditableDefaults;
type CustomerTransaction = {
  code: string; invoiceCode: string; date: string; kind: 'sale' | 'return'; amount: number;
};
export type CustomerPreviewRecord = CustomerFields & {
  code: string; created: string; creator: string; active: boolean; debt: number;
  transactions: readonly CustomerTransaction[];
};

function customerTransactions(code: string): CustomerTransaction[] {
  return sampleInvoices.filter(invoice => invoice.customer.code === code && invoice.status === 'COMPLETE')
    .flatMap(invoice => {
      const sale: CustomerTransaction = { code: invoice.code, invoiceCode: invoice.code, date: invoice.date, kind: 'sale', amount: invoice.total };
      if (!invoice.returnCode) return [sale];
      return [sale, { ...sale, code: invoice.returnCode, kind: 'return', amount: Math.min(invoice.total, invoice.items[0]?.price ?? 0) }];
    });
}

export const sampleCustomers: CustomerPreviewRecord[] = [
  {
    ...customerEditableDefaults, code: 'KH000007', name: 'An Nhiên', group: 'Khách mua lẻ',
    created: '2026-11-21', creator: 'Thu Hà', active: false, debt: 0, transactions: [],
  },
  {
    ...customerEditableDefaults, code: 'KH000006', name: 'Khách mẫu', created: '2026-11-21',
    creator: 'Minh Anh', active: true, debt: 0,
    transactions: [{ code: 'HD000026', invoiceCode: 'HD000026', date: '2026-11-21', kind: 'sale', amount: 66_000 }],
  },
  {
    ...customerEditableDefaults, code: 'KH000005', name: 'Công ty An Mộc', type: 'company', group: 'Đại lý',
    created: '2026-11-19', creator: 'Hoàng Nam', active: true, debt: 75_000,
    area: 'TP. Hồ Chí Minh – Quận 3', email: 'anmoc@example.com', note: 'Đối soát cuối tháng',
    transactions: [{ code: 'HD000025', invoiceCode: 'HD000025', date: '2026-11-20', kind: 'sale', amount: 475_000 }],
  },
  ...[...invoicePreviewCustomers].reverse().map((customer, index): CustomerPreviewRecord => ({
    ...customerEditableDefaults, ...customer, group: index % 2 ? 'Khách mua lẻ' : 'Khách thân thiết',
    created: `2026-10-0${8 - index}`, creator: customerCreators[index % customerCreators.length]!,
    active: true, debt: 0, birthday: index < 3 ? `199${index + 2}-11-08` : '',
    gender: 'female', area: customerAreas[index]!, email: `kh${customer.code.slice(-2)}@example.com`,
    address: index === 3 ? '12 Đường Mẫu, Cầu Giấy, Hà Nội' : '',
    note: index === 3 ? 'Ưu tiên nhận hàng buổi chiều' : '',
    transactions: customerTransactions(customer.code),
  })),
];

export const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format;
const formatDate = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
export const dateText = (date: string) => date ? formatDate.format(new Date(date)) : 'Chưa có';

function searchText(value: string) {
  return value.trim().toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd');
}

export const customerDateFields = ['created', 'birthday', 'last', 'sales'] as const;
export type CustomerDateField = typeof customerDateFields[number];

function inDateRange(date: string, params: URLSearchParams, field: CustomerDateField) {
  const from = params.get(`${field}From`);
  const to = params.get(`${field}To`);
  return (!from && !to) || (Boolean(date) && (!from || date >= from) && (!to || date <= to));
}

function inNumberRange(value: number, from: string, to: string) {
  return (!from || !Number.isFinite(Number(from)) || value >= Number(from)) &&
    (!to || !Number.isFinite(Number(to)) || value <= Number(to));
}

function customerMetrics(customer: CustomerPreviewRecord, params: URLSearchParams) {
  const period = customer.transactions.filter(transaction => inDateRange(transaction.date, params, 'sales'));
  const sales = period.reduce((sum, transaction) => sum + (transaction.kind === 'sale' ? transaction.amount : 0), 0);
  const returned = period.reduce((sum, transaction) => sum + (transaction.kind === 'return' ? transaction.amount : 0), 0);
  return { customer, sales, net: sales - returned };
}
export type CustomerListRow = ReturnType<typeof customerMetrics>;

export function filterCustomers(customers: CustomerPreviewRecord[], params: URLSearchParams) {
  const read = (key: string) => params.get(key) ?? '';
  const query = searchText(read('q'));
  const phone = /^[\d\s+().-]+$/.test(query) ? query.replace(/\D/g, '') : '';
  const email = searchText(read('email'));
  const address = searchText(read('address'));
  const note = searchText(read('note'));
  const invoice = searchText(read('invoice'));
  const status = read('status') || 'active';
  const selectKeys = ['group', 'creator', 'type', 'gender', 'area'] as const;
  return customers.map(customer => customerMetrics(customer, params)).filter(({ customer, sales }) => (
    (status === 'all' || (status === 'active' ? customer.active : !customer.active)) &&
    selectKeys.every(key => !read(key) || customer[key] === read(key)) &&
    inDateRange(customer.created, params, 'created') &&
    inDateRange(customer.birthday, params, 'birthday') &&
    inDateRange(customer.transactions[0]?.date ?? '', params, 'last') &&
    inNumberRange(sales, read('salesMin'), read('salesMax')) &&
    inNumberRange(customer.debt, read('debtMin'), read('debtMax')) &&
    (!query || searchText(customer.code).includes(query) || searchText(customer.name).includes(query) ||
      (Boolean(phone) && customer.phone.replace(/\D/g, '').includes(phone))) &&
    searchText(customer.email).includes(email) && searchText(customer.address).includes(address) &&
    searchText(customer.note).includes(note) &&
    (!invoice || customer.transactions.some(transaction => searchText(transaction.invoiceCode).includes(invoice)))
  ));
}

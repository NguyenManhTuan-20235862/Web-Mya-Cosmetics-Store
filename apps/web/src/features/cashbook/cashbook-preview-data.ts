export const funds = { cash: 'Tiền mặt', bank: 'Ngân hàng', wallet: 'Ví điện tử', all: 'Tổng quỹ' } as const;
export type Fund = keyof typeof funds;
export type VoucherFund = Exclude<Fund, 'all'>;

export const voucherKinds = { receipt: 'Phiếu thu', expense: 'Phiếu chi' } as const;
export type VoucherKind = keyof typeof voucherKinds;
export const voucherStatuses = { paid: 'Đã thanh toán', canceled: 'Đã hủy' } as const;
export const partnerTypes = { customer: 'Khách hàng', supplier: 'Nhà cung cấp', staff: 'Nhân viên', other: 'Khác' } as const;
export const debtTypes = { included: 'Tính vào công nợ', excluded: 'Không tính vào công nợ', none: 'Không có công nợ' } as const;
export const categories = {
  receipt: ['Thu tiền khách trả', 'Thu hoàn ứng', 'Thu khác'],
  expense: ['Chi tiền trả NCC', 'Chi tạm ứng', 'Chi vận hành', 'Chi khác'],
} as const;
export const cashStaff = ['Minh Anh', 'Hoàng Nam', 'Thu Hà'] as const;
export const cashSearchFields = [['q', 'Theo mã phiếu'], ['note', 'Theo ghi chú']] as const;
export const previewDate = '2026-11-25T18:53';

type Partner = { type: keyof typeof partnerTypes; name: string; code: string; phone: string };
type SourceDocument = { code: string; kind: 'receipt' | 'invoice'; value: number; prepaid: number };
export type VoucherDraft = {
  code: string; fund: VoucherFund; kind: VoucherKind; date: string; category: string; employee: string;
  partner: Partner; amount: number; note: string; accounted: boolean;
};
export type CashVoucher = VoucherDraft & {
  status: keyof typeof voucherStatuses; creator: string; debt: keyof typeof debtTypes; source?: SourceDocument;
};

export const cashPartners: Partner[] = [
  { type: 'supplier', name: 'Đại lý Hồng Phúc', code: 'NCC0004', phone: '000 000 0201' },
  { type: 'supplier', name: 'Công ty Pharmedic', code: 'NCC0002', phone: '000 000 0202' },
  { type: 'supplier', name: 'Công ty An Mộc', code: 'NCC0003', phone: '000 000 0203' },
  { type: 'customer', name: 'Mai An', code: 'KH000001', phone: '000 000 0101' },
  { type: 'customer', name: 'Bảo Linh', code: 'KH000002', phone: '000 000 0102' },
  { type: 'customer', name: 'Gia Hân', code: 'KH000003', phone: '000 000 0103' },
  { type: 'staff', name: 'Hoàng Nam', code: 'NV000002', phone: '000 000 0102' },
];
const emptyPartner: Partner = { type: 'other', name: '', code: '', phone: '' };

export function draftVoucher(kind: VoucherKind, fund: VoucherFund): VoucherDraft {
  return { kind, fund, code: '', date: previewDate, category: '', employee: cashStaff[0],
    partner: emptyPartner, amount: 0, note: '', accounted: true };
}

const sampleSales = [
  [21, 3_927_000, 0, 3], [20, 3_801_000, 1, 3], [19, 3_606_000, 1, 4], [18, 3_936_000, 0, 3],
  [17, 3_713_000, 0, 5], [16, 2_626_000, 2, 5], [15, 4_378_000, 2, 4], [14, 2_481_000, 0, 4],
  [13, 5_080_000, 1, 5],
] as const;

const cashPayments: CashVoucher[] = sampleSales.flatMap(([day, amount, supplier, customer], index) => {
  const suffix = String(46 - index).padStart(6, '0');
  const date = '2026-11-' + day + 'T12:' + String(17 - index).padStart(2, '0');
  const common = { status: 'paid', creator: cashStaff[0], debt: 'included', date, amount, accounted: false } as const;
  return [
    { ...draftVoucher('expense', 'cash'), ...common, code: 'TTPN' + suffix, category: categories.expense[0],
      partner: cashPartners[supplier]!, source: { code: 'PN' + suffix, kind: 'receipt', value: amount, prepaid: 0 } },
    { ...draftVoucher('receipt', 'cash'), ...common, code: 'TTHD' + suffix, category: categories.receipt[0],
      partner: cashPartners[customer]!, source: { code: 'HD' + suffix, kind: 'invoice', value: amount, prepaid: 0 } },
  ];
});

export const sampleVouchers: CashVoucher[] = [
  ...cashPayments,
  { ...draftVoucher('expense', 'cash'), code: 'PC000021', date: '2026-11-10T09:30', amount: 500_000, category: categories.expense[1],
    partner: cashPartners[6]!, creator: cashStaff[1], debt: 'excluded', status: 'paid', note: 'Tạm ứng vận chuyển hàng' },
  { ...draftVoucher('receipt', 'cash'), code: 'PT000022', date: '2026-11-09T14:20', amount: 500_000, category: categories.receipt[1],
    partner: cashPartners[6]!, creator: cashStaff[0], debt: 'none', status: 'paid', note: 'Hoàn ứng chi phí đóng gói' },
  { ...draftVoucher('receipt', 'cash'), code: 'PT000020', date: '2026-11-08T09:00', amount: 120_000, category: categories.receipt[2],
    partner: cashPartners[3]!, creator: cashStaff[2], debt: 'none', status: 'canceled', note: 'Phiếu nhập trùng' },
  { ...draftVoucher('receipt', 'bank'), code: 'PT000031', date: '2026-11-24T10:10', amount: 1_250_000, category: categories.receipt[0],
    partner: cashPartners[4]!, creator: cashStaff[0], debt: 'included', status: 'paid', note: 'Thanh toán chuyển khoản' },
  { ...draftVoucher('expense', 'bank'), code: 'PC000030', date: '2026-10-31T17:00', amount: 350_000, category: categories.expense[2],
    partner: cashPartners[2]!, creator: cashStaff[0], debt: 'none', status: 'paid' },
  { ...draftVoucher('receipt', 'bank'), code: 'PT000029', date: '2026-10-30T15:25', amount: 1_000_000, category: categories.receipt[2],
    partner: cashPartners[5]!, creator: cashStaff[0], debt: 'none', status: 'paid' },
  { ...draftVoucher('receipt', 'wallet'), code: 'PT000033', date: '2026-11-22T08:40', amount: 230_000, category: categories.receipt[0],
    partner: cashPartners[5]!, creator: cashStaff[2], debt: 'excluded', status: 'paid' },
];

export const cashPeriodLabels = { month: 'Tháng này', previous: 'Tháng trước', all: 'Toàn thời gian' } as const;
export function cashPeriod(params: URLSearchParams): { from: string; to: string } {
  if (params.get('period') === 'custom') return { from: params.get('from') ?? '', to: params.get('to') ?? '' };
  if (params.get('period') === 'all') return { from: '', to: '' };
  if (params.get('period') === 'previous') return { from: '2026-10-01', to: '2026-10-31' };
  return { from: '2026-11-01', to: '2026-11-30' };
}

export function cashFund(params: URLSearchParams): Fund {
  const value = params.get('fund');
  return value === 'bank' || value === 'wallet' || value === 'all' ? value : 'cash';
}

export function cashDateText(value: string) {
  const [date, time] = value.split('T');
  return [date?.split('-').reverse().join('/'), time?.slice(0, 5)].filter(Boolean).join(' ');
}

export const cashMoney = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format;
export const signedValue = (voucher: CashVoucher) => voucher.kind === 'expense' ? -voucher.amount : voucher.amount;

function normalized(value: string) {
  return value.trim().toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd');
}

export function cashChoices(params: URLSearchParams, key: string, fallback: readonly string[]) {
  return params.has(key) ? (params.get(key) ?? '').split(',').filter(Boolean) : fallback;
}

export function cashResults(vouchers: CashVoucher[], params: URLSearchParams) {
  const fund = cashFund(params);
  const { from, to } = cashPeriod(params);
  const kinds = cashChoices(params, 'kind', []);
  const statuses = cashChoices(params, 'status', ['paid']);
  const debts = cashChoices(params, 'debt', Object.keys(debtTypes));
  const matches = (key: string, actual: string) => !params.get(key) || params.get(key) === actual;
  const textMatches = (key: string, actual: string) => normalized(actual).includes(normalized(params.get(key) ?? ''));
  const inFund = vouchers.filter(voucher => fund === 'all' || voucher.fund === fund);
  const opening = from ? inFund.filter(voucher => voucher.status === 'paid' && voucher.date.slice(0, 10) < from)
    .reduce((total, voucher) => total + signedValue(voucher), 0) : 0;
  const rows = inFund.filter(voucher => {
    const day = voucher.date.slice(0, 10);
    return (!from || from <= day) && (!to || day <= to) &&
      (!kinds.length || kinds.includes(voucher.kind)) && statuses.includes(voucher.status) && debts.includes(voucher.debt) &&
      matches('category', voucher.category) && matches('creator', voucher.creator) && matches('employee', voucher.employee) &&
      matches('partnerType', voucher.partner.type) && matches('accounted', String(voucher.accounted)) &&
      textMatches('q', voucher.code) && textMatches('note', voucher.note) &&
      textMatches('partner', voucher.partner.name + ' ' + voucher.partner.code) &&
      voucher.partner.phone.replace(/\D/g, '').includes((params.get('phone') ?? '').replace(/\D/g, ''));
  }).sort((a, b) => b.date.localeCompare(a.date));
  const { income, expense } = rows.reduce((totals, voucher) => {
    if (voucher.status === 'paid') {
      if (voucher.kind === 'receipt') totals.income += voucher.amount;
      else totals.expense -= voucher.amount;
    }
    return totals;
  }, { income: 0, expense: 0 });
  return { rows, opening, income, expense, balance: opening + income + expense };
}


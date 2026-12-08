export const receiptStatuses = {
  DRAFT: 'Phiếu tạm',
  POSTED: 'Đã nhập hàng',
  CANCELLED: 'Đã hủy',
} as const;

export type ReceiptStatus = keyof typeof receiptStatuses;
export const defaultReceiptStatuses: readonly ReceiptStatus[] = ['DRAFT', 'POSTED'];
export const sampleReceiptMonth = '2026-11';

export const suppliers = ['Lotus Distribution', 'Mya Beauty Supply', 'An Nhiên Cosmetics'] as const;
export const creators = ['Minh Anh', 'Thu Hà', 'Hoàng Nam'] as const;

export const receiptProducts = [
  { sku: 'MYA-001', name: 'Sữa rửa mặt dịu nhẹ 150 ml', cost: 104_000 },
  { sku: 'MYA-002', name: 'Kem chống nắng Daily SPF50+ 50 ml', cost: 182_000 },
  { sku: 'MYA-003', name: 'Son dưỡng có màu M03', cost: 94_000 },
  { sku: 'MYA-004', name: 'Tinh chất phục hồi B5 30 ml', cost: 106_000 },
  { sku: 'MYA-005', name: 'Nước tẩy trang dịu nhẹ 400 ml', cost: 102_000 },
];

type ReceiptProduct = (typeof receiptProducts)[number];
export type ReceiptLine = { product: ReceiptProduct; quantity: number; cost: number };

export type SampleReceipt = {
  code: string;
  date: string;
  time: string;
  status: ReceiptStatus;
  supplier: string;
  supplierCode: string;
  creator: string;
  receiver: string;
  invoice: string;
  note: string;
  lines: ReceiptLine[];
  total: number;
  paid: number;
};

const batch: readonly { day: number; status: ReceiptStatus; quantities: readonly [number, number] }[] = [
  { day: 24, status: 'DRAFT', quantities: [12, 6] },
  { day: 24, status: 'POSTED', quantities: [20, 15] },
  { day: 23, status: 'POSTED', quantities: [8, 9] },
  { day: 23, status: 'CANCELLED', quantities: [4, 6] },
  { day: 22, status: 'POSTED', quantities: [16, 20] },
  { day: 22, status: 'DRAFT', quantities: [10, 10] },
  { day: 21, status: 'POSTED', quantities: [24, 18] },
  { day: 21, status: 'POSTED', quantities: [30, 12] },
  { day: 20, status: 'POSTED', quantities: [30, 20] },
  { day: 20, status: 'POSTED', quantities: [8, 12] },
  { day: 19, status: 'DRAFT', quantities: [6, 5] },
  { day: 19, status: 'POSTED', quantities: [15, 10] },
  { day: 18, status: 'POSTED', quantities: [9, 20] },
  { day: 17, status: 'CANCELLED', quantities: [4, 10] },
  { day: 16, status: 'POSTED', quantities: [10, 16] },
  { day: 15, status: 'POSTED', quantities: [18, 22] },
  { day: 14, status: 'POSTED', quantities: [15, 12] },
  { day: 13, status: 'POSTED', quantities: [25, 15] },
  { day: 12, status: 'POSTED', quantities: [18, 10] },
];

export function receiptTotal(lines: readonly ReceiptLine[]) {
  return lines.reduce((sum, line) => sum + line.quantity * line.cost, 0);
}

export const sampleReceipts = batch.map<SampleReceipt>(({ day, status, quantities }, index) => {
  const number = batch.length - index;
  const lines = quantities.map((quantity, lineIndex) => {
    const product = receiptProducts[(index + lineIndex) % receiptProducts.length]!;
    return { product, quantity, cost: product.cost };
  });
  const total = receiptTotal(lines);
  return {
    code: `PN${String(number).padStart(6, '0')}`,
    date: `2026-11-${day}`,
    time: index % 2 === 0 ? '14:20' : '09:15',
    status,
    supplier: suppliers[index % suppliers.length]!,
    supplierCode: `NCC${String(index % suppliers.length + 1).padStart(4, '0')}`,
    creator: creators[index % creators.length]!,
    receiver: status === 'POSTED' ? creators[(index + 1) % creators.length]! : '',
    invoice: status === 'POSTED' ? `HD-${String(number + 120).padStart(5, '0')}` : '',
    note: status === 'DRAFT' ? 'Chờ đối chiếu số lượng trên phiếu giao hàng.' :
      status === 'CANCELLED' ? 'Nhà cung cấp đổi lịch giao hàng.' : '',
    lines,
    total,
    paid: status === 'POSTED' ? (index % 3 === 0 ? Math.floor(total / 2) : total) : 0,
  };
});

export function receiptAmountDue(receipt: SampleReceipt) {
  return receipt.status === 'CANCELLED' ? 0 : Math.max(0, receipt.total - receipt.paid);
}

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'UTC' });

export function formatReceiptMoney(value: number) {
  return money.format(value);
}

export function formatReceiptDate(value: string) {
  return date.format(new Date(value));
}

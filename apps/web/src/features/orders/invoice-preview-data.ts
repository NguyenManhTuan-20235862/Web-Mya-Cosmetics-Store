export const invoiceStatuses = {
  PROCESSING: 'Đang xử lý', COMPLETE: 'Hoàn thành', UNDELIVERED: 'Không giao được', CANCELLED: 'Đã hủy',
} as const;
type InvoiceStatus = keyof typeof invoiceStatuses;

export const invoiceCheckGroups = [
  { key: 'delivery', label: 'Giao hàng', options: { pickup: 'Không giao hàng', delivery: 'Giao hàng' }, defaults: ['pickup', 'delivery'] },
  { key: 'status', label: 'Trạng thái hóa đơn', options: invoiceStatuses, defaults: ['PROCESSING', 'COMPLETE'] },
  { key: 'returns', label: 'Trạng thái trả hàng', options: { none: 'Không trả hàng', returned: 'Có trả hàng' }, defaults: ['none', 'returned'] },
] as const;
export type InvoiceCheckKey = typeof invoiceCheckGroups[number]['key'];

const shippingStatuses = ['Chờ giao hàng', 'Đang giao hàng', 'Đã giao hàng', 'Giao hàng thất bại'] as const;
const partners = ['Mya giao nội thành', 'Giao hàng nhanh', 'Viettel Post'] as const;
const areas = ['Hà Nội – Cầu Giấy', 'Hà Nội – Hoàn Kiếm', 'TP. Hồ Chí Minh – Quận 3', 'Đà Nẵng – Hải Châu'] as const;
const payments = ['Tiền mặt', 'Chuyển khoản', 'Thẻ', 'Thu hộ (COD)'] as const;
const staff = ['Minh Anh', 'Thu Hà', 'Hoàng Nam'] as const;
const priceLists = ['Bảng giá chung', 'Bảng giá khách thân thiết'] as const;
const channels = ['Cửa hàng', 'Website', 'Mạng xã hội'] as const;

export const invoiceSelectFilters = [
  { key: 'shippingStatus', label: 'Trạng thái giao hàng', hint: 'Chọn trạng thái', options: shippingStatuses },
  { key: 'partner', label: 'Đối tác giao hàng', hint: 'Chọn đối tác giao hàng', options: partners },
  { key: 'area', label: 'Khu vực giao hàng', hint: 'Chọn Tỉnh/TP – Quận/Huyện', options: areas },
  { key: 'payment', label: 'Phương thức thanh toán', hint: 'Chọn phương thức thanh toán', options: payments },
  { key: 'creator', label: 'Người tạo', hint: 'Chọn người tạo', options: staff },
  { key: 'seller', label: 'Người bán', hint: 'Chọn người bán', options: staff },
  { key: 'priceList', label: 'Bảng giá', hint: 'Chọn bảng giá', options: priceLists },
  { key: 'channel', label: 'Kênh bán', hint: 'Chọn kênh bán', options: channels },
] as const;
export type InvoiceSelectKey = typeof invoiceSelectFilters[number]['key'];

export const invoicePreviewCustomers = [
  { code: 'KH000001', name: 'Mai An', phone: '000 000 0101' },
  { code: 'KH000002', name: 'Bảo Linh', phone: '000 000 0102' },
  { code: 'KH000003', name: 'Gia Hân', phone: '000 000 0103' },
  { code: 'KH000004', name: 'Thu Ngân', phone: '000 000 0104' },
] as const;

export const invoicePreviewProducts = [
  { sku: 'MYA-001', name: 'Sữa rửa mặt dịu nhẹ 150 ml', price: 189_000 },
  { sku: 'MYA-002', name: 'Kem chống nắng Daily SPF50+ 50 ml', price: 315_000 },
  { sku: 'MYA-003', name: 'Son dưỡng có màu M03', price: 140_000 },
  { sku: 'MYA-004', name: 'Tinh chất phục hồi B5 30 ml', price: 325_000 },
  { sku: 'MYA-005', name: 'Nước tẩy trang dịu nhẹ 400 ml', price: 225_000 },
] as const;

export const invoicePreviewMonth = '2026-11';
const sampleSize = 24;

export const sampleInvoices = Array.from({ length: sampleSize }, (_, index) => {
  const number = sampleSize - index;
  const code = String(number).padStart(6, '0');
  const date = `${invoicePreviewMonth}-${String(number).padStart(2, '0')}`;
  const time = `${String(16 - index % 8).padStart(2, '0')}:${String((42 + index * 7) % 60).padStart(2, '0')}`;
  const status: InvoiceStatus = index === 4 || index === 17 ? 'UNDELIVERED'
    : index === 8 || index === 22 ? 'CANCELLED' : index % 3 === 1 ? 'PROCESSING' : 'COMPLETE';
  const shipped = index % 2 === 1 || status === 'UNDELIVERED';
  const items = [
    { ...invoicePreviewProducts[index % invoicePreviewProducts.length]!, quantity: 1 + index % 4 },
    { ...invoicePreviewProducts[(index + 1) % invoicePreviewProducts.length]!, quantity: 1 + index % 3 },
  ];
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discount = index % 4 === 0 ? 10_000 : 0;
  const total = subtotal - discount;
  const shippingStatus = status === 'COMPLETE' ? shippingStatuses[2]
    : status === 'UNDELIVERED' ? shippingStatuses[3]
      : index % 4 === 1 ? shippingStatuses[0] : shippingStatuses[1];

  return {
    code: 'HD' + code, date, time, status, items, subtotal, discount, total,
    customer: invoicePreviewCustomers[index % invoicePreviewCustomers.length]!,
    returnCode: status === 'COMPLETE' && index % 7 === 1 ? 'TH' + code : '',
    delivery: shipped ? 'delivery' : 'pickup',
    shippingStatus: shipped && status !== 'CANCELLED' ? shippingStatus : '',
    deliveryDate: shipped && status === 'COMPLETE' ? date : '',
    partner: shipped ? partners[index % partners.length]! : '',
    area: shipped ? areas[index % areas.length]! : '',
    payment: payments[index % payments.length]!,
    paid: status === 'COMPLETE' ? total : 0,
    creator: staff[index % staff.length]!,
    seller: staff[(index + 1) % staff.length]!,
    priceList: priceLists[index % priceLists.length]!,
    channel: channels[index % channels.length]!,
  };
});

export type SampleInvoice = typeof sampleInvoices[number];
export const formatInvoiceMoney = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format;
export const formatInvoiceDate = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC',
}).format;

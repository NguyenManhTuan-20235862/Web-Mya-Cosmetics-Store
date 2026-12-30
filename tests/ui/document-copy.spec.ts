import { expect, test, type Page } from '@playwright/test';

const id = (n: number) => '30000000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = '2026-12-20T08:00:00Z';
const [booking, invoice, posReturn, shipReturn, shipment, product, box, warehouse, customer, line, other] =
  Array.from({ length: 11 }, (_, n) => id(n + 1)) as [string, string, string, string, string, string, string, string, string, string, string];
const item = { productId: product, unitId: box, sku: 'M1', name: 'Son', unitName: 'Hộp', factor: 1, onHand: 12, unitPriceVnd: '30000', primaryImageId: null, bookedQuantity: '0' };
const paged = (items: object[]) => ({ items, total: items.length, page: 1, pageSize: 20 });
const invoiceRow = { id: invoice, code: 'HD000001', warehouseId: warehouse, status: 'COMPLETED', completedAt: at, totalVnd: '20000', bookingCode: null, customerId: customer, customerCode: 'KH1',
  customerName: 'An', sellerId: null, sellerName: null, sourceKind: 'POS', createdByName: 'Người lập', starred: false, note: null, goodsVnd: '20000', shippingVnd: '0',
  grossVnd: '20000', discountVnd: '0', paidVnd: '5000', receivableVnd: '15000', hasReturn: false, returnCodes: [], shipmentId: null, shipmentCode: null, shipmentState: null,
  provinceCode: null, wardCode: null, paymentMethods: ['CASH'], priceListId: null, priceListName: null, metadataVersion: 0,
  lines: [{ id: line, productId: product, sku: 'M1', name: 'Son', unitName: 'Hộp', factor: 1, quantity: 2, quantityBase: 2, unitPriceVnd: '10000', netVnd: '20000', note: null }], store: null };
const returnRow = (extra: object) => ({ id: posReturn, code: 'TH000001', invoiceId: invoice, invoiceCode: 'HD000001', completedAt: at, customerCode: 'KH1', customerName: 'An', sellerId: null,
  sellerName: null, createdByName: 'Người lập', sourceKind: 'POS', shipmentId: null, returnValueVnd: '20000', paidRefundVnd: '0', note: null, status: 'COMPLETED', starred: false,
  reason: 'Đổi màu', hasPosting: true, lines: [], payments: [], ...extra });
const shipmentRow = { id: shipment, invoiceId: invoice, code: 'VD000001', invoiceCode: 'HD000001', state: 'PENDING', invoiceStatus: 'PROCESSING', createdAt: at, version: 1, recipient: 'An',
  phone: '0901000111', address: 'Số 1 đường A', customerName: 'An', warehouseId: warehouse, expectedAt: null, totalVnd: '20000', shippingVnd: '0', codVnd: '20000', codReceivedVnd: '0',
  codRemainingVnd: '20000', sellerId: null, sellerName: null, province: null, ward: null, cancellable: true, allowed: [], lines: [], events: [], returnItems: [], assignmentHistory: [] };
const draft = (kind: 'BOOKING' | 'INVOICE') => ({ kind, status: 'DRAFT', sourceId: id(50), customerId: customer, lines: [{ productId: product, unitId: box, quantity: 2 }] });
const returned = { kind: 'RETURN', status: 'DRAFT', sourceId: posReturn, invoiceId: invoice, customerId: customer, adjusted: true,
  lines: [{ productId: product, unitId: box, quantity: 1, invoiceLineId: line, sourceQuantity: 2, quantityRemaining: 1 }] };

async function open(page: Page, url: string, replies: Record<string, unknown>, role: 'ADMIN' | 'STAFF' = 'ADMIN', permissions: string[] = []) {
  const all: Record<string, unknown> = {
    session: { id: id(99), role, displayName: 'Kiểm thử', permissions, enabledModules: ['goods', 'stocktake', 'sales', 'reports'], cashbookWorkspace: role === 'ADMIN' },
    sellers: [], 'settings/delivery': { defaultDelivery: false, version: 1 }, 'invoices/filter-options': { creators: [], priceLists: [] }, 'sales-returns/filter-options': { creators: [] },
    'pos/options': { warehouses: [{ id: other, name: 'Kho khác' }, { id: warehouse, name: 'Kho chính' }], priceLists: [], banks: [] }, 'pos/items': paged([item]),
    invoices: paged([invoiceRow]), ['invoices/' + invoice]: invoiceRow, ...replies };
  await page.route('**/api/v1/**', route => {
    const reply = all[new URL(route.request().url()).pathname.replace('/api/v1/', '')];
    return reply ? route.fulfill({ json: reply }) : route.fulfill({ status: 404, json: { detail: 'Không có dữ liệu mẫu' } });
  });
  await page.goto(url);
}

test('Hóa đơn: cột còn phải thu và sao chép sang giỏ mới theo giá hiện tại', async ({ page }) => {
  const writes: string[] = [];
  page.on('request', request => { if (request.method() !== 'GET') writes.push(request.url()); });
  await open(page, '/orders/invoices', { ['sales-documents/POS_INVOICE/' + invoice + '/copy-draft']: draft('INVOICE'),
    'sales-list-preferences/INVOICE': { columns: ['code', 'receivableVnd'], availableColumns: ['code', 'receivableVnd'], defaultColumns: ['code'] } });
  await expect(page.getByRole('columnheader', { name: 'Còn phải thu' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Bảng hóa đơn' })).toContainText('15.000');
  await page.getByRole('button', { name: 'HD000001', exact: true }).click();
  await page.getByRole('link', { name: 'Sao chép' }).click();
  await expect(page.getByText('Đã chép khách và hàng từ HD000001, giá theo Bảng giá chung hiện tại.')).toBeVisible();
  await expect(page).toHaveURL(/\/orders\/pos$/);
  await expect(page.getByLabel('Số lượng')).toHaveValue('2');
  await expect(page.getByRole('group', { name: 'Khách hàng', exact: true })).toContainText('KH1');
  await expect(page.getByRole('combobox', { name: 'Kho', exact: true })).toHaveValue(warehouse);
  await expect(page.locator('.pos-due')).toContainText('60.000');
  await expect(page.getByLabel('Tiền mặt khách đưa')).toHaveValue('');
  expect(writes).toEqual([]);
});

test('Hóa đơn giao: mở Bán giao hàng, không chép người nhận; lỗi thì cho mở hóa đơn trống', async ({ page }) => {
  await open(page, '/orders/pos?mode=delivery&copy=' + invoice, { ['sales-documents/DELIVERY_INVOICE/' + invoice + '/copy-draft']: draft('INVOICE') });
  await expect(page.getByRole('heading', { name: 'Bán giao hàng' })).toBeVisible();
  await expect(page.getByLabel('Số lượng')).toHaveValue('2');
  await expect(page.getByLabel('Địa chỉ giao')).toHaveValue('');
  await page.goto('/orders/pos?copy=' + invoice);
  await expect(page.getByRole('alert')).toHaveText('Không có dữ liệu mẫu');
  await page.getByRole('button', { name: 'Mở hóa đơn trống' }).click();
  await expect(page.getByText('Chưa có hàng.', { exact: true })).toBeVisible();
});

test('Phiếu đặt: sao chép mở phiếu mới với khách và hàng, chỉ tạo khi bấm lưu', async ({ page }) => {
  const saved: Record<string, unknown>[] = [];
  await open(page, '/orders/bookings', { ['sales-documents/BOOKING/' + booking + '/copy-draft']: draft('BOOKING'), ['customers/' + customer + '/addresses']: { items: [] }, 'bookings/price-lists': { priceLists: [] } }, 'STAFF', ['booking.view', 'booking.create', 'product.view', 'product.saleprice.view', 'customer.view']);
  await page.route(/\/api\/v1\/bookings(?:\?.*)?$/, route => {
    if (route.request().method() === 'POST') { saved.push(route.request().postDataJSON()); return route.fulfill({ status: 201, json: { id: other, code: 'DH000002', status: 'DRAFT' } }); }
    return route.fulfill({ json: { items: [{ id: booking, code: 'DH000001', status: 'CANCELLED', note: 'Ghi chú cũ', createdAt: at, customer: { id: customer, code: 'KH1', name: 'An' }, version: 1,
      lines: [{ productId: product, unitId: box, sku: 'M1', name: 'Son', quantity: 2, quantityBase: 2, unit: 'Hộp', unitPriceVnd: '10000', netVnd: '15000' }] }] } });
  });
  await page.getByRole('button', { name: 'DH000001', exact: true }).click();
  await page.getByRole('button', { name: 'Sao chép' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Đặt hàng' })).toBeVisible();
  await expect(page.getByLabel('Số lượng M1 (Hộp)')).toHaveValue('2');
  await expect(page.getByText('KH1 · An')).toBeVisible();
  await expect(page.getByLabel('Ghi chú', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Ghi chú dòng 1', { exact: true })).toHaveValue('');
  expect(saved).toEqual([]);
  await page.getByRole('button', { name: 'Lưu phiếu tạm' }).click();
  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0]).toMatchObject({ customerId: customer, note: '', lines: [{ productId: product, unitId: box, quantity: 2 }] });
  expect(saved[0]).not.toHaveProperty('documentDiscount');
});

test('Trả hàng bán: điền sẵn phần còn trả được, vẫn phải nhập lý do và xác nhận', async ({ page }) => {
  await open(page, '/orders/sales-returns', { 'sales-returns': paged([returnRow({})]), ['sales-returns/' + posReturn]: returnRow({}),
    ['sales-documents/POS_RETURN/' + posReturn + '/copy-draft']: returned,
    'sales-returns/exchange-options': { warehouses: [], banks: [], priceLists: [], funds: [] },
    'sales-returns/exchange-source': { warehouseId: warehouse, invoiceCode: 'HD000001', lines: [{ invoiceLineId: line, sku: 'M1', name: 'Son', unitName: 'Hộp', unitPriceVnd: '10000',
      netVnd: '20000', quantitySold: 2, quantityRemaining: 1 }] } });
  await page.getByRole('button', { name: 'TH000001', exact: true }).click();
  await page.getByRole('link', { name: 'Sao chép' }).click();
  await expect(page.getByText(/số lượng giảm theo phần còn trả được/)).toBeVisible();
  await expect(page.getByLabel('Số lượng trả M1')).toHaveValue('1');
  await expect(page.getByLabel('Lý do trả hàng')).toHaveValue('');
  await expect(page.getByRole('button', { name: /^Trả hàng \(F9\)/ })).toBeDisabled();
});

test('Trả hàng đơn giao: sao chép mở đúng vận đơn với số lượng điền sẵn', async ({ page }) => {
  const row = returnRow({ id: shipReturn, sourceKind: 'DELIVERY', shipmentId: shipment });
  const delivered = { ...shipmentRow, state: 'DELIVERED', invoiceStatus: 'COMPLETED', cancellable: false };
  await open(page, '/orders/sales-returns', { 'sales-returns': paged([row]), ['sales-returns/' + shipReturn]: row, shipments: paged([delivered]), ['shipments/' + shipment]: delivered,
    ['sales-documents/DELIVERY_RETURN/' + shipReturn + '/copy-draft']: { ...returned, sourceId: shipReturn, adjusted: false },
    ['shipments/' + shipment + '/sales-return-options']: { debtVnd: '0', returns: [], lines: [{ invoiceLineId: line, sku: 'M1', name: 'Son', unitName: 'Hộp', quantity: 2, previous: 1, remaining: 1, netVnd: '20000' }] } });
  await page.getByRole('button', { name: 'TH000001', exact: true }).click();
  await page.getByRole('button', { name: 'Sao chép' }).click();
  await expect(page).toHaveURL(new RegExp('/orders/shipments\\?id=' + shipment));
  await expect(page.getByRole('region', { name: 'Chi tiết vận đơn' }).getByRole('button', { name: 'Trả hàng' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel(/^M1 · Son/)).toHaveValue('1');
  await expect(page.getByRole('button', { name: 'Ghi nhận hàng trả' })).toBeDisabled();
});

test('Vận đơn: sửa người nhận, giữ nội dung khi người khác vừa sửa', async ({ page }) => {
  const sent: Record<string, unknown>[] = [];
  let version = 1;
  const metadata = () => ({ id: shipment, kind: 'SHIPMENT', version: version - 1, note: null, canEditSeller: true, canEditRecipient: true, shipmentVersion: version,
    recipient: { name: version === 1 ? 'An' : 'Bình', phone: '0901000111', address: 'Số 1 đường A', provinceCode: null, wardCode: null }, expectedAt: '2026-12-25T02:00:00.000Z' });
  await open(page, '/orders/shipments?id=' + shipment, { shipments: paged([shipmentRow]), ['shipments/' + shipment]: shipmentRow,
    'customer-administrative-areas': { items: [{ code: '01', name: 'Hà Nội' }] } });
  await page.route('**/api/v1/sales-documents/SHIPMENT/*/metadata', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: metadata() });
    sent.push(route.request().postDataJSON());
    if (sent.length === 1) { version = 2; return route.fulfill({ status: 409, json: { code: 'SALES_METADATA_CHANGED', detail: 'Chứng từ đã thay đổi. Hãy tải lại.' } }); }
    return route.fulfill({ json: metadata() });
  });
  await page.getByRole('region', { name: 'Chi tiết vận đơn' }).getByRole('button', { name: 'Chỉnh sửa' }).click();
  const dialog = page.getByRole('dialog', { name: 'Sửa thông tin giao hàng' });
  await expect(dialog.getByLabel('Dự kiến giao (giờ Việt Nam)')).toHaveValue('2026-12-25T09:00');
  const save = dialog.getByRole('button', { name: 'Lưu', exact: true }), phone = dialog.getByLabel(/^Điện thoại nhận/);
  await expect(save).toBeDisabled();
  await phone.fill('09-01');
  await expect(page.getByText('Nhập 7 đến 15 chữ số.')).toBeVisible();
  await phone.fill('0902000222');
  await dialog.getByLabel('Tỉnh/Thành phố').selectOption('01');
  await expect(save).toBeDisabled();
  await dialog.getByLabel('Tỉnh/Thành phố').selectOption('');
  await save.click();
  await expect(page.getByText('Bản đang lưu: Bình')).toBeVisible();
  await expect(phone).toHaveValue('0902000222');
  await save.click();
  await expect(phone).toHaveCount(0);
  expect(sent).toEqual([1, 2].map(n => ({ expectedVersion: n - 1, expectedShipmentVersion: n,
    recipient: { name: 'An', phone: '0902000222', address: 'Số 1 đường A', provinceCode: null, wardCode: null } })));
});

test('Nhân viên không có quyền tạo thì không thấy nút sao chép phiếu đặt', async ({ page }) => {
  await open(page, '/orders/bookings', { bookings: { items: [{ id: booking, code: 'DH000001', status: 'OPEN', note: '', createdAt: at, customer: null, lines: [] }] } }, 'STAFF', ['booking.view', 'product.view', 'product.saleprice.view']);
  await page.getByRole('button', { name: 'DH000001', exact: true }).click();
  await expect(page.getByRole('article', { name: 'Chi tiết phiếu đặt DH000001' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sao chép' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Sao chép' })).toHaveCount(0);
});

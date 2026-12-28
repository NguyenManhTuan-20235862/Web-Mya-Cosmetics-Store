import { expect, test, type Page } from '@playwright/test';

const id = (n: number) => '30000000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = '2026-12-20T08:00:00Z';
const columns = (names: string[]) => ({ columns: names, availableColumns: names, defaultColumns: names });
const lines = [{ id: id(60), invoiceLineId: id(60), productId: id(61), sku: 'SP1', currentSku: 'SP1', name: 'Nước tẩy trang cho da nhạy cảm 400ml', unitName: 'Chai', factor: 1, quantity: 2, quantityBase: 2,
  unitPriceVnd: '185000', netVnd: '370000' }];
const row = { id: id(20), code: 'TH000020', invoiceId: id(1), invoiceCode: 'HD000001', completedAt: at, status: 'COMPLETED', customerCode: null, customerName: null, returnValueVnd: '370000',
  paidRefundVnd: '0', sellerId: null, sellerName: 'Nguyễn Thị Lan', sourceKind: 'POS', createdByName: 'Lan', starred: false, note: null, metadataVersion: 1, createdBy: id(80), customerId: null,
  shipmentId: null, returnKind: 'CUSTOMER_RETURN', pendingRefund: true, exchangeId: id(23), exchangeInvoiceId: null, exchangeInvoiceCode: null, exchangeCreditVnd: '220000' };
const invoice = { id: id(1), code: 'HD000001', status: 'COMPLETED', completedAt: at, totalVnd: '370000', customerCode: null, customerName: null, customerId: null, sellerId: null, sellerName: 'Nguyễn Thị Lan',
  sourceKind: 'POS', createdByName: 'Lan', starred: false, note: null, goodsVnd: '370000', shippingVnd: '0', paidVnd: '370000', receivableVnd: '0', shipmentId: null, lines };
const shipment = { id: id(30), code: 'VD000030', invoiceId: id(1), invoiceCode: 'HD000001', state: 'DELIVERED', invoiceStatus: 'COMPLETED', createdAt: at, version: 1, sellerName: 'Nguyễn Thị Lan', sellerId: null,
  creatorName: 'Lan', recipient: 'Khách thử', phone: '0900000001', address: '1 Phố Thử', customerId: null, codVnd: '0', codRemainingVnd: '0', shippingVnd: '0', cancellable: false, lines, events: [], returnItems: [],
  assignmentHistory: [], allowed: [], assignable: false, assigneeId: null, assigneeName: null, payments: [], expectedAt: null, codReceivedVnd: '0', carrierShortfallVnd: '0', carrierDebtVnd: '0' };

async function open(page: Page, path: string) {
  const replies: Record<string, unknown> = {
    session: { id: id(99), role: 'ADMIN', displayName: 'Kiểm thử', permissions: [], enabledModules: ['goods', 'stocktake', 'sales', 'reports'], cashbookWorkspace: true }, sellers: [],
    'sales-returns': { items: [row], total: 1, page: 1, pageSize: 20 }, 'sales-returns/filter-options': { creators: [] }, ['sales-returns/' + row.id]: { ...row, reason: 'Đổi loại', hasPosting: true, refundRemainingVnd: '150000', lines, payments: [] },
    'sales-list-preferences/RETURN': columns(['code', 'sellerName', 'returnValueVnd', 'status']), 'sales-list-preferences/INVOICE': columns(['code', 'sellerName', 'totalVnd']),
    'sales-returns/exchange-options': { warehouses: [], banks: [], priceLists: [], funds: [{ id: id(8), kind: 'CASH', name: 'Quỹ cửa hàng' }] },
    invoices: { items: [invoice], total: 1, page: 1, pageSize: 20 }, 'invoices/filter-options': { creators: [], priceLists: [] }, ['invoices/' + invoice.id]: invoice,
    shipments: { items: [shipment], total: 1, page: 1, pageSize: 20 }, ['shipments/' + shipment.id]: shipment,
  };
  await page.route('**/api/v1/**', route => {
    const key = new URL(route.request().url()).pathname.replace('/api/v1/', '');
    return key in replies ? route.fulfill({ json: replies[key] }) : route.fulfill({ status: 404, json: { detail: 'Không có dữ liệu thử' } });
  });
  await page.goto(path);
}

test('Phiếu đổi chờ hoàn tiền: nhãn cảnh báo và số tiền còn phải hoàn trước khi xác nhận', async ({ page }) => {
  await open(page, '/orders/sales-returns');
  await expect(page.getByRole('row', { name: /TH000020/ }).locator('.work-badge')).toHaveAttribute('data-tone', 'warning');
  await page.getByRole('button', { name: 'TH000020', exact: true }).click();
  const detail = page.getByRole('region', { name: 'Chi tiết phiếu trả' });
  await expect(detail.locator('.work-detail-head .work-badge')).toHaveAttribute('data-tone', 'warning');
  await detail.getByRole('button', { name: 'Hoàn tiền', exact: true }).click();
  await expect(detail.getByText(/Còn phải hoàn/)).toContainText('150.000');
});

test('Form trả hàng thay vùng danh sách, quay lại vẫn giữ nội dung đang nhập', async ({ page }) => {
  await open(page, '/orders/sales-returns');
  const list = page.getByRole('region', { name: 'Danh sách phiếu trả' });
  await page.getByRole('button', { name: 'Lập phiếu trả' }).click();
  await expect(list).toHaveCount(0);
  await expect(page.getByLabel('Mã hóa đơn gốc', { exact: true })).toBeFocused();
  await page.getByLabel('Mã hóa đơn gốc', { exact: true }).fill('HD00');
  await page.getByRole('button', { name: 'Quay lại' }).click();
  await expect(list).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lập phiếu trả' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Mã hóa đơn gốc', { exact: true })).toHaveValue('HD00');
});

for (const width of [390, 768, 1440]) test(`Trả nhanh và Đổi hàng không trôi ngang ở ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 });
  await open(page, '/orders/sales-returns');
  for (const name of ['Trả nhanh', 'Đổi hàng (F7)', 'Lập phiếu trả']) {
    await page.getByRole('button', { name, exact: true }).click();
    const wide = await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('.receipt-entry-lines, .receipt-entry-lines .work-scroll')].filter(node => node.scrollWidth > node.clientWidth + 1).length);
    expect(wide, name).toBe(0);
    await page.getByRole('button', { name: 'Quay lại' }).click();
  }
});

test('Hóa đơn trên điện thoại: dòng hàng thành thẻ, người bán nằm trong khối thông tin', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/orders/invoices');
  await page.getByRole('button', { name: 'HD000001', exact: true }).click();
  const detail = page.getByRole('region', { name: 'Chi tiết hóa đơn' }), goods = detail.getByRole('region', { name: 'Dòng hàng' });
  await expect(goods.locator('td[data-label="Thành tiền"]')).toBeVisible();
  expect(await goods.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await expect(detail.locator('.work-facts .seller-edit')).toContainText('Nguyễn Thị Lan');
  await detail.getByText('Sửa người bán', { exact: true }).click();
  await expect(detail.getByLabel('Lý do sửa người bán')).toBeVisible();
});

test('Vận đơn: kỳ mặc định không tính là bộ lọc, trạng thái là nhãn cạnh mã', async ({ page }) => {
  await open(page, '/orders/shipments');
  const filter = page.getByRole('button', { name: /^Bộ lọc/ });
  await expect(filter).toHaveText('Bộ lọc');
  await page.getByLabel('Từ ngày').fill('2026-01-01');
  await expect(filter).toContainText('1');
  await page.getByRole('button', { name: 'VD000030', exact: true }).click();
  const head = page.locator('.work-detail-head');
  await expect(head.getByRole('heading', { name: 'Vận đơn VD000030' })).toBeVisible();
  await expect(head.locator('.work-badge')).toHaveText('Giao thành công');
});

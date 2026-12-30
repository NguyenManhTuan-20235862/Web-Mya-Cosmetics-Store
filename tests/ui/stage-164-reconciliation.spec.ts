import { expect, test, type Page } from '@playwright/test';
import { lineMenu } from './pos-cart.js';

const id = (n: number) => '16400000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = '2026-12-20T08:00:00Z';
const session = { id: id(900), role: 'ADMIN', displayName: 'Quản trị mẫu', permissions: [], enabledModules: ['goods', 'stocktake', 'sales', 'reports'], cashbookWorkspace: true };
const booking = (n: number) => ({ id: id(n), code: 'DH' + n, status: 'OPEN', createdAt: at, customer: null,
  lines: [], sellerName: null, totalVnd: '20000', paidVnd: '0', note: 'Gói quà' });
const invoice = (n: number) => ({ id: id(n), code: 'HD' + n, status: 'COMPLETED', completedAt: at, totalVnd: '20000',
  customerCode: 'KH-MAU', customerName: 'Khách mẫu', sellerName: null, sourceKind: 'POS', createdByName: 'Người lập mẫu', note: null,
  goodsVnd: '20000', shippingVnd: '0', grossVnd: '20000', discountVnd: '0', paidVnd: '20000', hasReturn: false, returnCodes: [], paymentMethods: ['CASH'] });
const returned = (n: number) => ({ id: id(n), code: 'TH' + n, invoiceId: id(100), invoiceCode: 'HD100', completedAt: at, status: 'COMPLETED',
  customerCode: 'KH-MAU', customerName: 'Khách mẫu', returnValueVnd: '20000', paidRefundVnd: '0', sellerName: null, sourceKind: 'DELIVERY',
  createdByName: 'Người lập mẫu', note: 'Gói quà', shipmentId: id(199), returnKind: 'CUSTOMER_RETURN' });
const shipment = (n: number) => ({ id: id(n), code: 'VD' + n, invoiceCode: 'HD' + n, state: 'PENDING', invoiceStatus: 'COMPLETED',
  createdAt: new Date(Date.parse(at) + n * 60_000).toISOString(), sellerName: null, assigneeName: null, codVnd: '20000', shippingVnd: '0' });

async function open(page: Page, data: Record<string, unknown> = {}) {
  const replies: Record<string, unknown> = { session, sellers: [], 'customer-administrative-areas': { items: [] },
    'invoices/filter-options': { creators: [], priceLists: [] }, 'sales-returns/filter-options': { creators: [] }, ...data };
  await page.route('**/api/v1/**', route => {
    const key = new URL(route.request().url()).pathname.replace('/api/v1/', '');
    return Object.hasOwn(replies, key) ? route.fulfill({ json: replies[key] })
      : route.fulfill({ status: 404, json: { detail: 'Không có dữ liệu mẫu' } });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
}

const directoryCases = [
  { endpoint: 'bookings', pagePath: '/orders/bookings', make: booking, prefix: 'DH', item: 'phiếu đặt', search: 'Mã phiếu đặt', submit: true },
  { endpoint: 'invoices', pagePath: '/orders/invoices', make: invoice, prefix: 'HD', item: 'hóa đơn', search: 'Mã hóa đơn', submit: false },
  { endpoint: 'sales-returns', pagePath: '/orders/sales-returns', make: returned, prefix: 'TH', item: 'phiếu trả', search: 'Mã phiếu trả', submit: true },
] as const;

for (const c of directoryCases) test(`${c.prefix}: giữ chọn qua hai trang, xuất đúng hai ID, đổi truy vấn bỏ chọn`, async ({ page }) => {
  await open(page);
  const exports: unknown[] = [];
  await page.route('**/api/v1/' + c.endpoint + '*', route => {
    const url = new URL(route.request().url());
    if (url.pathname !== '/api/v1/' + c.endpoint) return route.fallback();
    const p = Number(url.searchParams.get('page') ?? 1);
    const size = Number(url.searchParams.get('pageSize') ?? 20);
    const rows = Array.from({ length: 21 }, (_, index) => c.make(index + 1));
    return route.fulfill({ json: { items: rows.slice((p - 1) * size, p * size), page: p, pageSize: size, total: rows.length } });
  });
  await page.route('**/api/v1/' + c.endpoint + '/export', route => {
    exports.push(route.request().postDataJSON());
    return route.fulfill({ body: 'mau', contentType: 'text/csv' });
  });
  await page.goto(c.pagePath);
  await page.getByRole('checkbox', { name: 'Chọn ' + c.prefix + '1', exact: true }).check();
  await page.getByRole('button', { name: 'Trang sau' }).click();
  await page.getByRole('checkbox', { name: 'Chọn ' + c.prefix + '21', exact: true }).check();
  await expect(page.getByText('Đã chọn 2 ' + c.item, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Xuất/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Tải xuống' }).click();
  await expect.poll(() => exports[0]).toMatchObject({ scope: 'selected', ids: [id(1), id(21)] });
  await page.getByRole('button', { name: 'Trang trước' }).click();
  await expect(page.getByRole('checkbox', { name: 'Chọn ' + c.prefix + '1', exact: true })).toBeChecked();
  const search = page.getByRole('searchbox', { name: c.search, exact: true });
  await search.fill(c.prefix + '2');
  if (c.submit) await search.press('Enter');
  await expect(page.getByText(/^Đã chọn 2/)).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Chọn ' + c.prefix + '1', exact: true })).not.toBeChecked();
  await expect(page.getByRole('button', { name: /hủy.*đã chọn/iu })).toHaveCount(0);
});

test('Phiếu đặt: điều kiện ghi chú đã áp dụng còn nguyên khi mở lại tìm nâng cao và ẩn hiện bộ lọc', async ({ page }) => {
  await open(page);
  const queries: URLSearchParams[] = [];
  await page.route('**/api/v1/bookings*', route => {
    const params = new URL(route.request().url()).searchParams; queries.push(params);
    return route.fulfill({ json: { items: [booking(1)], page: 1, pageSize: 20, total: 1 } });
  });
  await page.goto('/orders/bookings');
  await page.getByRole('button', { name: 'Tìm nâng cao', exact: true }).click();
  await page.getByLabel('Theo ghi chú').fill('Gói quà');
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect.poll(() => queries.at(-1)?.get('note')).toBe('Gói quà');
  await page.getByRole('button', { name: 'Ẩn bộ lọc' }).click(); await page.getByRole('button', { name: 'Hiện bộ lọc' }).click();
  await page.getByRole('button', { name: 'Tìm nâng cao', exact: true }).click();
  await expect(page.getByLabel('Theo ghi chú')).toHaveValue('Gói quà');
});

test('Trả hàng: ghi chú đã tìm giữ khi ẩn/hiện bộ lọc; chi tiết có đúng hai tab, hoàn giao hàng theo nguồn', async ({ page }) => {
  const row = { ...returned(1), pendingRefund: true };
  await open(page, { ['delivery-sales-returns/' + row.id + '/refund-options']: { paidRefundVnd: '0', remainingVnd: '20000', receipts: [], funds: [] }, ['sales-returns/' + row.id]: { ...row, reason: 'Lý do mẫu', hasPosting: true, lines: [], payments: [] } });
  const queries: URLSearchParams[] = [];
  await page.route('**/api/v1/sales-returns?*', route => {
    const params = new URL(route.request().url()).searchParams; queries.push(params);
    return route.fulfill({ json: { items: [row], page: 1, pageSize: 20, total: 1 } });
  });
  await page.goto('/orders/sales-returns');
  const advanced = page.getByRole('button', { name: 'Tìm nâng cao', exact: true }), note = page.getByLabel('Theo ghi chú');
  await advanced.click();
  await note.fill('Gói quà');
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await page.getByRole('button', { name: 'Ẩn bộ lọc' }).click(); await page.getByRole('button', { name: 'Hiện bộ lọc' }).click();
  await advanced.click();
  await expect(note).toHaveValue('Gói quà');
  await page.keyboard.press('Escape');
  await expect.poll(() => queries.at(-1)?.get('note')).toBe('Gói quà');
  await page.getByRole('button', { name: row.code, exact: true }).click();
  const detail = page.getByRole('region', { name: 'Chi tiết phiếu trả' });
  await expect(detail.locator('.work-tabs button')).toHaveCount(2);
  await expect(detail.getByRole('button', { name: 'Thông tin' })).toHaveAttribute('aria-pressed', 'true');
  await detail.getByRole('button', { name: 'Hoàn tiền', exact: true }).click();
  await expect(detail.getByText(/Còn phải hoàn 20\.000/)).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Hoàn tiền', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(detail.getByRole('link', { name: /hóa đơn/iu })).toHaveCount(0);
});

test('POS: F3 focus hiện ảnh, mã/tên, tồn/khách đặt; ghi chú và tổng riêng theo giỏ, lọc không đổi tiền', async ({ page }) => {
  await open(page, { 'settings/delivery': { defaultDelivery: false, version: 1 }, 'pos/options': { warehouses: [{ id: id(91), name: 'Kho mẫu' }], priceLists: [{ id: id(94), name: 'Giá mẫu' }], banks: [] },
    'pos/customers': { items: [] }, 'catalog-settings/categories': [{ kind: 'categories', id: id(92), name: 'Chăm sóc da', parentId: null, skuCount: 1 }] });
  const queries: URLSearchParams[] = [], writes: string[] = [];
  await page.route('**/api/v1/pos/items?*', route => {
    const q = new URL(route.request().url()).searchParams; queries.push(q);
    const price = q.get('priceListId') ? '12000' : '10000';
    return route.fulfill({ json: { items: [{ productId: id(95), unitId: id(96), sku: 'MAU1', name: 'Son dưỡng mẫu', unitName: 'thỏi', factor: 1,
      onHand: 12, unitPriceVnd: price, primaryImageId: id(97), bookedQuantity: '3' }], total: 1, page: 1, pageSize: 30 } });
  });
  await page.route('**/api/v1/product-images/' + id(97), route => route.fulfill({ contentType: 'image/png',
    body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Ezs8AAAAASUVORK5CYII=', 'base64') }));
  await page.route('**/api/v1/pos/checkout', route => { writes.push(route.request().method()); return route.fulfill({ status: 500 }); });
  await page.goto('/orders/pos');
  const first = page.getByRole('region', { name: 'Giỏ hóa đơn 1' });
  const finder = page.getByRole('searchbox', { name: 'Hàng hóa (F3)' });
  await expect(finder).toBeVisible(); await page.keyboard.press('F3');
  await expect(finder).toBeFocused(); await finder.fill('MAU1');
  const result = page.getByRole('region', { name: 'Hàng có thể chọn' }).getByRole('button', { name: /^MAU1/ });
  await expect(result).toContainText('Son dưỡng mẫu'); await expect(result).toContainText('Tồn 12 · Khách đặt 3');
  await expect(result.locator('img')).toBeVisible();
  await expect.poll(() => result.locator('img').evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
  await first.getByRole('combobox', { name: 'Bảng giá', exact: true }).selectOption(id(94));
  await expect.poll(() => queries.at(-1)?.get('priceListId')).toBe(id(94));
  await first.getByRole('button', { name: 'Bán thường' }).click();
  await expect(result).toContainText('12.000'); await result.click();
  await lineMenu(first, 'MAU1', 'Ghi chú');
  const note = first.getByLabel('Ghi chú dòng MAU1');
  await note.fill('Gói riêng A'); await expect(first.locator('.pos-foot-total')).toContainText('12.000');
  await first.getByText('Nhóm hàng', { exact: true }).click(); await first.getByRole('checkbox', { name: 'Chăm sóc da' }).check();
  await expect.poll(() => queries.at(-1)?.getAll('categoryId')).toEqual([id(92)]);
  await expect(first.locator('.pos-foot-total')).toContainText('12.000'); await expect(note).toHaveValue('Gói riêng A');
  await page.getByRole('button', { name: 'Thêm hóa đơn' }).click();
  const second = page.getByRole('region', { name: 'Giỏ hóa đơn 2' });
  await second.getByRole('button', { name: 'Bán thường' }).click();
  await second.getByRole('button', { name: /^MAU1/ }).click();
  await lineMenu(second, 'MAU1', 'Ghi chú');
  await expect(second.getByLabel('Ghi chú dòng MAU1')).toHaveValue('');
  await second.getByLabel('Ghi chú dòng MAU1').fill('Gói riêng B');
  await expect(second.locator('.pos-foot-total')).toContainText('10.000');
  await page.getByRole('button', { name: 'Hóa đơn 1', exact: true }).click();
  await expect(note).toHaveValue('Gói riêng A'); await expect(first.locator('.pos-foot-total')).toContainText('12.000');
  expect(writes).toEqual([]);
});

test('Giao hàng: ba metric cùng tập dữ liệu, giá trị/phần trăm và liên kết khoanh trạng thái/kỳ', async ({ page }) => {
  const from = '2026-12-01', to = '2026-12-31';
  await open(page, { 'delivery/overview': { from, to, asOf: at, alerts: { failed: 0, returnPending: 0, late: 0 },
    rows: [{ state: 'PENDING', count: 1, codVnd: '30000', shippingVnd: '10000' }, { state: 'DELIVERED', count: 3, codVnd: '10000', shippingVnd: '30000' }],
    totals: { count: 4, codVnd: '40000', shippingVnd: '40000' } } });
  const requests: URLSearchParams[] = [];
  await page.route('**/api/v1/shipments?*', route => { requests.push(new URL(route.request().url()).searchParams); return route.fulfill({ json: { items: [shipment(1)], total: 1 } }); });
  await page.goto('/orders/delivery?from=' + from + '&to=' + to);
  const chart = page.getByRole('region', { name: 'Tỉ lệ theo trạng thái' });
  const pending = chart.getByRole('list', { name: 'Chú thích biểu đồ' }).getByRole('link', { name: /Chờ xử lý/ });
  const slice = chart.locator('svg title').filter({ hasText: 'Chờ xử lý' });
  await expect(pending).toContainText('25%'); await expect(slice).toHaveText('Chờ xử lý: 1 (25%)');
  const metric = chart.getByLabel('Tiêu chí biểu đồ');
  await metric.selectOption('codVnd'); await expect(pending).toContainText('75%'); await expect(slice).toHaveText(/30\.000.*75%/);
  await metric.selectOption('shippingVnd'); await expect(pending).toContainText('25%'); await expect(slice).toHaveText(/10\.000.*25%/);
  await pending.click();
  await expect.poll(() => requests.at(-1)?.get('state')).toBe('PENDING');
  expect(requests.at(-1)?.get('from')).toBe(from); expect(requests.at(-1)?.get('to')).toBe(to);
});

test('Vận đơn: mặc định 20, đủ 10/20/50/100, đổi cỡ trang gửi đúng giới hạn và giữ thứ tự trả về', async ({ page }) => {
  await open(page);
  const requests: URLSearchParams[] = [];
  const rows = Array.from({ length: 53 }, (_, i) => shipment(53 - i));
  await page.route('**/api/v1/shipments?*', route => {
    const q = new URL(route.request().url()).searchParams; requests.push(q);
    const p = Number(q.get('page')), size = Number(q.get('pageSize'));
    return route.fulfill({ json: { items: rows.slice((p - 1) * size, p * size), total: rows.length } });
  });
  await page.goto('/orders/shipments');
  const size = page.getByRole('combobox', { name: 'Hiển thị số dòng mỗi trang' });
  await expect(size).toHaveValue('20');
  expect(await size.locator('option').evaluateAll(nodes => nodes.map(node => (node as HTMLOptionElement).value))).toEqual(['10', '20', '50', '100']);
  const codes = page.getByRole('button', { name: /^VD\d+$/u });
  await expect(codes).toHaveCount(20); await expect(codes.first()).toHaveText('VD53');
  await page.getByRole('button', { name: 'Trang sau' }).click(); await expect(codes.first()).toHaveText('VD33');
  for (const value of ['10', '50', '100']) {
    await size.selectOption(value); await expect.poll(() => requests.at(-1)?.get('pageSize')).toBe(value);
    expect(requests.at(-1)?.get('page')).toBe('1'); await expect(codes.first()).toHaveText('VD53');
    await expect(codes).toHaveCount(Math.min(Number(value), rows.length));
  }
});

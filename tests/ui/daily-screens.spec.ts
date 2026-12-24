import { expect, test, type Page } from '@playwright/test';

const id = (n: number) => '20000000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = '2026-12-24T03:00:00Z';
const sku = (n: number, onHand: number, extra: object = {}) => ({ id: id(n), sku: 'SP' + n, name: 'Hàng ' + n, onHand, minStock: 5, maxStock: 40,
  salePrice: 100000, baseUnit: { id: id(90), name: 'Hộp' }, active: true, starred: false, primaryImageId: null, createdOn: at, ...extra });
const item = (n: number, extra: object = {}) => ({ productId: id(n), unitId: id(90), sku: 'SP' + n, name: 'Hàng ' + n, unitName: 'Hộp', factor: 1,
  onHand: 12, unitPriceVnd: '1250000', primaryImageId: null, bookedQuantity: '0', ...extra });

async function mock(page: Page, extra: Record<string, unknown> = {}) {
  const skus = [sku(1, 12), sku(2, 5), sku(3, 0), sku(4, -2), sku(5, 5, { active: false }), sku(6, 1, { minStock: null })];
  const replies: Record<string, unknown> = {
    session: { enabledModules: ['goods', 'stocktake', 'sales', 'reports'], id: id(99), role: 'ADMIN', displayName: 'Quản trị', permissions: [], cashbookWorkspace: true },
    'product-list-columns': { columns: ['image', 'sku', 'name', 'salePrice', 'stock', 'status'] },
    'product-catalog': { items: skus.map(row => ({ id: row.id, name: row.name, isGroup: false, skus: [row] })), page: 1, pageSize: 20, totalGroups: 6, totalSkus: 6 },
    'settings/delivery': { defaultDelivery: false, version: 1 },
    'pos/options': { warehouses: [{ id: id(80), name: 'Kho' }], priceLists: [], banks: [] },
    'pos/items': { items: [item(1), item(2, { onHand: 0, bookedQuantity: '3' }), item(3, { factor: 6 })], total: 3, page: 1, pageSize: 30 },
    'dashboard/sales': { receivedVnd: '1890000', refundedVnd: '0', netVnd: '1890000', invoiceCount: 7, versusYesterday: '-40.0', versusPreviousMonth: '12.5' },
    'dashboard/revenue': { totalVnd: '9000000', points: Array.from({ length: 24 }, (_, i) => ({ key: '2026-12-' + String(i + 1).padStart(2, '0'), vnd: i === 13 ? '8900000' : '100000' })) },
    'dashboard/ranking': { available: true, items: [] },
    'dashboard/activity': { items: [] },
    'dashboard/inventory': { quantity: '213', inStock: 10, lowStock: 3, zeroStock: 0, negative: 1, valueVnd: null, canSeeValue: true, asOf: at },
    stocktakes: { items: [] }, sellers: [], ...extra,
  };
  await page.route('**/api/v1/**', route => {
    const path = new URL(route.request().url()).pathname.replace('/api/v1/', '');
    return route.fulfill(path in replies ? { json: replies[path] } : { status: 404, json: { detail: 'Không có dữ liệu thử.' } });
  });
}

test('Hàng hóa phân biệt sắp hết, hết hàng và tồn âm theo định mức', async ({ page }) => {
  await mock(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/products');
  for (const [code, label] of [['SP1', 'Còn hàng'], ['SP2', 'Sắp hết hàng'], ['SP3', 'Hết hàng'], ['SP4', 'Tồn âm'], ['SP5', 'Còn hàng'], ['SP6', 'Còn hàng']] as const) {
    await expect(page.getByRole('row', { name: new RegExp(code) }).getByText(label, { exact: true }), code).toBeVisible();
  }
});

test('Hàng hóa trên điện thoại: thẻ gọn, chỉ nêu trạng thái cần chú ý, thẻ kho mở được ngay trên thẻ', async ({ page }) => {
  await mock(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/products');
  const card = page.locator('tbody > tr').filter({ hasText: 'SP1' }).first();
  await expect(card.getByText('SP1', { exact: true })).toBeVisible();
  await expect(card.getByText('Còn hàng', { exact: true })).toBeHidden();
  await expect(page.getByText('Sắp hết hàng', { exact: true }).filter({ visible: true })).toHaveCount(1);
  expect((await card.boundingBox())!.height).toBeLessThan(150);
  await card.getByRole('button', { name: 'Xem thẻ kho SP1' }).click();
  await expect(page.getByRole('dialog', { name: 'Thẻ kho', exact: true })).toBeVisible();
});

test('POS hiện số tiền có dấu chấm, giữ đúng chỗ con trỏ và gửi đi chỉ chữ số', async ({ page }) => {
  await mock(page);
  let body: { cashTenderVnd?: string } = {};
  await page.route('**/api/v1/pos/checkout', route => {
    body = route.request().postDataJSON();
    return route.fulfill({ json: { id: id(1), code: 'HD000001', amount: '1250000', changeVnd: '250000' } });
  });
  await page.goto('/orders/pos');
  const cash = page.getByLabel('Tiền mặt khách đưa');
  await expect(page.getByText(/Tiền thối/)).toHaveCount(0);
  await page.getByLabel('Hàng hóa (F3)').fill('SP');
  await page.getByRole('button', { name: /^SP1/ }).click();
  await cash.pressSequentially('1300000');
  await expect(cash).toHaveValue('1.300.000');
  // Sửa chữ số ở giữa: 1.3|00.000 bỏ số 3, gõ 5.
  for (let i = 0; i < 6; i++) await cash.press('ArrowLeft');
  await cash.press('Backspace');
  await expect(cash).toHaveValue('100.000');
  await cash.press('5');
  await expect(cash).toHaveValue('1.500.000');
  expect(await cash.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(3);
  await cash.press('a');
  await expect(cash).toHaveValue('1.500.000');
  await expect(page.getByText(/Tiền thối: 250\.000/)).toBeVisible();
  await page.getByLabel(/Xác nhận khoản tiền/).check();
  await page.getByRole('button', { name: 'Ghi nhận hóa đơn' }).click();
  await expect(page.getByText(/Đã lưu HD000001/)).toBeVisible();
  expect(body.cashTenderVnd).toBe('1500000');
});

test('POS thu gọn ghi chú và giảm giá, đóng lại vẫn thấy nội dung đã nhập', async ({ page }) => {
  await mock(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/orders/pos');
  await page.getByRole('button', { name: 'Bán thường', exact: true }).click();
  const catalog = page.getByRole('region', { name: 'Hàng có thể chọn' });
  await expect(catalog.getByRole('button', { name: /^SP1/ })).not.toContainText('Khách đặt');
  await expect(catalog.getByRole('button', { name: /^SP2/ })).toContainText('Tồn 0 · Khách đặt 3');
  await catalog.getByRole('button', { name: /^SP3/ }).click();
  await expect(page.getByText('SP3 · Hộp · Tồn 12 (đơn vị cơ bản)')).toBeVisible();
  await expect(page.getByLabel('Ghi chú dòng SP3')).toHaveCount(0);
  const toggle = page.getByRole('button', { name: 'Ghi chú, giảm giá SP3' });
  await toggle.click();
  await page.getByLabel('Ghi chú dòng SP3').fill('Gói quà');
  await page.getByLabel('Giảm giá dòng SP3 - giá trị').fill('50000');
  await expect(page.getByLabel('Giảm giá dòng SP3 - giá trị')).toHaveValue('50.000');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText(/Gói quà · Giảm 50\.000/)).toBeVisible();
  await expect(page.getByText(/Tổng tiền hàng: 1\.200\.000/)).toBeVisible();
});

test('Tổng quan nêu hàng cần xử lý trước biểu đồ, ghi rõ tăng giảm và mở biểu đồ ở ngày mới nhất', async ({ page }) => {
  await mock(page, { 'product-catalog': { items: [], page: 1, pageSize: 10, totalGroups: 0, totalSkus: 0 } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByText('−40,0%', { exact: true })).toBeVisible();
  await expect(page.getByText('+12,5%', { exact: true })).toBeVisible();
  await expect(page.getByText('Có SKU chưa có giá vốn')).toBeVisible();
  await expect(page.getByText(/Cao nhất 14\/12: 8\.900\.000/)).toBeVisible();
  const top = async (name: string) => (await page.getByRole('region', { name, exact: true }).boundingBox())!.y;
  expect(await top('Tồn âm')).toBeLessThan(await top('Doanh thu thuần theo kỳ'));
  await page.getByText(/Cao nhất 14/).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: /^24\/12/ })).toBeInViewport({ ratio: 0.9 });
  await expect(page.getByText(/dữ liệu thử|giao hàng thử/i)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('Bán giao hàng và Sổ quỹ: ô tiền có dấu chấm, chỉ gửi chữ số và không còn chữ thử', async ({ page }) => {
  await mock(page, { 'cashbook/accounts': { accounts: [{ id: id(90), name: 'Quỹ quầy', kind: 'CASH', active: true, warehouseId: id(1), isDefault: true }], banks: [], warehouses: [] },
    'cashbook/categories': { items: [{ id: id(91), name: 'Thu khác', direction: 'receipt', active: true, manual: true }] },
    'cashbook/vouchers': { items: [], total: 0, page: 1, pageSize: 20, funds: [{ id: id(90), name: 'Quỹ quầy', kind: 'CASH', active: true }], totals: { openingVnd: '0', receivedVnd: '0', paidVnd: '0', balanceVnd: '0' } } });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/orders/pos');
  await page.getByRole('button', { name: 'Bán giao hàng', exact: true }).click();
  const shipping = page.getByLabel('Phí giao hàng', { exact: true });
  await shipping.fill('30000');
  await expect(shipping).toHaveValue('30.000');
  await page.getByLabel('Đã nhận tiền trước khi giao').check();
  const transfer = page.getByLabel('Chuyển khoản', { exact: true });
  await transfer.fill('1250000');
  await expect(transfer).toHaveValue('1.250.000');

  const sent: unknown[] = [];
  await page.route('**/api/v1/cashbook/vouchers', route => {
    if (route.request().method() !== 'POST') return route.fallback();
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { code: 'PT000001' } });
  });
  await page.goto('/cashbook');
  await page.getByText('Ghi thu, chi hoặc chuyển quỹ', { exact: true }).click();
  const form = page.locator('details').filter({ hasText: 'Ghi thu, chi hoặc chuyển quỹ' });
  await form.getByRole('combobox', { name: 'Loại thu chi' }).selectOption('Thu khác');
  await form.getByRole('combobox', { name: 'Quỹ', exact: true }).selectOption('Quỹ quầy');
  await form.getByLabel('Người nộp/nhận').fill('Lan');
  const amount = page.getByLabel('Số tiền (₫)');
  await amount.fill('1500000');
  await expect(amount).toHaveValue('1.500.000');
  await form.getByRole('textbox', { name: 'Diễn giải' }).fill('Thu thêm');
  await page.getByLabel('Xác nhận khoản tiền đã thực hiện').check();
  await page.getByRole('button', { name: 'Ghi phiếu' }).click();
  await expect(page.getByText('Đã ghi PT000001')).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ amountVnd: '1500000', direction: 'receipt' });
  await expect(page.getByText(/quỹ thử|dữ liệu thử/i)).toHaveCount(0);
});

test('Danh sách trên điện thoại: nút phụ gọn một hàng, không lặp nút Bán hàng', async ({ page }) => {
  const columns = ['code', 'totalVnd'];
  await mock(page, { invoices: { items: [], total: 0, page: 1, pageSize: 20 }, 'sales-list-preferences/INVOICE': { columns, availableColumns: columns, defaultColumns: columns } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/orders/invoices');
  const exporter = page.getByRole('button', { name: 'Xuất file', exact: true });
  const link = page.locator('.work-bar').getByRole('link', { name: 'Vận đơn', exact: true });
  const [first, last] = [await exporter.boundingBox(), await link.boundingBox()];
  expect(first).toMatchObject({ width: 44, height: 44 });
  expect(last!.y).toBe(first!.y);
  await expect(page.getByRole('link', { name: 'Bán hàng POS' })).toBeHidden();
  await expect(page.getByRole('link', { name: 'Bán hàng', exact: true })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole('link', { name: 'Bán hàng POS' })).toBeVisible();
});

test('Quản lý giao hàng: cảnh báo chỉ nổi khi khác 0, ngày kiểu Việt Nam, biểu đồ theo tiêu chí', async ({ page }) => {
  await mock(page, { 'delivery/overview': { from: '2026-12-11', to: '2026-12-17', asOf: at, alerts: { failed: 3, returnPending: 2, late: 0 },
    rows: [{ state: 'IN_TRANSIT', count: 1, codVnd: '900000', shippingVnd: '30000' }, { state: 'DELIVERED', count: 3, codVnd: '100000', shippingVnd: '0' }],
    totals: { count: 4, codVnd: '1000000', shippingVnd: '30000' } } });
  await page.goto('/orders/delivery');
  await expect(page.getByText(/Vận đơn tạo từ 11\/12\/2026 đến 17\/12\/2026/)).toBeVisible();
  const alert = (name: string) => page.locator('.work-strip > div').filter({ hasText: name });
  await expect(alert('Giao thất bại')).toHaveAttribute('data-tone', 'error');
  await expect(alert('chuyển hoàn')).toHaveAttribute('data-tone', 'warning');
  await expect(alert('Quá hạn')).not.toHaveAttribute('data-tone');
  const chart = page.getByRole('region', { name: 'Biểu đồ trạng thái vận đơn' });
  const moving = chart.getByRole('list').getByRole('link', { name: /Đang giao hàng/ });
  await expect(moving).toContainText('25%');
  await chart.getByLabel('Tiêu chí').selectOption('codVnd');
  await expect(moving).toContainText('90%');
  await expect(moving).toHaveAttribute('href', '/orders/shipments?state=IN_TRANSIT&from=2026-12-11&to=2026-12-17');
});

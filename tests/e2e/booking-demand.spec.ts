import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { addItem, pickCustomer } from '../ui/pos-cart.js';

/** Bấm + Đặt hàng ở danh sách: người có quyền bán lập phiếu ngay trong màn Bán hàng. */
async function startBooking(page: Page, sku: string) {
  await page.getByRole('link', { name: 'Đặt hàng', exact: true }).and(page.locator('.work-create')).click();
  await addItem(page, sku, new RegExp('^' + sku));
}
/** Lưu phiếu tạm rồi mở chi tiết phiếu đó trong danh sách. */
async function saveDraft(page: Page) {
  const [reply] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/v1/bookings') && r.request().method() === 'POST'), page.getByRole('button', { name: 'Lưu tạm', exact: true }).click()]);
  const booking = await reply.json() as { id: string; code: string };
  await expect(page.getByText('Đã lưu phiếu tạm ' + booking.code)).toBeVisible();
  await page.goto('/orders/bookings?id=' + booking.id);
  return { booking, detail: page.getByRole('article', { name: 'Chi tiết phiếu đặt ' + booking.code }) };
}

test('a local draft becomes demand only when opened, then cancellation removes demand', async ({ page, baseURL }) => {
  const session = process.env.MYA_BOOKING_E2E_SESSION;
  const origin = new URL(baseURL!).origin;
  test.skip(!session || origin !== 'http://localhost:5191', 'Run against isolated booking service');
  await page.context().addCookies([{ name: 'mya_session', value: session!, url: origin }]);
  const tag = 'BOOKING-' + randomUUID().slice(0,8).toUpperCase();
  const post = (path: string, data: object) => page.request.post(path, { headers: { origin }, data });
  const unit = await post('/api/v1/units', { name: 'Thỏi ' + tag });
  const category = await post('/api/v1/catalog-settings/categories', { name: 'Nhóm ' + tag });
  expect(unit.status()).toBe(201);
  expect(category.status()).toBe(201);
  const created = await post('/api/v1/products', { sku: tag, name: 'Hàng ' + tag,
    categoryId: (await category.json()).id, baseUnitId: (await unit.json()).id, salePriceVnd: 10000 });
  expect(created.status()).toBe(201);
  const expectDemand = async (expected: string) => {
    const response = await page.request.get('/api/v1/product-catalog?q=' + tag);
    expect(response.status()).toBe(200);
    const { items } = await response.json();
    expect(items[0].skus[0]).toMatchObject({ sku: tag, bookedQuantity: expected, onHand: 0 });
  };
  await page.goto('/orders/bookings');
  await expect(page.getByRole('heading', { name: 'Đặt hàng', exact: true, level: 1 })).toBeVisible();
  await startBooking(page, tag);
  await page.getByLabel('Số lượng', { exact: true }).fill('7');
  const { detail } = await saveDraft(page);
  await expect(detail.locator('.work-badge')).toHaveText('Phiếu tạm');
  await expectDemand('0');
  await page.getByRole('button', { name: 'Mở phiếu đặt' }).click();
  await expect(detail.locator('.work-badge')).toHaveText('Phiếu đặt mở');
  await expectDemand('7');
  await detail.getByRole('button', { name: 'Hủy', exact: true }).click();
  await page.getByLabel(/Lý do hủy DH/).fill('Khách không nhận');
  await page.getByRole('button', { name: 'Xác nhận hủy' }).click();
  await expect(detail.locator('.work-badge')).toHaveText('Đã hủy');
  await expectDemand('0');
});

test('the isolated cash confirmation reduces demand and on-hand exactly once', async ({ page, browser, baseURL }) => {
  const session = process.env.MYA_BOOKING_E2E_SESSION;
  const origin = new URL(baseURL!).origin;
  test.skip(!session || origin !== 'http://localhost:5191', 'Run against isolated booking service');
  await page.context().addCookies([{ name: 'mya_session', value: session!, url: origin }]);
  const tag = 'BOOK-POS-' + randomUUID().slice(0, 8).toUpperCase();
  const post = (path: string, data: object) => page.request.post(path, { headers: { origin }, data });
  const unit = await post('/api/v1/units', { name: 'Thỏi ' + tag });
  const category = await post('/api/v1/catalog-settings/categories', { name: 'Nhóm ' + tag });
  const product = await post('/api/v1/products', { sku: tag, name: 'Hàng ' + tag,
    categoryId: (await category.json()).id, baseUnitId: (await unit.json()).id, salePriceVnd: 10000 });
  expect(product.status()).toBe(201);
  const productId = (await product.json()).id;
  const receipt = await post('/api/v1/purchase-receipts', { supplier: 'Fixture', lines: [{ productId, quantity: 5, unitPriceMinor: '5000' }] });
  expect(receipt.status()).toBe(201);
  expect((await post('/api/v1/purchase-receipts/' + (await receipt.json()).id + '/complete', {})).status()).toBe(200);
  const draft = await post('/api/v1/bookings', { requestId: randomUUID(), lines: [{ productId, quantity: 2 }] });
  expect(draft.status()).toBe(201);
  const booking = await draft.json();
  expect((await post('/api/v1/bookings/' + booking.id + '/open', {})).status()).toBe(200);
  const demand = async (bookedQuantity: string, onHand: number) => {
    const response = await page.request.get('/api/v1/product-catalog?q=' + tag);
    expect(response.status()).toBe(200);
    expect((await response.json()).items[0].skus[0]).toMatchObject({ sku: tag, bookedQuantity, onHand });
  };
  await demand('2', 5);
  await page.goto('/orders/bookings?id=' + booking.id);
  await page.getByRole('link', { name: 'Xử lý đơn hàng' }).click();
  const confirm = page.getByRole('button', { name: 'Tạo hóa đơn', exact: true });
  await expect(confirm).toBeEnabled(); // blank tender means exact payment
  await page.getByLabel('Tiền mặt khách đưa').fill('19000');
  await expect(page.locator('.pos-change')).toContainText(/Còn thiếu\s*1\.000/);
  await expect(confirm).toBeDisabled();
  await demand('2', 5);
  await page.getByLabel('Tiền mặt khách đưa').fill('25000');
  await expect(page.locator('.pos-change')).toContainText(/Tiền thừa trả khách\s*5\.000/);
  await confirm.click();
  await expect(page.getByRole('link', { name: 'Xem hóa đơn' })).toBeVisible();
  await demand('0', 3);
  await page.goto('/orders/bookings?id=' + booking.id);
  await expect(page.getByRole('article', { name: 'Chi tiết phiếu đặt ' + booking.code }).locator('.work-badge')).toHaveText('Đã lập hóa đơn');
  await demand('0', 3);

  const response = await page.request.get('/api/v1/products/' + productId + '/stock-ledger');
  expect(response.status()).toBe(200);
  const sale = (await response.json()).find((move: { kind: string }) => move.kind === 'POS_SALE');
  expect(sale).toMatchObject({ delta: -2, pos: { kind: 'INVOICE', sku: tag, quantity: 2 } });
  await page.setViewportSize({ width: 420, height: 850 });
  await page.goto('/products?q=' + tag);
  await page.getByRole('button', { name: 'Xem thẻ kho ' + tag }).click();
  const ledger = page.getByRole('dialog', { name: 'Thẻ kho' });
  const source = ledger.getByRole('button', { name: sale.pos.code, exact: true });
  await source.click();
  const detail = page.getByRole('dialog', { name: 'Chi tiết hóa đơn tại quầy' });
  await expect(detail.getByText(tag, { exact: true })).toBeVisible();
  await expect(detail.getByText(sale.pos.voucherCode, { exact: true })).toBeVisible();
  await expect(page.locator('[role="dialog"]').filter({ has: page.getByText('Thẻ kho', { exact: true }) })).toHaveCSS('pointer-events', 'none');
  await page.keyboard.press('Escape');
  await expect(source).toBeFocused();
  const file = await post('/api/v1/products/' + productId + '/stock-ledger/export', { format: 'csv' });
  expect(file.status()).toBe(200);
  expect(await file.text()).toContain(sale.pos.code);

  const staffToken = process.env.MYA_BOOKING_E2E_STAFF_SESSION;
  expect(staffToken).toBeTruthy();
  const staff = await browser.newContext({ baseURL });
  try {
    await staff.addCookies([{ name: 'mya_session', value: staffToken!, url: origin }]);
    const staffLedger = await staff.request.get('/api/v1/products/' + productId + '/stock-ledger');
    expect(staffLedger.status()).toBe(200);
    expect((await staffLedger.json()).find((move: { kind: string }) => move.kind === 'POS_SALE'))
      .not.toHaveProperty('pos');
    const staffCsv = await staff.request.post('/api/v1/products/' + productId + '/stock-ledger/export', {
      headers: { origin }, data: { format: 'csv' },
    });
    expect(staffCsv.status()).toBe(200);
    const text = await staffCsv.text();
    expect(text).not.toContain(sale.pos.code);
    expect(text).not.toContain('Đơn giá vốn');
  } finally { await staff.close(); }
});

test('booking retains customer and shipping details after the live profile changes', async ({ page, baseURL }) => {
  const session = process.env.MYA_BOOKING_E2E_SESSION;
  const origin = new URL(baseURL!).origin;
  test.skip(!session || origin !== 'http://localhost:5191', 'Run against isolated booking service');
  await page.context().addCookies([{ name: 'mya_session', value: session!, url: origin }]);
  const write = async (path: string, data: object, method = 'POST') => {
    const response = await page.request.fetch('/api/v1/' + path, { method, data, headers: { origin } });
    expect(response.ok(), path + ' ' + response.status()).toBe(true);
    return response.json();
  };
  const tag = 'KH87' + randomUUID().slice(0, 8).toUpperCase();
  const unit = await write('units', { name: 'Thỏi ' + tag });
  const category = await write('catalog-settings/categories', { name: 'Nhóm ' + tag });
  const product = await write('products', { sku: tag, name: 'Hàng ' + tag, categoryId: category.id, baseUnitId: unit.id, salePriceVnd: 10000 });
  const customer = await write('customers', { name: 'Khách ' + tag, requestId: randomUUID() });
  const path = 'customers/' + customer.id;
  const shipping = { purpose: 'SHIPPING', label: 'Nhà', recipient: 'An', phone: '0900000001',
    addressLine: 'Địa chỉ ban đầu', active: true, isDefault: true, provinceCode: '01', wardCode: '00004' };
  const saved = await write(path + '/addresses', { ...shipping, expectedVersion: customer.version }, 'PUT');
  await page.goto('/orders/bookings');
  await startBooking(page, tag);
  await pickCustomer(page, customer.code);
  await page.getByLabel('Địa chỉ nhận hàng').selectOption(saved.id);
  const { booking: first, detail: card } = await saveDraft(page);
  await expect(card).toContainText(shipping.addressLine);
  const edited = await write(path, { name: 'Đã đổi tên', expectedVersion: saved.version }, 'PATCH');
  await write(path + '/addresses', { ...shipping, addressId: saved.id, addressLine: 'Địa chỉ mới', expectedVersion: edited.version }, 'PUT');
  await page.reload();
  await expect(card).toContainText(customer.name);
  await expect(card).toContainText(shipping.addressLine);
  await expect(card).not.toContainText('Địa chỉ mới');
  await card.getByRole('button', { name: 'Mở phiếu đặt' }).click();
  await expect(card.locator('.work-badge')).toHaveText('Phiếu đặt mở');
  const catalog = await page.request.get('/api/v1/product-catalog?q=' + tag);
  expect((await catalog.json()).items[0].skus[0]).toMatchObject({ onHand: 0, bookedQuantity: '1' });
  expect((await write('bookings?id=' + first.id, {}, 'GET')).items[0].customer.shippingAddress.addressLine).toBe(shipping.addressLine);

  const receipt = await write('purchase-receipts', { supplier: 'Fixture',
    lines: [{ productId: product.id, quantity: 1, unitPriceMinor: '5000' }] });
  await write('purchase-receipts/' + receipt.id + '/complete', {});
  const counter = await write('bookings', { requestId: randomUUID(), customerId: customer.id, lines: [{ productId: product.id, quantity: 1 }] });
  await write('bookings/' + counter.id + '/open', {});
  await page.goto('/orders/bookings?id=' + counter.id);
  const atCounter = page.getByRole('article', { name: 'Chi tiết phiếu đặt ' + counter.code });
  await atCounter.getByRole('link', { name: 'Xử lý đơn hàng' }).click();
  await page.getByLabel('Tiền mặt khách đưa').fill('10000');
  await page.getByRole('button', { name: 'Tạo hóa đơn', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Xem hóa đơn' })).toBeVisible();
  await page.goto('/orders/bookings?id=' + counter.id);
  await expect(atCounter.locator('.work-badge')).toHaveText('Đã lập hóa đơn');
  await expect(atCounter).toContainText('Đã đổi tên');
  const after = await page.request.get('/api/v1/product-catalog?q=' + tag);
  expect((await after.json()).items[0].skus[0]).toMatchObject({ onHand: 0, bookedQuantity: '1' });
});

test('AC-BOOK-41 preserves 10000 saved booking price after common price changes to 14000', async ({ page, baseURL }) => {
  const session = process.env.MYA_BOOKING_E2E_SESSION;
  const origin = new URL(baseURL!).origin;
  test.skip(!session || origin !== 'http://localhost:5191', 'Run against isolated booking service');
  await page.context().addCookies([{ name: 'mya_session', value: session!, url: origin }]);
  const tag = 'BOOK-PRICE-' + randomUUID().slice(0, 8).toUpperCase();
  const name = 'Hàng ' + tag;
  const post = async (path: string, data: object) => {
    const response = await page.request.post('/api/v1/' + path, { headers: { origin }, data });
    expect(response.status(), path).toBe(201);
    return response.json();
  };
  const unit = await post('units', { name: 'Thỏi ' + tag });
  const category = await post('catalog-settings/categories', { name: 'Nhóm ' + tag });
  const product = await post('products', { sku: tag, name, categoryId: category.id, baseUnitId: unit.id, salePriceVnd: 10000 });
  const get = async (path: string) => {
    const response = await page.request.get('/api/v1/' + path);
    expect(response.status(), path).toBe(200);
    return response.json();
  };
  const ledger = await get('products/' + product.id + '/stock-ledger');
  const invoiceCount = (await get('invoices')).total;
  expect(typeof invoiceCount).toBe('number');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/orders/bookings');
  await startBooking(page, tag);
  const { detail: initial } = await saveDraft(page);
  await expect(initial.locator('.work-badge')).toHaveText('Phiếu tạm');
  await initial.getByRole('button', { name: 'Mở phiếu đặt' }).click();
  await expect(initial.locator('.work-badge')).toHaveText('Phiếu đặt mở');
  const saved = (await get('bookings?q=' + tag)).items[0];
  expect(saved).toMatchObject({ status: 'OPEN', lines: [{ productId: product.id, quantity: 1, unitPriceVnd: '10000' }] });

  // Change the actual common selling price via the catalog UI, not a mock.
  await page.goto('/products?q=' + tag);
  await page.getByRole('button', { name, exact: true }).click();
  await page.getByRole('region', { name: 'Chi tiết ' + tag }).getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sửa hàng hóa' });
  await dialog.getByLabel('Giá bán (₫)', { exact: true }).fill('14000');
  await dialog.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect((await get('product-catalog?q=' + tag)).items[0].skus[0]).toMatchObject({ salePrice: 14000, onHand: 0 });

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/orders/bookings');
    const row = page.getByRole('article', { name: 'Chi tiết phiếu đặt ' + saved.code });
    const trigger = page.getByRole('button', { name: saved.code, exact: true });
    await expect(trigger).toBeVisible();
    if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.click();
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
    const editor = row.getByRole('form', { name: 'Sửa phiếu ' + saved.code });
    // Trên điện thoại dòng hàng là thẻ nên tên ô có thêm nhãn cột.
    await expect(editor.getByRole('cell', { name: /^(?:Đơn giá )?10\.000 ₫$/u })).toBeVisible();
    await expect(editor.getByRole('cell', { name: /^(?:Đơn giá )?14\.000 ₫$/u })).toHaveCount(0);
    await editor.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await expect(page.getByText('Đã lưu ' + saved.code, { exact: true })).toBeVisible();
    const after = (await get('bookings?q=' + tag)).items[0];
    expect(after).toMatchObject({ id: saved.id, status: 'OPEN', lines: [{ productId: product.id, quantity: 1, unitPriceVnd: '10000' }] });
    expect((await get('product-catalog?q=' + tag)).items[0].skus[0]).toMatchObject({ salePrice: 14000, bookedQuantity: '1', onHand: 0 });
    expect(await get('products/' + product.id + '/stock-ledger')).toEqual(ledger);
    expect((await get('invoices')).total).toBe(invoiceCount);
  }
});

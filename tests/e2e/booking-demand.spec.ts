import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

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
  await expect(page.getByRole('heading', { name: 'Phiếu đặt', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Lập phiếu đặt' }).click();
  await page.getByLabel('Tìm theo SKU hoặc tên').fill(tag);
  await page.getByRole('button', { name: 'Tìm hàng' }).click();
  await page.getByRole('button', { name: new RegExp('^Thêm ' + tag) }).click();
  await page.getByLabel('Số lượng ' + tag + ' (đơn vị cơ bản)').fill('7');
  await page.getByRole('button', { name: 'Lưu phiếu tạm' }).click();
  await expect(page.getByRole('heading', { name: /DH\d+ · Phiếu tạm/ })).toBeVisible();
  await expectDemand('0');
  await page.getByRole('button', { name: 'Mở phiếu đặt' }).click();
  await expect(page.getByRole('heading', { name: /DH\d+ · Phiếu đặt mở/ })).toBeVisible();
  await expectDemand('7');
  await page.getByRole('button', { name: 'Hủy phiếu' }).click();
  await page.getByLabel(/Lý do hủy DH/).fill('Khách không nhận');
  await page.getByRole('button', { name: 'Xác nhận hủy' }).click();
  await expect(page.getByRole('heading', { name: /DH\d+ · Đã hủy/ })).toBeVisible();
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
  await page.goto('/orders/bookings');
  const row = page.locator('article').filter({ has: page.getByRole('heading', { name: booking.code + ' · Phiếu đặt mở' }) });
  await row.getByRole('button', { name: 'Lập hóa đơn', exact: true }).click();
  const confirm = row.getByRole('button', { name: 'Xác nhận hóa đơn', exact: true });
  await expect(confirm).toBeEnabled(); // blank tender means exact payment
  await row.getByRole('form',{name:'Hóa đơn '+booking.code}).getByLabel('Tiền khách đưa (₫)').fill('19000');
  await expect(confirm).toBeDisabled();
  await demand('2', 5);
  await row.getByRole('form',{name:'Hóa đơn '+booking.code}).getByLabel('Tiền khách đưa (₫)').fill('25000');
  await expect(row.getByText('Tiền thừa: 5.000 ₫',{exact:true})).toBeVisible();
  await confirm.click();
  await expect(page.getByRole('status').filter({ hasText: /Đã ghi hóa đơn HD\d+/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: booking.code + ' · Đã lập hóa đơn' })).toBeVisible();
  await demand('0', 3);
  await page.reload();
  await expect(page.getByRole('heading', { name: booking.code + ' · Đã lập hóa đơn' })).toBeVisible();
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
  await page.getByRole('button', { name: 'Lập phiếu đặt' }).click();
  await page.getByLabel('Mã, tên hoặc điện thoại khách hàng').fill(customer.code);
  await page.getByRole('button', { name: 'Tìm khách', exact: true }).click();
  await page.getByRole('button', { name: 'Chọn ' + customer.code }).click();
  await page.getByLabel('Địa chỉ nhận hàng').selectOption(saved.id);
  await page.getByLabel('Tìm theo SKU hoặc tên').fill(tag);
  await page.getByRole('button', { name: 'Tìm hàng' }).click();
  await page.getByRole('button', { name: new RegExp('^Thêm ' + tag) }).click();
  await page.getByRole('button', { name: 'Lưu phiếu tạm' }).click();
  const card = page.locator('article').filter({ hasText: tag });
  await expect(card).toContainText(shipping.addressLine);
  const edited = await write(path, { name: 'Đã đổi tên', expectedVersion: saved.version }, 'PATCH');
  await write(path + '/addresses', { ...shipping, addressId: saved.id, addressLine: 'Địa chỉ mới', expectedVersion: edited.version }, 'PUT');
  await page.reload();
  await expect(card).toContainText(customer.name);
  await expect(card).toContainText(shipping.addressLine);
  await expect(card).not.toContainText('Địa chỉ mới');
  await card.getByRole('button', { name: 'Mở phiếu đặt' }).click();
  await expect(card.getByRole('heading')).toContainText('Phiếu đặt mở');
  const catalog = await page.request.get('/api/v1/product-catalog?q=' + tag);
  expect((await catalog.json()).items[0].skus[0]).toMatchObject({ onHand: 0, bookedQuantity: '1' });
  await expect(card.getByRole('button', { name: 'Lập hóa đơn', exact: true })).toHaveCount(0);

  const receipt = await write('purchase-receipts', { supplier: 'Fixture',
    lines: [{ productId: product.id, quantity: 1, unitPriceMinor: '5000' }] });
  await write('purchase-receipts/' + receipt.id + '/complete', {});
  const counter = await write('bookings', { requestId: randomUUID(), customerId: customer.id, lines: [{ productId: product.id, quantity: 1 }] });
  await write('bookings/' + counter.id + '/open', {});
  await page.reload();
  const atCounter = page.locator('article').filter({ has: page.getByRole('heading', { name: new RegExp('^' + counter.code + ' ·') }) });
  await atCounter.getByRole('button', { name: 'Lập hóa đơn', exact: true }).click();
  await atCounter.getByRole('form',{name:'Hóa đơn '+counter.code}).getByLabel('Tiền khách đưa (₫)').fill('10000');
  await atCounter.getByRole('button', { name: 'Xác nhận hóa đơn', exact: true }).click();
  await expect(page.getByRole('heading', { name: counter.code + ' · Đã lập hóa đơn' })).toBeVisible();
  await expect(atCounter).toContainText('Đã đổi tên');
  const after = await page.request.get('/api/v1/product-catalog?q=' + tag);
  expect((await after.json()).items[0].skus[0]).toMatchObject({ onHand: 0, bookedQuantity: '1' });
});

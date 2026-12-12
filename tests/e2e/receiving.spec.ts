import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

async function logIn(page: Page, username: 'admin' | 'orders') {
  await page.goto('/');
  await page.getByRole('link', { name: 'Đăng nhập' }).click();
  await page.locator('#username').fill(username);
  await page.locator('#password').fill('MyaLocalTest123!');
  await page.locator('#kc-login').click();
  await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toBeVisible();
}

test('creates an SKU, posts a receipt and verifies balance and PDF', async ({ page }) => {
  const sku = 'E2E-' + randomUUID().slice(0, 8).toUpperCase();
  const supplier = 'NCC test ' + sku;
  const anonymous = await page.request.get('/api/v1/products');
  expect(anonymous.status()).toBe(401);
  await logIn(page, 'admin');
  const unit = 'Thỏi ' + sku;
  await page.getByRole('link', { name: 'Thiết lập', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo đơn vị tính', exact: true }).click();
  const unitForm = page.getByRole('dialog', { name: 'Tạo đơn vị tính' });
  await unitForm.getByLabel('Tên đơn vị tính').fill(unit);
  await unitForm.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByRole('rowheader', { name: unit, exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo hàng hóa', exact: true }).click();
  const productForm = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  await productForm.getByLabel('Mã SKU').fill(sku);
  await productForm.getByLabel('Tên hàng').fill('Mặt hàng thử PDF');
  await productForm.getByLabel('Đơn vị cơ bản').selectOption({ label: unit });
  await productForm.getByRole('button', { name: 'Lưu hàng hóa' }).click();
  const product = page.getByRole('row').filter({ has: page.getByRole('cell', { name: sku, exact: true }) });
  await expect(product.getByRole('cell', { name: '0 ' + unit, exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Nhập hàng' }).click();
  await page.getByLabel('Nhà cung cấp').fill(supplier);
  await page.getByLabel('Hàng hóa 1').selectOption({ label: sku + ' · Mặt hàng thử PDF' });
  await page.getByLabel('Số lượng 1').fill('2');
  await page.getByRole('button', { name: 'Lưu tạm' }).click();
  const row = page.getByRole('row').filter({ hasText: supplier });
  await expect(row.getByText('Phiếu tạm')).toBeVisible();
  await row.getByRole('button', { name: 'Hoàn thành' }).click();
  await row.getByRole('button', { name: 'Xác nhận nhập kho' }).click();
  await expect(row.getByText('Đã nhập kho')).toBeVisible();
  const pdf = row.getByRole('link', { name: 'Mở PDF' });
  await expect(pdf).toBeVisible({ timeout: 50_000 });
  const path = await pdf.getAttribute('href');
  expect(path).toMatch(/^\/api\/v1\/documents\//);
  const result = await page.request.get(path!);
  expect(result.status()).toBe(200);
  expect(result.headers()['content-type']).toContain('application/pdf');
  expect((await result.body()).subarray(0, 4).toString()).toBe('%PDF');
  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await expect(product.getByRole('cell', { name: '2 ' + unit, exact: true })).toBeVisible();
  await product.getByRole('button', { name: `Xem thẻ kho ${sku}`, exact: true }).click();
  const ledger = page.getByRole('dialog', { name: 'Thẻ kho' });
  await expect(ledger.getByRole('row')).toHaveCount(2);
  await expect(ledger.getByRole('row').nth(1).getByRole('cell')).toHaveText([/\S/, '+2', '0', '2']);
});

test('orders role cannot complete a receipt through the API', async ({ page }) => {
  await logIn(page, 'orders');
  await expect(page.getByRole('link', { name: 'Nhập hàng' })).toHaveCount(0);
  const result = await page.request.post('/api/v1/purchase-receipts/' + randomUUID() + '/complete',
    { headers: { origin: new URL(page.url()).origin } });
  expect(result.status()).toBe(403);
  expect((await result.json()).code).toBe('FORBIDDEN');
});

test('creates five variants together and receives stock for just one SKU', async ({ page }) => {
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const name = 'Son biến thể ' + tag;
  const unit = 'Thỏi ' + tag;
  const color = 'Màu ' + tag;
  const size = 'Dung tích ' + tag;
  await logIn(page, 'admin');
  const origin = { origin: new URL(page.url()).origin };
  const baseUnit = await page.request.post('/api/v1/units', { headers: origin, data: { name: unit } });
  expect(baseUnit.status()).toBe(201);
  const { id: baseUnitId } = await baseUnit.json();
  for (const attribute of [color, size]) {
    expect((await page.request.post('/api/v1/product-attributes', { headers: origin, data: { name: attribute } })).status()).toBe(201);
  }
  const existingSku = `${tag}-DUP`;
  expect((await page.request.post('/api/v1/products', {
    headers: origin, data: { sku: existingSku, name: 'SKU kiểm tra trùng', baseUnitId },
  })).status()).toBe(201);

  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo hàng hóa', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  await form.getByRole('radio', { name: 'Hàng nhiều biến thể' }).check();
  await form.getByLabel('Tên hàng', { exact: true }).fill(name);
  await form.getByRole('combobox', { name: 'Đơn vị cơ bản', exact: true }).selectOption({ label: unit });
  await form.getByRole('combobox', { name: 'Thuộc tính 1', exact: true }).selectOption({ label: color });
  await form.getByLabel('Giá trị ' + color).fill('Đỏ\nHồng');
  await form.getByRole('button', { name: 'Thêm thuộc tính' }).click();
  await form.getByRole('combobox', { name: 'Thuộc tính 2', exact: true }).selectOption({ label: size });
  await form.getByLabel('Giá trị ' + size).fill('30 ml\n50 ml\n100 ml');
  await form.getByRole('button', { name: 'Sinh bảng biến thể' }).click();
  const rows = ['Đỏ / 30 ml', 'Đỏ / 50 ml', 'Đỏ / 100 ml', 'Hồng / 30 ml', 'Hồng / 50 ml'];
  await form.getByRole('checkbox', { name: 'Lưu biến thể Hồng / 100 ml', exact: true }).uncheck();
  for (const [index, label] of rows.entries()) {
    await form.getByLabel('Mã SKU ' + label, { exact: true }).fill(`${tag}-${index + 1}`);
  }
  const barcode = '00' + tag;
  await form.getByLabel('Mã vạch Đỏ / 30 ml', { exact: true }).fill(barcode);
  await form.getByLabel('Giá bán Đỏ / 30 ml', { exact: true }).fill('175000');
  const lastSku = form.getByLabel('Mã SKU Hồng / 50 ml', { exact: true });
  await lastSku.fill(existingSku);
  const save = form.getByRole('button', { name: 'Lưu hàng hóa', exact: true });
  const conflict = page.waitForResponse(response => response.url().endsWith('/api/v1/product-groups'));
  await save.click();
  expect((await conflict).status()).toBe(409);
  await expect(form.getByRole('alert')).toBeVisible();
  await expect(form.getByLabel('Giá bán Đỏ / 30 ml', { exact: true })).toHaveValue('175000');
  const findGroup = () => page.request.get('/api/v1/product-catalog', { params: { q: name } });
  expect((await (await findGroup()).json()).totalSkus).toBe(0);

  await lastSku.fill(`${tag}-5`);
  await save.click();
  await expect(form).toHaveCount(0);
  await page.getByRole('button', { name, exact: true }).click();
  await page.getByRole('button', { name: name + ' — Đỏ / 30 ml', exact: true }).click();
  await expect(page.getByRole('region', { name: `Chi tiết ${tag}-1` }).getByText(barcode)).toBeVisible();
  const created = await (await findGroup()).json();
  expect(created).toMatchObject({ totalGroups: 1, totalSkus: 5, items: [{ name, isGroup: true }] });
  expect(created.items[0].skus).toEqual(expect.arrayContaining([expect.objectContaining({
    sku: `${tag}-1`, onHand: 0, barcode, salePrice: 175000, baseUnit: { id: baseUnitId, name: unit },
  })]));

  const draft = await page.request.post('/api/v1/purchase-receipts', { headers: origin, data: {
    supplier: 'NCC biến thể ' + tag, note: '', lines: [{
      productId: created.items[0].skus.find((product: { sku: string }) => product.sku === `${tag}-1`).id,
      quantity: 2, unitPriceMinor: '0',
    }],
  } });
  expect(draft.status()).toBe(201);
  const { id: receiptId } = await draft.json();
  expect((await page.request.post(`/api/v1/purchase-receipts/${receiptId}/complete`, { headers: origin })).status()).toBe(200);
  const stocked = await (await findGroup()).json();
  expect(stocked.items[0].skus.map(({ sku, onHand }: { sku: string; onHand: number }) => [sku, onHand]).sort())
    .toEqual(rows.map((_, index) => [`${tag}-${index + 1}`, index ? 0 : 2]));
});

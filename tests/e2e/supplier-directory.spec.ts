import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page) {
  const fixtureToken = process.env.MYA_SUPPLIER_E2E_SESSION;
  if (fixtureToken) {
    const origin = new URL(test.info().project.use.baseURL!);
    if (origin.hostname !== 'localhost' && origin.hostname !== '127.0.0.1') throw new Error('Expected a loopback fixture');
    await page.context().addCookies([{ name: 'mya_session', value: fixtureToken, url: origin.origin }]);
    await page.goto('/');
  } else {
    await page.goto('/');
    await page.getByRole('link', { name: 'Đăng nhập' }).click();
    await page.locator('#username').fill('admin');
    await page.locator('#password').fill('MyaLocalTest123!');
    await page.locator('#kc-login').click();
  }
}

test('creates and edits a supplier through the real directory and keeps its system code', async ({ page }) => {
  const name = 'NCC E2E ' + randomUUID().slice(0, 8);
  await signIn(page);
  await page.getByRole('button', { name: 'Mua hàng', exact: true }).click();
  await page.getByRole('link', { name: 'Nhà cung cấp', exact: true }).click();
  await page.locator('.work-bar').getByRole('button', { name: 'Nhà cung cấp', exact: true }).click();
  const create = page.getByRole('dialog', { name: 'Tạo nhà cung cấp' });
  await create.getByLabel('Tên nhà cung cấp').fill(name);
  await create.getByLabel('Điện thoại').fill('000000102');
  const created = page.waitForResponse(response => response.url().endsWith('/api/v1/suppliers') && response.request().method() === 'POST');
  await create.getByRole('button', { name: 'Lưu', exact: true }).click();
  const createResponse = await created;
  expect(createResponse.status()).toBe(201);
  const row = await createResponse.json();
  expect(row.code).toMatch(/^NCC[0-9]{6,}$/);
  await expect(create).toHaveCount(0);
  await page.getByRole('button', { name, exact: true }).click();
  await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Sửa nhà cung cấp' });
  await editor.getByLabel('Tên nhà cung cấp').fill(name + ' mới');
  await expect(editor.getByLabel('Mã nhà cung cấp')).toHaveValue(row.code);
  const edited = page.waitForResponse(response => response.url().endsWith('/api/v1/suppliers/' + row.id) && response.request().method() === 'PATCH');
  await editor.getByRole('button', { name: 'Lưu', exact: true }).click();
  const patchResponse = await edited;
  expect(patchResponse.ok()).toBe(true);
  expect(await patchResponse.json()).toMatchObject({ id: row.id, code: row.code, phone: '000000102', version: row.version + 1 });
  await expect(page.getByRole('button', { name: name + ' mới', exact: true })).toBeVisible();
});

test('links a real receipt, preserves its snapshot, opens history and downloads selected suppliers', async ({ page }) => {
  await signIn(page);
  const tag = randomUUID().slice(0, 8);
  const name = 'Nhà cung cấp phiếu ' + tag;
  const sku = 'SUP-E2E-' + tag.toUpperCase();
  const headers = { origin: new URL(page.url()).origin };
  const unit = await page.request.post('/api/v1/units', { headers, data: { name: 'Đơn vị ' + tag } });
  expect(unit.status()).toBe(201);
  const category = await page.request.post('/api/v1/catalog-settings/categories', { headers, data: { name: 'Nhóm ' + tag } });
  expect(category.status()).toBe(201);
  const product = await page.request.post('/api/v1/products', { headers, data: {
    name: 'Hàng nhập ' + tag, sku, baseUnitId: (await unit.json()).id, categoryId: (await category.json()).id,
  } });
  expect(product.status()).toBe(201);

  const purchaseMenu = page.getByRole('button', { name: 'Mua hàng', exact: true });
  await purchaseMenu.click();
  await page.getByRole('link', { name: 'Nhập hàng', exact: true }).click();
  await page.getByRole('link', { name: 'Lập nhanh theo luồng cũ' }).click();
  await page.getByLabel('Ghi chú', { exact: true }).fill('Kiểm thử giữ nháp ' + tag);
  await page.getByLabel('Hàng hóa 1').selectOption((await product.json()).id);
  await page.getByLabel('Số lượng 1').fill('2');
  await page.getByLabel('Đơn giá 1 (₫)', { exact: true }).fill('1234');
  await page.getByRole('button', { name: 'Thêm nhà cung cấp', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Tạo nhà cung cấp' });
  await editor.getByLabel('Tên nhà cung cấp').fill(name);
  await editor.getByLabel('Điện thoại').fill('00004243');
  const createSupplier = page.waitForResponse(r => r.url().endsWith('/api/v1/suppliers') && r.request().method() === 'POST');
  await editor.getByRole('button', { name: 'Lưu', exact: true }).click();
  const saved = await createSupplier;
  expect(saved.status()).toBe(201);
  const supplier = await saved.json();
  await expect(editor).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Nhà cung cấp', exact: true })).toHaveValue(name);
  await expect(page.getByLabel('Số lượng 1')).toHaveValue('2');
  const receipt = page.waitForResponse(r => r.url().endsWith('/api/v1/purchase-receipts') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Lưu tạm' }).click();
  const draft = await receipt;
  expect(draft.status()).toBe(201);
  expect(draft.request().postDataJSON().supplierId).toBe(supplier.id);
  const document = await draft.json();
  const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: document.code, exact: true }) });
  await row.getByRole('button', { name: 'Hoàn thành', exact: true }).click();
  await row.getByRole('button', { name: 'Xác nhận nhập kho' }).click();
  await expect(row.getByText('Đã nhập hàng', { exact: true })).toBeVisible();

  const rename = await page.request.patch('/api/v1/suppliers/' + supplier.id, { headers, data: {
    expectedVersion: supplier.version, name: name + ' đã đổi',
  } });
  expect(rename.ok()).toBe(true);
  await purchaseMenu.click();
  await page.getByRole('link', { name: 'Nhà cung cấp', exact: true }).click();
  await page.getByRole('searchbox').fill(supplier.code);
  await page.getByRole('button', { name: name + ' đã đổi', exact: true }).click();
  await page.getByRole('tab', { name: 'Lịch sử nhập/trả hàng' }).click();
  await page.getByRole('button', { name: document.code, exact: true }).click();
  const view = page.getByRole('dialog', { name: 'Phiếu nhập ' + document.code });
  await expect(view.getByText(name, { exact: true })).toBeVisible();
  await expect(view.getByText(sku, { exact: true })).toBeVisible();
  await view.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Chọn ' + name + ' đã đổi', exact: true }).check();
  await page.locator('.work-bar').getByRole('button', { name: 'Xuất file', exact: true }).click();
  const exportDialog = page.getByRole('dialog', { name: 'Xuất danh sách nhà cung cấp' });
  await exportDialog.getByLabel('Định dạng').selectOption('csv');
  const download = page.waitForEvent('download');
  await exportDialog.getByRole('button', { name: 'Tải xuống', exact: true }).click();
  const downloaded = await download;
  expect(downloaded.suggestedFilename()).toMatch(/^NhaCungCap_[0-9]{8}-[0-9]{4}[.]csv$/);
  const stream = await downloaded.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const csv = Buffer.concat(chunks).toString('utf8');
  expect(csv).toContain(supplier.code);
  expect(csv).toContain(name + ' đã đổi');
  expect(csv).toContain('00004243');
});

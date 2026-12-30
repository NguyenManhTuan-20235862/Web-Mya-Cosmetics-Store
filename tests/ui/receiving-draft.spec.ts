import { expect, test } from '@playwright/test';

test('locks draft edits while saving and keeps the values on failure', async ({ page }) => {
  const product = { id: 'b0b834c5-ff6c-4681-8a3b-fd037f65d371', sku: 'PN-001', name: 'Hàng mẫu', onHand: 0, baseUnit: null };
  const response = Promise.withResolvers<void>();
  await page.route('**/api/v1/session', route => route.fulfill({
    json: {enabledModules:['goods','stocktake'], id: 'preview-user', role: 'ADMIN', displayName: 'Nhân viên kiểm thử' },
  }));
  await page.route('**/api/v1/products?usage=receiving', route => route.fulfill({ json: [product] }));
  await page.route('**/api/v1/purchase-receipts', async route => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: [] });
      return;
    }
    await response.promise;
    await route.fulfill({ status: 409, json: { detail: 'Không thể lưu phiếu mẫu.' } });
  });

  try {
    await page.goto('/warehouse/receipts/legacy');
    const supplier = page.getByRole('textbox', { name: 'Nhà cung cấp', exact: true });
    const note = page.getByLabel('Ghi chú', { exact: true });
    await supplier.fill('Nhà cung cấp mẫu');
    await note.fill('Ghi chú cần giữ');
    await page.getByLabel('Hàng hóa 1').selectOption(product.id);
    await page.getByRole('button', { name: 'Thêm dòng' }).click();
    await page.getByLabel('Hàng hóa 2').selectOption(product.id);
    const request = page.waitForRequest(item => item.method() === 'POST' && item.url().endsWith('/purchase-receipts'));
    await page.getByRole('button', { name: 'Lưu tạm', exact: true }).click();
    expect((await request).postDataJSON()).toMatchObject({ note: 'Ghi chú cần giữ' });
    await expect(note).toBeDisabled();
    await expect(supplier).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Thêm dòng' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Bỏ dòng 2' })).toBeDisabled();

    response.resolve();
    await expect(page.getByRole('alert')).toHaveText('Không thể lưu phiếu mẫu.');
    await expect(note).toBeEnabled();
    await expect(note).toHaveValue('Ghi chú cần giữ');
    await expect(supplier).toHaveValue('Nhà cung cấp mẫu');
    await expect(page.getByLabel('Hàng hóa 2')).toHaveValue(product.id);
  } finally {
    response.resolve();
  }
});

test('creates a selected supplier without clearing the current receipt draft', async ({ page }) => {
  const product = { id: 'b0b834c5-ff6c-4681-8a3b-fd037f65d371', sku: 'PN-042', name: 'Dòng cần giữ' };
  const added = { id: 'b0b834c5-ff6c-4681-8a3b-fd037f65d312', name: 'NCC trong phiếu', code: 'NCC000421',
    groupId: null, groupName: null, createdAt: null, version: 1 };
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'], id: 'ui42', role: 'ADMIN', permissions: [], displayName: 'Kiểm thử' } }));
  await page.route('**/api/v1/supplier-groups', route => route.fulfill({ json: [] }));
  await page.route('**/api/v1/suppliers', route => route.fulfill({ status: 201, json: added }));
  await page.route('**/api/v1/products?usage=receiving', route => route.fulfill({ json: [product] }));
  await page.route('**/receiving-units', route => route.fulfill({ json: [] }));
  await page.route('**/api/v1/purchase-receipts', route => route.request().method() === 'POST'
    ? route.fulfill({ status: 422, json: { detail: 'Nhà cung cấp đã chọn không tồn tại. Hãy chọn lại.' } })
    : route.fulfill({ json: [] }));
  await page.goto('/warehouse/receipts/legacy');
  await page.getByLabel('Ghi chú', { exact: true }).fill('Bản nháp cần giữ');
  await page.getByLabel('Hàng hóa 1').selectOption(product.id);
  await page.getByLabel('Số lượng 1').fill('7');
  await page.getByLabel('Đơn giá 1 (₫)', { exact: true }).fill('2800');
  await page.getByRole('button', { name: 'Thêm nhà cung cấp', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Tạo nhà cung cấp' });
  await dialog.getByLabel('Tên nhà cung cấp').fill(added.name);
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Nhà cung cấp', exact: true })).toHaveValue(added.name);
  await expect(page.getByLabel('Ghi chú', { exact: true })).toHaveValue('Bản nháp cần giữ');
  await expect(page.getByLabel('Số lượng 1')).toHaveValue('7');
  await expect(page.getByLabel('Đơn giá 1 (₫)')).toHaveValue('2.800');
  const post = page.waitForRequest(request => request.method() === 'POST' && request.url().endsWith('/purchase-receipts'));
  await page.getByRole('button', { name: 'Lưu tạm' }).click();
  expect((await post).postDataJSON()).toEqual({ supplierId: added.id, note: 'Bản nháp cần giữ',
    lines: [{ productId: product.id, quantity: 7, unitPriceMinor: '2800' }] });
  await expect(page.getByRole('alert')).toContainText('Hãy chọn lại.');
  await expect(page.getByLabel('Hàng hóa 1')).toHaveValue(product.id);
});

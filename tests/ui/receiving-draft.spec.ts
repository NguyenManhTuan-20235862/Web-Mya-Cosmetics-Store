import { expect, test } from '@playwright/test';

test('locks draft edits while saving and keeps the values on failure', async ({ page }) => {
  const product = { id: 'b0b834c5-ff6c-4681-8a3b-fd037f65d371', sku: 'PN-001', name: 'Hàng mẫu', onHand: 0, baseUnit: null };
  const response = Promise.withResolvers<void>();
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id: 'preview-user', role: 'ADMIN', displayName: 'Nhân viên kiểm thử' },
  }));
  await page.route('**/api/v1/products', route => route.fulfill({ json: [product] }));
  await page.route('**/api/v1/purchase-receipts', async route => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: [] });
      return;
    }
    await response.promise;
    await route.fulfill({ status: 409, json: { detail: 'Không thể lưu phiếu mẫu.' } });
  });

  try {
    await page.goto('/warehouse/receipts');
    const supplier = page.getByLabel('Nhà cung cấp');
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

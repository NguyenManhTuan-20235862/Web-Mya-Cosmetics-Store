import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('HH34 downloads the visible SKU ledger in both formats through Store', async ({ page, baseURL }, testInfo) => {
  const session = process.env.MYA_HH34_E2E_SESSION;
  const origin = new URL(baseURL!).origin;
  test.skip(!session || origin !== 'http://localhost:5177', 'Run against the isolated HH34 test service');
  await page.context().addCookies([{ name: 'mya_session', value: session!, url: origin }]);
  const tag = 'HH34-' + randomUUID().slice(0, 8).toUpperCase();
  const post = (path: string, data: object) => page.request.post(path, { headers: { origin }, data });
  const unit = await post('/api/v1/units', { name: 'Chai ' + tag });
  const category = await post('/api/v1/catalog-settings/categories', { name: 'Nhóm ' + tag });
  expect(unit.status()).toBe(201);
  expect(category.status()).toBe(201);
  const product = await post('/api/v1/products', { sku: tag, name: 'SKU ' + tag,
    categoryId: (await category.json()).id, baseUnitId: (await unit.json()).id });
  expect(product.status()).toBe(201);
  const productId = (await product.json()).id;
  const supplier = 'Nhà cung cấp ' + tag;
  const receipt = await post('/api/v1/purchase-receipts', { supplier, lines: [{ productId, quantity: 3, unitPriceMinor: '1000' }] });
  expect(receipt.status()).toBe(201);
  const { id, code } = await receipt.json();
  expect((await post('/api/v1/purchase-receipts/' + id + '/complete', {})).status()).toBe(200);
  await page.setViewportSize({ width: 420, height: 880 });
  await page.goto('/');
  const lowStock = page.getByRole('region', { name: 'Sắp hết hàng' });
  await expect(lowStock).toContainText('1 SKU');
  await lowStock.getByRole('link', { name: 'Xem hàng sắp hết' }).click();
  await expect(page).toHaveURL(/\/products\?stock=low-stock$/);
  await page.getByRole('button', { name: 'SKU ' + tag, exact: true }).click();
  const detail = page.getByRole('region', { name: 'Chi tiết ' + tag, exact: true });
  await detail.getByRole('tab', { name: 'Tồn kho' }).click();
  await expect(detail.getByText('Giá vốn bình quân', { exact: true })).toBeVisible();
  await expect(detail.getByText('1.000 ₫', { exact: true })).toBeVisible();
  await detail.getByRole('tab', { name: 'Thẻ kho' }).click();
  await expect(detail.getByRole('row').filter({ hasText: code })).toContainText(supplier);
  for (const format of ['xlsx', 'csv'] as const) {
    await detail.getByRole('button', { name: 'Xuất file' }).click();
    const dialog = page.getByRole('dialog', { name: 'Xuất Thẻ kho' });
    await dialog.getByRole('combobox', { name: 'Định dạng' }).selectOption(format);
    const next = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Tải xuống' }).click();
    const file = await next;
    expect(file.suggestedFilename()).toMatch(/^TheKho_ChiTiet_\d{8}-\d{4}\.(xlsx|csv)$/);
    expect(file.suggestedFilename()).toMatch(new RegExp('\\.' + format + '$'));
    const path = testInfo.outputPath('TheKho-test.' + format);
    await file.saveAs(path);
    const body = await readFile(path);
    if (format === 'csv') {
      expect(body.toString('utf8').trimEnd().split('\r\n')).toHaveLength(2);
      expect(body.toString('utf8')).toContain('"' + code + '","Nhập hàng","' + supplier + '",3,0,3');
    } else {
      expect(body.readUInt32LE(0)).toBe(0x04034b50);
    }
    await expect(dialog).toHaveCount(0);
  }
  expect(await page.locator('html').evaluate(el => el.scrollWidth)).toBe(420);
});
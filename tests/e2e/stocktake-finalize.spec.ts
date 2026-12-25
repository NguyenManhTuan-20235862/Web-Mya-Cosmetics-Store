import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('Admin balances and cancels saved drafts with the confirmation UI', async ({ page, baseURL }) => {
  const session = process.env.MYA_HH29_E2E_SESSION;
  const origin = new URL(baseURL!).origin;
  test.skip(!session || origin !== 'http://localhost:5177', 'Use isolated stocktake fixture');
  await page.context().addCookies([{ name: 'mya_session', value: session!, url: origin }]);
  const tag = 'COUNT-' + randomUUID().slice(0, 6).toUpperCase();
  const post = (url: string, data: object) => page.request.post(url, { headers: { origin }, data });
  const unit = await post('/api/v1/units', { name: 'Chai ' + tag });
  const category = await post('/api/v1/catalog-settings/categories', { name: 'Nhóm ' + tag });
  const product = await post('/api/v1/products', { sku: tag, name: 'SKU ' + tag,
    categoryId: (await category.json()).id, baseUnitId: (await unit.json()).id });
  expect(product.status()).toBe(201);
  const productId = (await product.json()).id;
  const draft = async (actual: number, version: number) => {
    const response = await post('/api/v1/stocktakes', { requestId: randomUUID(), note: '',
      lines: [{ productId, version, actual }] });
    expect(response.status()).toBe(201);
    return await response.json();
  };
  const first = await draft(8, 0);
  await page.setViewportSize({ width: 420, height: 880 });
  await page.goto('/inventory/stocktakes?draft=' + first.id);
  await page.getByRole('button', { name: 'Cân bằng kho', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('giá vốn');
  await page.getByRole('textbox', { name: 'Giá vốn ban đầu ' + tag }).fill('12,3456');
  await page.getByRole('button', { name: 'Tính lại chênh lệch', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận cân bằng', exact: true }).click();
  const details = page.getByRole('region', { name: 'Chi tiết phiếu kiểm kho', exact: true });
  await expect(details.getByRole('heading', { name: first.code, exact: true })).toBeVisible();
  await expect(details.getByText('Đã cân bằng', { exact: true })).toBeVisible();
  const ledger = await page.request.get('/api/v1/products/' + productId + '/stock-ledger');
  expect(await ledger.json()).toMatchObject([{ kind: 'STOCKTAKE', delta: 8, stocktake: { id: first.id, code: first.code } }]);
  const second = await draft(1, 1);
  await page.goto('/inventory/stocktakes?draft=' + second.id);
  await page.getByRole('button', { name: 'Hủy phiếu tạm', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Xác nhận hủy', exact: true })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Lý do hủy', exact: true }).fill('Đếm lại');
  await page.getByRole('button', { name: 'Xác nhận hủy', exact: true }).click();
  await expect(details.getByRole('heading', { name: second.code, exact: true })).toBeVisible();
  await expect(details.getByText('Đã hủy', { exact: true })).toBeVisible();
  expect(await (await page.request.get('/api/v1/products/' + productId + '/stock-ledger')).json()).toHaveLength(1);
  expect(await page.locator('html').evaluate(el => el.scrollWidth)).toBe(420);
});

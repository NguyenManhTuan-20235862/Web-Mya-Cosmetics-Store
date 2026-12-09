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
  const product = page.getByRole('row').filter({ hasText: sku });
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
});

test('orders role cannot complete a receipt through the API', async ({ page }) => {
  await logIn(page, 'orders');
  await expect(page.getByRole('link', { name: 'Nhập hàng' })).toHaveCount(0);
  const result = await page.request.post('/api/v1/purchase-receipts/' + randomUUID() + '/complete',
    { headers: { origin: 'http://localhost:5173' } });
  expect(result.status()).toBe(403);
  expect((await result.json()).code).toBe('FORBIDDEN');
});

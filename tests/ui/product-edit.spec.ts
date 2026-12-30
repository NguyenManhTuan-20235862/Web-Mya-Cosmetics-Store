import { catalogSession } from './staff.js';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '@mya/api-client';

type Product = components['schemas']['Product'];
const product: Product = {
  id: 'b0b834c5-ff6c-4681-8a3b-fd037f65d371', sku: 'SON-001', name: 'Son dưỡng có màu', onHand: 12,
  baseUnit: null, barcode: '8930001', salePrice: 0,
};

async function openProduct(page: Page, current: Product, role: 'ADMIN' | 'EDITOR' | 'READER' = 'ADMIN', source: () => Product = () => current) {
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id: 'edit-user', ...catalogSession(role), displayName: 'Nhân viên thử nghiệm' },
  }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku', 'name', 'stock', 'status'] } }));
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({
    json: { items: [{ id: source().id, name: source().name, isGroup: false, skus: [source()] }], page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1 },
  }));
  await page.goto('/products');
  await page.getByRole('button', { name: current.name, exact: true }).click();
}

test('prefills legacy blanks, sends only changed fields, and refreshes after save', async ({ page }) => {
  const legacy = { ...product };
  delete legacy.barcode;
  delete legacy.salePrice;
  let saved = legacy;
  await page.setViewportSize({ width: 390, height: 844 });
  await openProduct(page, legacy, 'EDITOR', () => saved);
  const details = page.getByRole('region', { name: `Chi tiết ${legacy.sku}` });
  await details.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sửa hàng hóa' });
  await expect(dialog.getByLabel('Mã SKU')).toHaveValue('SON-001');
  await expect(dialog.getByLabel('Tên hàng')).toHaveValue('Son dưỡng có màu');
  await expect(dialog.getByLabel('Mã vạch')).toHaveValue('');
  await expect(dialog.getByLabel('Giá bán (₫)')).toHaveValue('');
  await expect(dialog.getByRole('button', { name: 'Lưu thay đổi' })).toBeDisabled();

  await dialog.getByLabel('Mã vạch').fill('');
  await dialog.getByLabel('Tên hàng').fill('Son dưỡng mới');
  let body: unknown;
  await page.route(`**/api/v1/products/${legacy.id}`, async route => {
    expect(route.request().method()).toBe('PATCH');
    body = route.request().postDataJSON();
    saved = { ...legacy, name: 'Son dưỡng mới' };
    await route.fulfill({ json: saved });
  });
  await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(dialog).toHaveCount(0);
  expect(body).toEqual({ name: 'Son dưỡng mới' });
  await expect(page.getByRole('region', { name: `Chi tiết ${legacy.sku}` })).toContainText('Son dưỡng mới');
});

test('preserves edits after a duplicate response and allows retry', async ({ page }) => {
  let saved = product;
  await openProduct(page, product, 'ADMIN', () => saved);
  const details = page.getByRole('region', { name: `Chi tiết ${product.sku}` });
  await details.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sửa hàng hóa' });
  await expect(dialog.getByLabel('Giá bán (₫)')).toHaveValue('0');
  await dialog.getByLabel('Giá bán (₫)').fill('00');
  await expect(dialog.getByRole('button', { name: 'Lưu thay đổi' })).toBeDisabled();
  await dialog.getByLabel('Mã SKU').fill('SON-002');
  await dialog.getByLabel('Mã vạch').fill('');
  let attempts = 0;
  await page.route(`**/api/v1/products/${product.id}`, async route => {
    attempts++;
    if (attempts === 1) {
      await route.fulfill({ status: 409, json: { detail: 'Mã SKU đã được sử dụng.' } });
      return;
    }
    expect(route.request().postDataJSON()).toEqual({ sku: 'SON-002', barcode: null });
    saved = { ...product, sku: 'SON-002', barcode: null };
    await route.fulfill({ json: saved });
  });
  await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Mã SKU đã được sử dụng.');
  await expect(dialog.getByLabel('Mã SKU')).toHaveValue('SON-002');
  await expect(dialog.getByLabel('Mã vạch')).toHaveValue('');
  await expect(dialog.getByLabel('Giá bán (₫)')).toHaveValue('0');
  await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('cell', { name: 'SON-002', exact: true })).toBeVisible();
});

test('edits stock thresholds with defaults, validation, and retained errors', async ({ page }) => {
  const current = { ...product, minStock: 5, maxStock: 999999999 };
  await openProduct(page, current);
  const details = page.getByRole('region', { name: `Chi tiết ${current.sku}` });
  await details.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sửa hàng hóa' });
  await expect(dialog.getByLabel('Định mức tồn ít nhất')).toHaveValue('5');
  await expect(dialog.getByLabel('Định mức tồn nhiều nhất')).toHaveValue('999.999.999');
  await dialog.getByLabel('Định mức tồn ít nhất').fill('12');
  await dialog.getByLabel('Định mức tồn nhiều nhất').fill('10');
  await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(dialog.getByLabel('Định mức tồn ít nhất')).toHaveValue('12');
  await dialog.getByLabel('Định mức tồn nhiều nhất').fill('999999999');
  let body: unknown;
  await page.route(`**/api/v1/products/${current.id}`, async route => {
    body = route.request().postDataJSON(); await route.fulfill({ json: { ...current, minStock: 12 } });
  });
  await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(dialog).toHaveCount(0);
  expect(body).toEqual({ minStock: 12 });
});

test('shows real stock thresholds and status in the Stock tab', async ({ page }) => {
  await openProduct(page, { ...product, onHand: 4, baseUnit: { id: 'unit-1', name: 'tuýp' }, minStock: 5, maxStock: 20 });
  const details = page.getByRole('region', { name: `Chi tiết ${product.sku}` });
  await details.getByRole('tab', { name: 'Tồn kho' }).click();
  await expect(details.getByRole('tabpanel')).toContainText('4 tuýp');
  await expect(details.getByRole('tabpanel')).toContainText('5');
  await expect(details.getByRole('tabpanel')).toContainText('20');
  await expect(details.getByRole('tabpanel')).toContainText('Dưới định mức');
});

test('keeps the open dialog baseline when the catalog refreshes', async ({ page }) => {
  let current = product;
  await openProduct(page, product, 'ADMIN', () => current);
  const dialog = page.getByRole('dialog', { name: 'Sửa hàng hóa' });
  await page.getByRole('region', { name: `Chi tiết ${product.sku}` }).getByRole('button', { name: 'Chỉnh sửa' }).click();
  current = { ...product, name: 'Tên mới từ máy chủ' };
  await page.evaluate(() => {
    for (const state of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
      window.dispatchEvent(new Event('visibilitychange'));
    }
    Reflect.deleteProperty(document, 'visibilityState');
  });
  await expect(page.locator(`[aria-label="Chi tiết ${product.sku}"]`)).toContainText('Tên mới từ máy chủ');
  await expect(dialog.getByLabel('Tên hàng')).toHaveValue(product.name);
  await dialog.getByLabel('Mã SKU').fill('SON-003');
  let body: unknown;
  await page.route(`**/api/v1/products/${product.id}`, async route => {
    body = route.request().postDataJSON();
    await route.fulfill({ json: { ...current, sku: 'SON-003' } });
  });
  await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(dialog).toHaveCount(0);
  expect(body).toEqual({ sku: 'SON-003' });
});

test('does not expose editing to a read-only role', async ({ page }) => {
  await openProduct(page, product, 'READER');
  await expect(page.getByRole('region', { name: `Chi tiết ${product.sku}` }).getByRole('button', { name: 'Chỉnh sửa' })).toHaveCount(0);
});

test('keeps the edit action out of inactive SKU details', async ({ page }) => {
  await openProduct(page, { ...product, active: false });
  await expect(page.getByRole('region', { name: `Chi tiết ${product.sku}` }).getByRole('button', { name: 'Chỉnh sửa' })).toHaveCount(0);
});

test('edits only one loaded variant value and retains the draft on a duplicate response', async ({ page }) => {
  const attributeId = 'b3bfb91c-62b2-41c6-93eb-0344775563d6';
  const original = { ...product, attributes: [{ id: attributeId, name: 'Màu', value: 'Đỏ' }] };
  let saved: Product = original;
  const requests: unknown[] = [];
  await page.route('**/api/v1/products/' + product.id, async route => {
    const patch = route.request().postDataJSON();
    requests.push(patch);
    if (requests.length === 1) {
      await route.fulfill({ status: 409, json: { code: 'VARIANT_DUPLICATE', detail: 'Tổ hợp thuộc tính đã tồn tại' } });
    } else {
      saved = { ...original, attributes: [{ id: attributeId, name: 'Màu', value: 'Hồng' }] };
      await route.fulfill({ json: saved });
    }
  });
  await openProduct(page, original, 'EDITOR', () => saved);
  await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sửa hàng hóa' });
  const value = dialog.getByLabel('Giá trị: Màu');
  await expect(value).toHaveValue('Đỏ');
  await value.fill('Cam');
  await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Tổ hợp thuộc tính đã tồn tại');
  await expect(value).toHaveValue('Cam');
  await value.fill('  Hồng  ');
  await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(dialog).toHaveCount(0);
  expect(requests).toEqual(['Cam', 'Hồng'].map(next => ({
    variantValues: [{ attributeId, expectedValue: 'Đỏ', value: next }],
  })));
  await expect(page.getByRole('region', { name: 'Chi tiết SON-001' })).toContainText('Hồng');
});

import { expect, test } from '@playwright/test';

const id = '19bde9c4-3f75-4675-a4c7-ad44c68faeae';
const productId = '39bde9c4-3f75-4675-a4c7-ad44c68faeae';
const unitId = '29bde9c4-3f75-4675-a4c7-ad44c68faeae';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({ json: { id, displayName: 'Quản trị', role: 'ADMIN', permissions: [] } }));
  await page.route('**/api/v1/price-lists?*', route => route.fulfill({ json: [
    { id, name: 'Ưu đãi', active: true, startsAt: '2020-01-01T00:00:00Z', endsAt: '2090-01-01T00:00:00Z' },
  ] }));
});

test('adds one member from common price, filters, and saves zero instead of blank', async ({ page }) => {
  let price: number | null = null;
  await page.route('**/api/v1/price-lists/' + id + '/items?*', route => {
    const query = new URL(route.request().url()).searchParams;
    const hasMatch = (!query.get('q') || query.get('q') === 'A-1') && (query.get('membership') !== 'member' || price !== null);
    return route.fulfill({ json: { page: 1, hasNext: false, items: hasMatch ? [
      { productId, sku: 'A-1', name: 'Serum', active: true, unitId, unitName: 'Chai', commonPriceVnd: 15000, specialPriceVnd: price },
    ] : [] } });
  });
  const sent: unknown[] = [];
  await page.route('**/api/v1/price-lists/' + id + '/items/' + productId + '/' + unitId, route => {
    const payload = route.request().postDataJSON();
    sent.push(payload);
    price = payload.action === 'add' ? payload.expectedCommonPriceVnd : payload.priceVnd;
    return route.fulfill({ json: { priceVnd: price } });
  });
  await page.goto('/settings/goods/price-lists');
  await page.getByRole('button', { name: 'Xem mặt hàng' }).click();
  const items = page.getByRole('region', { name: 'Mặt hàng bảng Ưu đãi' });
  await items.getByRole('button', { name: 'Thêm theo giá chung' }).click();
  const amount = items.getByRole('textbox', { name: 'Giá riêng A-1 · Chai' });
  await expect(amount).toHaveValue('15000');
  await items.getByLabel('Thành viên').selectOption('member');
  await items.getByRole('searchbox', { name: 'SKU hoặc tên hàng' }).fill('A-1');
  await items.getByRole('button', { name: 'Lọc mặt hàng' }).click();
  await amount.fill('');
  await expect(items.getByRole('button', { name: 'Lưu giá' })).toBeDisabled();
  await amount.fill('0');
  await items.getByRole('button', { name: 'Lưu giá' }).click();
  await expect(amount).toHaveValue('0');
  expect(sent).toEqual([
    { action: 'add', expectedCommonPriceVnd: 15000 },
    { action: 'edit', expectedPriceVnd: 15000, priceVnd: 0 },
  ]);
});

test('keeps another unit draft through a failed refresh and clears the old success on conflict', async ({ page }) => {
  let price = 15000;
  let failRefresh = false;
  let writes = 0;
  await page.route('**/api/v1/price-lists/' + id + '/items?*', route => {
    if (failRefresh) {
      failRefresh = false;
      return route.fulfill({ status: 503, json: { detail: 'Không tải được bảng.' } });
    }
    const row = { productId, sku: 'A-1', name: 'Serum', active: true, unitId, unitName: 'Chai',
      commonPriceVnd: 15000, specialPriceVnd: price };
    return route.fulfill({ json: { page: 1, hasNext: false, items: [
      row, { ...row, unitId: '49bde9c4-3f75-4675-a4c7-ad44c68faeae', unitName: 'Hộp', specialPriceVnd: 12000 },
    ] } });
  });
  await page.route('**/api/v1/price-lists/' + id + '/items/' + productId + '/' + unitId, route => {
    if (++writes === 2) return route.fulfill({ status: 409, json: { detail: 'Giá đã thay đổi.' } });
    price = route.request().postDataJSON().priceVnd;
    failRefresh = true;
    return route.fulfill({ json: { priceVnd: price } });
  });
  await page.goto('/settings/goods/price-lists');
  await page.getByRole('button', { name: 'Xem mặt hàng' }).click();
  const bottle = page.getByLabel('Giá riêng A-1 · Chai');
  const box = page.getByLabel('Giá riêng A-1 · Hộp');
  const retry = page.getByRole('button', { name: 'Tải lại mặt hàng' });
  const success = page.getByText('Đã lưu giá riêng cho A-1.', { exact: true });
  await box.fill('17500');
  await bottle.fill('0');
  await bottle.press('Enter');
  await expect(retry).toBeVisible();
  await expect(success).toBeVisible();
  await expect(box).toHaveValue('17500');
  await retry.click();
  await expect(bottle).toBeEnabled();
  await expect(bottle).toHaveValue('0');
  await expect(box).toHaveValue('17500');
  await bottle.fill('9999');
  await bottle.press('Enter');
  await expect(page.getByText('Giá đã thay đổi.')).toBeVisible();
  await expect(success).toHaveCount(0);
  failRefresh = true;
  await page.getByRole('button', { name: 'Tải lại giá' }).click();
  await expect(retry).toBeVisible();
  await expect(bottle).toHaveValue('9999');
  await expect(box).toHaveValue('17500');
  expect(writes).toBe(2);
});

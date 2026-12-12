import { expect, test, type Page } from '@playwright/test';
import type { components } from '@mya/api-client';

type Columns = components['schemas']['ProductListColumns']['columns'];

const group = {
  id: 'd87836a9-c2bd-4b6d-9588-b18b5ae10f8e', name: 'Son màu', isGroup: true,
  skus: [{
    id: 'a4137a53-c4e5-4e6b-b687-dad508c76b9c', sku: 'SON-01', name: 'Son đỏ', onHand: 3, baseUnit: null,
    barcode: '001230', salePrice: 0, minStock: 0, maxStock: 25,
  }],
};

function configurableHeaders(page: Page) {
  return page.getByRole('columnheader')
    .filter({ hasNot: page.getByRole('checkbox') })
    .filter({ hasNot: page.getByRole('button', { name: 'Lọc theo dấu sao', exact: true }) });
}

test('saves supported product columns by account and keeps SKU details accessible on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let account: 'A' | 'B' | null = 'A';
  const saved: Record<'A' | 'B', Columns> = { A: ['stock', 'createdAt', 'sku'], B: ['status', 'name'] };
  const writes: Columns[] = [];
  await page.route('**/api/v1/session', route => account
    ? route.fulfill({ json: { id: account, role: 'ORDERS', displayName: 'Tài khoản ' + account } })
    : route.fulfill({ status: 401, json: {} }));
  await page.route('**/auth/logout', route => {
    account = null;
    return route.fulfill({ status: 204 });
  });
  await page.route('**/api/v1/product-list-columns', route => {
    if (!account) return route.fulfill({ status: 401, json: {} });
    if (route.request().method() === 'GET') return route.fulfill({ json: { columns: saved[account] } });
    const { columns } = route.request().postDataJSON() as { columns: Columns };
    writes.push(columns);
    if (writes.length === 1) return route.fulfill({ status: 500, json: {} });
    saved[account] = columns;
    return route.fulfill({ json: { columns } });
  });
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: {
    items: [group], page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1,
  } }));

  await page.goto('/products');
  const headers = configurableHeaders(page);
  await expect(headers).toHaveText(['Tồn thực tế', 'Thời gian tạo', 'Mã hàng']);
  const parent = page.getByRole('button', { name: 'Son màu', exact: true });
  await parent.press('Enter');
  const detail = page.getByRole('button', { name: 'Xem chi tiết SON-01' });
  await detail.press('Enter');
  await expect(page.getByRole('region', { name: 'Chi tiết SON-01' })).toBeVisible();

  const opener = page.getByRole('button', { name: 'Hiển thị cột' });
  await opener.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Hiển thị cột' });
  await expect(dialog.getByRole('checkbox')).toHaveCount(16);
  const date = dialog.getByRole('checkbox', { name: 'Thời gian tạo' });
  await expect(date).toBeEnabled();
  await dialog.getByRole('checkbox', { name: 'Mã hàng' }).press('Space');
  await date.press('Space');
  await expect(dialog.getByRole('checkbox', { name: 'Tồn thực tế' })).toBeDisabled();
  await date.press('Space');
  const save = dialog.getByRole('button', { name: 'Lưu cấu hình' });
  await save.press('Enter');
  await expect(dialog.getByRole('alert')).toHaveText('Không lưu được cấu hình cột.');
  await expect(dialog.getByRole('checkbox', { name: 'Mã hàng' })).not.toBeChecked();
  await save.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(headers).toHaveText(['Tồn thực tế', 'Thời gian tạo']);
  expect(writes).toEqual([['stock', 'createdAt'], ['stock', 'createdAt']]);
  await expect(page.getByRole('region', { name: 'Chi tiết SON-01' })).toBeVisible();

  const newColumns = ['Mã vạch', 'Giá bán', 'Định mức tồn ít nhất', 'Định mức tồn nhiều nhất'];
  await opener.press('Enter');
  for (const name of newColumns) await dialog.getByRole('checkbox', { name, exact: true }).check();
  await save.press('Enter');
  await expect(dialog).toHaveCount(0);
  const accountAHeaders = ['Tồn thực tế', 'Thời gian tạo', ...newColumns];
  await expect(headers).toHaveText(accountAHeaders);
  const sku = page.getByRole('row').filter({ has: page.getByRole('cell', { name: '001230', exact: true }) });
  await expect(sku.getByRole('cell', { name: '0 ₫', exact: true })).toBeVisible();
  await expect(sku.getByRole('cell', { name: '0', exact: true })).toBeVisible();
  await expect(sku.getByRole('cell', { name: '25', exact: true })).toBeVisible();
  expect(writes.at(-1)).toEqual(['stock', 'createdAt', 'barcode', 'salePrice', 'minStock', 'maxStock']);
  expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBe(390);

  await page.reload();
  await expect(headers).toHaveText(accountAHeaders);
  account = 'B';
  await page.evaluate(() => {
    for (const state of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
      window.dispatchEvent(new Event('visibilitychange'));
    }
    Reflect.deleteProperty(document, 'visibilityState');
  });
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByText('Tài khoản B')).toBeVisible();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(headers).toHaveText(['Trạng thái tồn', 'Tên hàng']);
  await opener.press('Enter');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();

  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page.getByRole('link', { name: 'Đăng nhập' })).toBeVisible();
  await expect(opener).toHaveCount(0);
});

test('uses default columns for an unavailable configuration and retries loading', async ({ page }) => {
  let rejectRead = true;
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id: 'read-retry', role: 'ORDERS', displayName: 'Tài khoản thử' },
  }));
  await page.route('**/api/v1/product-list-columns', route => {
    return rejectRead ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: { columns: ['createdAt'] } });
  });
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: {
    items: [group], page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1,
  } }));

  await page.goto('/products');
  await page.getByRole('button', { name: 'Hiển thị cột' }).click();
  const dialog = page.getByRole('dialog', { name: 'Hiển thị cột' });
  await expect(dialog.getByRole('alert')).toHaveText('Không tải được cấu hình cột.');
  rejectRead = false;
  await dialog.getByRole('button', { name: 'Thử lại' }).click();
  await expect(dialog.getByRole('checkbox', { name: 'Mã hàng' })).not.toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: 'Thời gian tạo' })).toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: 'Thời gian tạo' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Hủy' }).click();
  await expect(configurableHeaders(page)).toHaveText(['Thời gian tạo']);
});

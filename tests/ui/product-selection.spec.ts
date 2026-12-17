import { catalogSession } from './staff.js';
import { expect, test } from '@playwright/test';
import type { components } from '@mya/api-client';

type Product = components['schemas']['Product'];
const unit = { id: '1581464c-1358-4232-915d-b32bdfd47d2e', name: 'Thỏi' };

test('selects SKU IDs across pages, supports partial groups and clears selection when filters change', async ({ page }) => {
  const products: Product[] = Array.from({ length: 22 }, (_, index) => ({
    id: `sku-${index + 1}`, sku: `MYA-${String(index + 1).padStart(3, '0')}`,
    name: `Mặt hàng ${index + 1}`, onHand: 2, baseUnit: unit, starred: index === 0,
  }));
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id: 'account-a', ...catalogSession('READER'), displayName: 'Nhân viên' },
  }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku', 'name', 'stock'] } }));
  await page.route('**/api/v1/product-catalog?*', route => {
    const query = new URL(route.request().url()).searchParams;
    const term = query.get('q')?.toLowerCase() ?? '';
    const pageNumber = Number(query.get('page') ?? 1);
    const pageSize = Number(query.get('pageSize') ?? 20);
    const matching = products.filter(product => `${product.sku} ${product.name}`.toLowerCase().includes(term));
    const slice = matching.slice((pageNumber - 1) * pageSize, pageNumber * pageSize);
    const groups = [{ id: 'group', name: 'Nhóm son', isGroup: true, skus: slice.slice(0, Math.min(2, slice.length)) },
      ...slice.slice(2).map(product => ({ id: product.id, name: product.name, isGroup: false, skus: [product] }))];
    return route.fulfill({ json: { items: groups, page: pageNumber, pageSize, totalGroups: matching.length, totalSkus: matching.length } });
  });
  await page.goto('/products');

  const pager = page.getByRole('navigation', { name: 'Phân trang hàng hóa' });
  const group = page.getByRole('checkbox', { name: 'Chọn nhóm Nhóm son' });
  await group.focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('checkbox', { name: 'Bỏ chọn nhóm Nhóm son' })).toBeChecked();
  await expect(page.getByText('Đã chọn 2 SKU')).toBeAttached();
  await page.getByRole('button', { name: 'Nhóm son' }).click();
  const firstSku = page.getByRole('checkbox', { name: 'Bỏ chọn MYA-001' });
  await expect(firstSku).toBeChecked();
  await firstSku.uncheck();
  const partialGroup = page.getByRole('checkbox', { name: 'Chọn nhóm Nhóm son' });
  const partialHeader = page.getByRole('checkbox', { name: 'Chọn tất cả SKU trên trang' });
  await expect(partialGroup).toHaveJSProperty('indeterminate', true);
  await expect(partialHeader).toHaveJSProperty('indeterminate', true);
  await expect(page.getByText('Đã chọn 1 SKU')).toBeAttached();
  await partialGroup.check();
  await expect(page.getByText('Đã chọn 2 SKU')).toBeAttached();
  await pager.getByRole('button', { name: 'Trang sau' }).click();
  await expect(page.getByText('Đã chọn 2 SKU')).toBeAttached();
  await page.getByRole('checkbox', { name: 'Chọn tất cả SKU trên trang' }).check();
  await expect(page.getByText('Đã chọn 4 SKU')).toBeAttached();
  await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).fill('MYA-001');
  await expect(page.getByText('Đã chọn 0 SKU')).toBeAttached();
  await expect(page.getByRole('row', { name: /MYA-001/ })).toBeVisible();
});

test('keeps favorite state from the server and exposes failed saves before a successful retry', async ({ page }) => {
  const product: Product = {
    id: 'sku-favorite', sku: 'FAV-001', name: 'Sản phẩm yêu thích', onHand: 3, baseUnit: unit, starred: false,
  };
  let starred = false;
  let attempts = 0;
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id: 'account-a', ...catalogSession('READER'), displayName: 'Nhân viên' },
  }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku', 'name', 'stock'] } }));
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({
    json: { items: [{ id: product.id, name: product.name, isGroup: false, skus: [{ ...product, starred }] }], page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1 },
  }));
  await page.route('**/api/v1/products/*/favorite', async route => {
    attempts += 1;
    if (attempts === 1) {
      await route.fulfill({ status: 503, json: { detail: 'Không thể lưu lúc này.' } });
      return;
    }
    starred = (route.request().postDataJSON() as { starred: boolean }).starred;
    await route.fulfill({ json: { starred } });
  });
  await page.goto('/products');

  const star = page.getByRole('button', { name: 'Đánh dấu sao FAV-001' });
  await star.click();
  await expect(page.getByRole('alert')).toHaveText('Không thể lưu lúc này.');
  await expect(page.getByRole('button', { name: 'Đánh dấu sao FAV-001' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Đánh dấu sao FAV-001' }).click();
  await expect(page.getByRole('button', { name: 'Bỏ đánh dấu sao FAV-001' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Lọc theo dấu sao', exact: true }).click();
  await expect(page).toHaveURL(/starredOnly=true/);
  await expect(page.getByRole('button', { name: 'Chỉ hiện SKU đã đánh sao', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(attempts).toBe(2);
});

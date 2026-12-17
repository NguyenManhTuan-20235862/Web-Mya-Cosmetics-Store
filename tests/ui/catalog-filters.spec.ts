import { catalogSession } from './staff.js';
import { expect, test } from '@playwright/test';

test('selects matching categories, inherits children, combines filters and restores the URL', async ({ page }) => {
  const parent = '62db71a3-c387-49be-8e57-590eb7d715cb';
  const child = '3f4935d3-e8a8-4fae-941e-fbe270d90cee';
  const other = '97fa3492-bd5a-452a-bd3c-c91ba9b49f47';
  const requests: URLSearchParams[] = [];
  await page.route('**/api/v1/session', route => route.fulfill({ json: { id: 'test', ...catalogSession('EDITOR'), displayName: 'Kho' } }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku', 'category'] } }));
  await page.route('**/api/v1/product-catalog?*', route => {
    requests.push(new URL(route.request().url()).searchParams);
    return route.fulfill({ json: {
      page: 1, pageSize: 20, totalGroups: 0, totalSkus: 0, items: [],
      filterOptions: [
        { key: 'categoryId', id: parent, name: 'Trang điểm', count: 3 },
        { key: 'categoryId', id: child, parentId: parent, name: 'Son', count: 2 },
        { key: 'categoryId', id: other, name: 'Dưỡng da', count: 0 },
        { key: 'brandId', id: other, name: 'Mya' },
      ],
    } });
  });
  await page.goto('/products?page=2');
  const group = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Nhóm hàng' }) });
  await group.locator('summary').press('Enter');
  expect(requests.at(-1)?.get('includeFilters')).toBe('true');
  await group.getByLabel('Trang điểm (3)').check();
  await expect(group.getByLabel('Son (2)')).toBeChecked();
  await expect(group.getByLabel('Son (2)')).toBeDisabled();
  await group.getByRole('button', { name: 'Bỏ chọn' }).click();
  await group.getByRole('searchbox').fill('Son');
  await group.getByLabel('Chọn tất cả').check();
  await group.getByRole('searchbox').clear();
  await expect(group.getByLabel('Dưỡng da (0)')).not.toBeChecked();
  await expect(group.getByLabel('Trang điểm (3)')).not.toBeChecked();
  await group.getByRole('button', { name: 'Áp dụng' }).click();
  await expect.poll(() => requests.at(-1)?.getAll('categoryId')).toEqual([child]);
  expect(requests.at(-1)?.get('page')).toBe('1');
  const brand = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Thương hiệu' }) });
  await brand.locator('summary').click();
  await brand.getByLabel('Mya').check();
  await brand.getByRole('button', { name: 'Áp dụng' }).click();
  await expect.poll(() => requests.at(-1)?.getAll('brandId')).toEqual([other]);
  expect(requests.at(-1)?.getAll('categoryId')).toEqual([child]);
  await page.reload();
  await expect(group.locator('summary')).toHaveText('Nhóm hàng (1)');
  await page.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).click();
  await expect(group.locator('summary')).toHaveText('Nhóm hàng');
  expect(new URL(page.url()).search).toBe('');
});

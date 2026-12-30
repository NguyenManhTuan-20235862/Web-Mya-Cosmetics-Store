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
  const group = page.getByRole('dialog', { name: 'Nhóm hàng', exact: true });
  const groupBox = page.getByRole('button', { name: /^Nhóm hàng/ });
  await groupBox.press('Enter');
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
  const brand = page.getByRole('dialog', { name: 'Thương hiệu', exact: true });
  await page.getByRole('button', { name: /^Thương hiệu/ }).click();
  await brand.getByLabel('Mya').check();
  await brand.getByRole('button', { name: 'Áp dụng' }).click();
  await expect.poll(() => requests.at(-1)?.getAll('brandId')).toEqual([other]);
  expect(requests.at(-1)?.getAll('categoryId')).toEqual([child]);
  await page.reload();
  await expect(groupBox).toHaveAccessibleName('Nhóm hàng Son');
  await page.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).click();
  await expect(groupBox).toHaveAccessibleName('Nhóm hàng Chọn nhóm hàng');
  expect(new URL(page.url()).search).toBe('');
});

test('thu gọn nhóm cha giấu nhóm con nhưng giữ lựa chọn; tìm kiếm vẫn thấy nhóm con', async ({ page }) => {
  const id = (n: number) => '62db71a3-c387-49be-8e57-59000000000' + n;
  const requests: URLSearchParams[] = [];
  await page.route('**/api/v1/session', route => route.fulfill({ json: { id: 'test', ...catalogSession('EDITOR'), displayName: 'Kho' } }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku', 'category'] } }));
  await page.route('**/api/v1/product-catalog?*', route => {
    requests.push(new URL(route.request().url()).searchParams);
    return route.fulfill({ json: { page: 1, pageSize: 20, totalGroups: 0, totalSkus: 0, items: [], filterOptions: [
      { key: 'categoryId', id: id(1), name: 'Trang điểm', count: 3 },
      { key: 'categoryId', id: id(2), parentId: id(1), name: 'Môi', count: 2 },
      { key: 'categoryId', id: id(3), parentId: id(2), name: 'Son', count: 2 },
      { key: 'categoryId', id: id(4), name: 'Dưỡng da', count: 0 },
      { key: 'brandId', id: id(5), name: 'Mya' },
    ] } });
  });
  await page.goto('/products');
  const group = page.getByRole('dialog', { name: 'Nhóm hàng', exact: true });
  const groupBox = page.getByRole('button', { name: /^Nhóm hàng/ });
  await groupBox.click();
  await expect(group.getByRole('button', { name: /^Thu gọn/ })).toHaveCount(2);
  await group.getByLabel('Son (2)').check();
  const parent = group.getByRole('button', { name: 'Thu gọn Trang điểm' });
  await parent.focus();
  await page.keyboard.press('Enter');
  const closed = group.getByRole('button', { name: 'Mở rộng Trang điểm' });
  await expect(closed).toBeFocused();
  await expect(closed).toHaveAttribute('aria-expanded', 'false');
  await expect(group.getByLabel('Môi (2)')).toHaveCount(0);
  await expect(group.getByLabel('Son (2)')).toHaveCount(0);
  await expect(group.getByText('Đã chọn 1 nhóm con')).toBeVisible();
  await group.getByRole('searchbox').fill('son');
  await expect(group.getByLabel('Son (2)')).toBeChecked();
  await group.getByRole('searchbox').clear();
  await expect(group.getByLabel('Son (2)')).toHaveCount(0);
  await group.getByRole('button', { name: 'Áp dụng' }).click();
  await expect.poll(() => requests.at(-1)?.getAll('categoryId')).toEqual([id(3)]);
  await groupBox.click();
  await expect(group.getByLabel('Son (2)')).toBeChecked();
  const brand = page.getByRole('dialog', { name: 'Thương hiệu', exact: true });
  await page.getByRole('button', { name: /^Thương hiệu/ }).click();
  await expect(brand.getByRole('button', { name: /Thu gọn|Mở rộng/ })).toHaveCount(0);
});

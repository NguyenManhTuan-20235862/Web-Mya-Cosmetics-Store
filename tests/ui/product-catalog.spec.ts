import { expect, test } from '@playwright/test';

const parent = { id: 'd87836a9-c2bd-4b6d-9588-b18b5ae10f8e', name: 'Son màu', isGroup: true };
const sons = [
  { id: 'a4137a53-c4e5-4e6b-b687-dad508c76b9c', sku: 'SON-01', name: 'Đỏ', onHand: 3, baseUnit: null },
  { id: 'b4137a53-c4e5-4e6b-b687-dad508c76b9c', sku: 'SON-02', name: 'Cam', onHand: 0, baseUnit: null },
];

test('opens matching SKU variants and keeps group expansion separate from SKU details', async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({
    json: {enabledModules:['goods','stocktake'], id: 'local-catalog-user', role: 'ADMIN', displayName: 'Tài khoản thử' },
  }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({
    json: { columns: ['sku', 'name', 'stock', 'status'] },
  }));
  await page.route('**/api/v1/product-catalog?*', route => {
    const query = new URL(route.request().url()).searchParams;
    const q = query.get('q') ?? '';
    const skus = sons.filter(sku => sku.sku.includes(q));
    return route.fulfill({ json: {
      items: [{ ...parent, skus }], page: 1, pageSize: 20, totalGroups: 1, totalSkus: skus.length,
    } });
  });
  await page.goto('/products');
  const group = page.getByRole('button', { name: 'Son màu', exact: true });
  await expect(group).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('cell', { name: 'SON-01', exact: true })).toHaveCount(0);
  await group.press('Enter');
  const red = page.getByRole('button', { name: 'Đỏ', exact: true });
  const orange = page.getByRole('button', { name: 'Cam', exact: true });
  await expect(red).toBeVisible();
  await expect(orange).toBeVisible();
  await expect(page.getByRole('region', { name: 'Chi tiết SON-01' })).toHaveCount(0);
  await red.click();
  await expect(page.getByRole('region', { name: 'Chi tiết SON-01' })).toBeVisible();
  await orange.click();
  await expect(page.getByRole('region', { name: 'Chi tiết SON-01' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Chi tiết SON-02' })).toBeVisible();
  await group.click();
  await expect(group).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).fill('SON-01');
  await expect(group).toHaveAttribute('aria-expanded', 'true');
  await expect(red).toBeVisible();
  await expect(orange).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Hiển thị số dòng mỗi trang' })).toHaveValue('20');
  await expect(page.getByRole('navigation', { name: 'Phân trang hàng hóa' })).toContainText('1 – 1 trong 1 hàng hóa');
});

test('applies a custom stock range atomically and resets page and row selection', async ({ page }) => {
  const requests: URLSearchParams[] = [];
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'], id: 'range-user', role: 'ADMIN', displayName: 'Tài khoản thử' } }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku', 'name', 'stock', 'status'] } }));
  await page.route('**/api/v1/product-catalog?*', route => {
    const query = new URL(route.request().url()).searchParams; requests.push(query);
    return route.fulfill({ json: {
      items: [{ ...parent, skus: [{ ...sons[0], minStock: 2, maxStock: 8 }] }], page: Number(query.get('page') ?? 1), pageSize: 20, totalGroups: 1, totalSkus: 1,
    } });
  });
  await page.goto('/products?page=2');
  await page.getByRole('checkbox', { name: 'Chọn tất cả SKU trên trang' }).check();
  await expect(page.getByText('Đã chọn 1 SKU', { exact: true })).toBeVisible();
  const stock = page.getByRole('combobox', { name: 'Tồn kho' });
  await stock.selectOption('range');
  await page.getByLabel('Tồn từ').fill('5');
  await page.getByLabel('Tồn đến').fill('3');
  const apply = page.getByRole('button', { name: 'Áp dụng khoảng tồn' });
  await expect(apply).toBeDisabled();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText('Đã chọn 1 SKU', { exact: true })).toBeVisible();
  expect(requests.some(query => query.has('stock'))).toBe(false);
  await page.getByLabel('Tồn từ').fill('-3');
  await page.getByLabel('Tồn đến').fill('12');
  await apply.click();
  await expect.poll(() => requests.at(-1)?.get('stock')).toBe('range');
  expect(requests.at(-1)?.get('stockFrom')).toBe('-3');
  expect(requests.at(-1)?.get('stockTo')).toBe('12');
  await expect(page).toHaveURL(/stock=range/);
  await expect(page).not.toHaveURL(/page=2/);
  await expect(page.getByText('Đã chọn 1 SKU', { exact: true })).toHaveCount(0);
  await stock.selectOption('above-max');
  await expect.poll(() => requests.at(-1)?.get('stock')).toBe('above-max');
  expect(requests.at(-1)?.has('stockFrom')).toBe(false);
  expect(requests.at(-1)?.has('stockTo')).toBe(false);
});

import { expect, test } from '@playwright/test';

const parent = { id: 'd87836a9-c2bd-4b6d-9588-b18b5ae10f8e', name: 'Son màu', isGroup: true };
const sons = [
  { id: 'a4137a53-c4e5-4e6b-b687-dad508c76b9c', sku: 'SON-01', name: 'Đỏ', onHand: 3, baseUnit: null },
  { id: 'b4137a53-c4e5-4e6b-b687-dad508c76b9c', sku: 'SON-02', name: 'Cam', onHand: 0, baseUnit: null },
];

test('opens matching SKU variants and keeps group expansion separate from SKU details', async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id: 'local-catalog-user', role: 'ADMIN', displayName: 'Tài khoản thử' },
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

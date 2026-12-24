import { expect, test } from '@playwright/test';

const parent = { id: 'd87836a9-c2bd-4b6d-9588-b18b5ae10f8e', name: 'Son đỏ', isGroup: true };
const variants = [
  { id: 'a4137a53-c4e5-4e6b-b687-dad508c76b9c', sku: 'SON-01', name: 'Đỏ', onHand: 3, baseUnit: null, barcode: '8931234567890' },
  { id: 'b4137a53-c4e5-4e6b-b687-dad508c76b9c', sku: 'SON-02', name: 'Cam', onHand: 0, baseUnit: null, barcode: '8939876543210' },
];

test('searches variants by partial barcode and unaccented text', async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({
    json: {enabledModules:['goods','stocktake'], id: 'local-catalog-user', role: 'ADMIN', displayName: 'Tài khoản thử' },
  }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({
    json: { columns: ['sku', 'name', 'stock', 'status'] },
  }));
  const queries: string[] = [];
  await page.route('**/api/v1/product-catalog?*', route => {
    const q = new URL(route.request().url()).searchParams.get('q') ?? '';
    queries.push(q);
    const skus = q === '345678' ? [variants[0]] : q === 'son do' ? variants : [];
    return route.fulfill({ json: {
      items: skus.length ? [{ ...parent, skus }] : [], page: 1, pageSize: 20,
      totalGroups: skus.length ? 1 : 0, totalSkus: skus.length,
    } });
  });

  await page.goto('/products');
  const search = page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' });
  await search.fill('345678');
  await expect.poll(() => queries.at(-1)).toBe('345678');
  await expect(page.getByRole('button', { name: 'Đỏ', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cam', exact: true })).toHaveCount(0);

  await search.fill('son do');
  await expect.poll(() => queries.at(-1)).toBe('son do');
  await expect(page.getByRole('button', { name: 'Đỏ', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cam', exact: true })).toBeVisible();

  await search.fill('');
  await expect(search).toHaveValue('');
  await expect(page).not.toHaveURL(/q=/);
});

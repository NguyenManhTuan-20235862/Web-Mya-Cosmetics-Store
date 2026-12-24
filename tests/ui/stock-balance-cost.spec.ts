import { expect, test } from '@playwright/test';

const productId = 'b0b834c5-ff6c-4681-8a3b-fd037f65d371';
for (const role of ['ADMIN', 'STAFF'] as const) {
  test('only Admin reads exact stock average cost: ' + role, async ({ page }) => {
    let reads = 0;
    await page.route('**/api/v1/session', route => route.fulfill({
      json: {enabledModules:['goods','stocktake'], id: 'stock-user', role, displayName: role, permissions: ['product.view', 'product.ledger.view'] },
    }));
    await page.route('**/api/v1/product-list-columns', route => route.fulfill({
      json: { columns: ['sku', 'name', 'stock', 'status'] },
    }));
    await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: {
      items: [{ id: 'single', name: 'Son thử', isGroup: false, skus: [{ id: productId, sku: 'COST-A', name: 'Son thử', onHand: 12, baseUnit: null }] }],
      page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1,
    } }));
    await page.route('**/api/v1/products/*/images', route => route.fulfill({ json: [] }));
    await page.route('**/api/v1/products/*/delete-check', route => route.fulfill({ status: 404, json: {} }));
    await page.route('**/api/v1/products/*/stock-balance-cost', route => {
      reads++;
      return route.fulfill({ json: { averageCost: '123456789012.123456' } });
    });
    await page.goto('/products');
    await page.getByRole('button', { name: 'Son thử', exact: true }).click();
    const detail = page.getByRole('region', { name: 'Chi tiết COST-A' });
    expect(reads).toBe(0);
    await detail.getByRole('tab', { name: 'Tồn kho', exact: true }).click();
    await expect(detail.getByText('Tồn thực tế', { exact: true })).toBeVisible();
    if (role === 'ADMIN') {
      await expect(detail.getByText('123.456.789.012,123456 ₫', { exact: true })).toBeVisible();
      expect(reads).toBeGreaterThan(0);
    } else {
      await expect(detail.getByText('Giá vốn bình quân')).toHaveCount(0);
      expect(reads).toBe(0);
    }
  });
}

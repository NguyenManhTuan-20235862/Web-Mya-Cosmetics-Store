import { expect, test } from '@playwright/test';

const group = { id: 'd87836a9-c2bd-4b6d-9588-b18b5ae10f8e', name: 'Dưỡng da', isGroup: true };
const unit = { id: 'a4137a53-c4e5-4e6b-b687-dad508c76b9c', name: 'chai' };
const related = [
  { id: '11111111-1111-4111-8111-111111111111', sku: 'SKU-01', name: 'Serum đỏ', onHand: 3, baseUnit: unit, salePrice: 120000 },
  { id: '22222222-2222-4222-8222-222222222222', sku: 'SKU-02', name: 'Serum cam', onHand: 4, baseUnit: unit, salePrice: 125000 },
  { id: '33333333-3333-4333-8333-333333333333', sku: 'SKU-03', name: 'Kem đỏ', onHand: 5, baseUnit: { id: 'b4137a53-c4e5-4e6b-b687-dad508c76b9c', name: 'hộp' }, salePrice: 90000 },
  { id: '44444444-4444-4444-8444-444444444444', sku: 'SKU-04', name: 'Kem cam', onHand: 2, baseUnit: null, salePrice: 95000 },
  { id: '55555555-5555-4555-8555-555555555555', sku: 'SKU-05', name: 'Kem hồng', onHand: 1, baseUnit: null },
];

test('shows all related SKUs, unit totals, loading, and retry on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/v1/session', route => route.fulfill({
    json: {enabledModules:['goods','stocktake'], id: 'local-catalog-user', role: 'ADMIN', displayName: 'Tài khoản thử' },
  }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku', 'name', 'stock', 'status'] } }));
  await page.route('**/api/v1/product-catalog?*', route => {
    const q = new URL(route.request().url()).searchParams.get('q') ?? '';
    const skus = related.filter(sku => sku.sku.includes(q));
    return route.fulfill({ json: { items: [{ ...group, skus }], page: 1, pageSize: 20, totalGroups: 1, totalSkus: skus.length } });
  });
  let returnError = true;
  let releaseFirst!: () => void;
  const firstRequestGate = new Promise<void>(resolve => { releaseFirst = resolve; });
  await page.route('**/api/v1/products/*/related-skus', async route => {
    if (returnError) {
      await firstRequestGate;
      return route.fulfill({ status: 503, json: { detail: 'Tạm thời không khả dụng' } });
    }
    return route.fulfill({ json: related });
  });

  await page.goto('/products');
  await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).fill('SKU-01');
  await page.getByRole('button', { name: 'Serum đỏ', exact: true }).click();
  await page.getByRole('tab', { name: 'Hàng hóa cùng loại' }).click();
  await expect(page.getByRole('status')).toContainText('Đang tải');
  releaseFirst();
  await expect(page.getByRole('alert')).toContainText('Không tải được');
  returnError = false;
  await page.getByRole('button', { name: 'Thử lại' }).click();

  const region = page.getByRole('region', { name: 'Danh sách hàng hóa cùng loại' });
  for (const sku of related) await expect(region.getByRole('rowheader', { name: sku.sku })).toBeVisible();
  const detail = page.getByRole('tabpanel');
  await expect(detail).toContainText('7 chai · 5 hộp · 2 SKU chưa gán đơn vị');
  await expect(region.getByText('Chưa gán đơn vị').first()).toBeVisible();
  await expect(region.getByRole('columnheader', { name: 'Khách đặt' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Chi tiết SKU-01' })).toBeVisible();
  await region.focus();
  await expect(region).toBeFocused();
  expect(await page.locator('html').evaluate(root => root.scrollWidth)).toBe(390);
});

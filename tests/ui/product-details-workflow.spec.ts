import { expect, test } from '@playwright/test';

const a = { id: '11111111-1111-4111-8111-111111111111', sku: 'QA-A', name: 'Serum QA A', onHand: 2, baseUnit: null };
const b = { id: '22222222-2222-4222-8222-222222222222', sku: 'QA-B', name: 'Serum QA B', onHand: 0, baseUnit: null };

test('HH30 keeps the parent expanded, opens one SKU, and exposes keyboard tabs and note retry', async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'],
    id: 'qa-product-detail', role: 'STAFF', displayName: 'Nhân viên QA', permissions: ['product.view', 'product.ledger.view'],
  } }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku', 'name', 'stock'] } }));
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: {
    items: [{ id: '33333333-3333-4333-8333-333333333333', name: 'Nhóm Serum QA', isGroup: true, skus: [a, b] }],
    page: 1, pageSize: 20, totalGroups: 1, totalSkus: 2,
  } }));
  await page.route('**/api/v1/products/*/images', route => route.fulfill({ json: [] }));
  let fail = true;
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/products/' + b.id + '/notes', async route => {
    if (fail) {
      await gate;
      return route.fulfill({ status: 503, json: { detail: 'Không đọc được ghi chú QA.' } });
    }
    return route.fulfill({ json: { description: 'Mô tả riêng của B', orderNote: '', invoiceNote: '' } });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/products');
  const group = page.getByRole('button', { name: 'Nhóm Serum QA', exact: true });
  await group.click();
  await expect(group).toHaveAttribute('aria-expanded', 'true');
  const buttonA = page.getByRole('button', { name: a.name, exact: true });
  const buttonB = page.getByRole('button', { name: b.name, exact: true });
  await buttonA.press('Enter');
  await expect(buttonA).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('region', { name: 'Chi tiết ' + a.sku })).toBeVisible();
  await buttonB.press('Enter');
  await expect(group).toHaveAttribute('aria-expanded', 'true');
  await expect(buttonA).toHaveAttribute('aria-expanded', 'false');
  await expect(buttonB).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('region', { name: 'Chi tiết ' + a.sku })).toHaveCount(0);
  const details = page.getByRole('region', { name: 'Chi tiết ' + b.sku });
  await expect(details.getByRole('button', { name: /Xóa SKU|Ngừng kinh doanh|Mở bán lại|Sao chép/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /In tem|Nhập Excel/ })).toHaveCount(0);

  const info = details.getByRole('tab', { name: 'Thông tin', exact: true });
  await info.press('ArrowRight');
  const notes = details.getByRole('tab', { name: 'Mô tả, ghi chú' });
  const panel = details.getByRole('tabpanel', { name: 'Mô tả, ghi chú' });
  await expect(notes).toBeFocused();
  await expect(notes).toHaveAttribute('aria-selected', 'true');
  await expect(panel.getByRole('status')).toContainText('Đang tải ghi chú');
  release();
  await expect(panel.getByRole('alert')).toContainText('Không đọc được ghi chú QA.');
  fail = false;
  await panel.getByRole('button', { name: 'Thử lại' }).press('Enter');
  await expect(panel.getByText('Mô tả riêng của B', { exact: true })).toBeVisible();
  await expect(panel.getByText('Chưa có ghi chú', { exact: true })).toHaveCount(2);
  await notes.press('Home');
  await expect(info).toBeFocused();
  expect(await page.locator('html').evaluate(root => root.scrollWidth)).toBe(390);
});

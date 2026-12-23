import { expect, test, type Page } from '@playwright/test';

async function staff(page: Page, permissions: string[]) {
  await page.route('**/api/v1/session', route => route.fulfill({
    json: {enabledModules:['goods','stocktake'], id: 'staff-test', role: 'STAFF', displayName: 'Nhân viên', permissions },
  }));
}

test('a staff reader can view stopped SKUs without administrative filters, prices or editing', async ({ page }) => {
  await staff(page, ['product.view', 'product.inactive.view']);
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku','name','salePrice'] } }));
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: {
    page: 1, pageSize: 20, totalGroups: 0, totalSkus: 0, items: [], filterOptions: [],
  } }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/products?businessStatus=inactive&unitStatus=unassigned&supplierId=bad');
  await expect(page.getByRole('combobox', { name: 'Trạng thái hàng hóa' })).toHaveValue('inactive');
  await expect(page).toHaveURL(/products\?businessStatus=inactive$/);
  await expect(page.getByText('Nhà cung cấp', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tạo hàng hóa' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Hiển thị cột' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').getByText('Giá bán')).toHaveCount(0);
});

test('a forbidden request refreshes the session and closes the catalog after revocation', async ({ page }) => {
  const permissions = ['product.view'];
  await staff(page, permissions);
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku','name'] } }));
  await page.route('**/api/v1/product-catalog?*', route => {
    permissions.length = 0;
    return route.fulfill({ status: 403, json: { code: 'FORBIDDEN' } });
  });
  await page.goto('/products');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Hàng hóa' })).toHaveCount(0);
});

test('receipt actions use per-document completion and print permissions', async ({ page }) => {
  await staff(page, ['purchase.view','purchase.view.others','purchase.complete']);
  await page.route('**/api/v1/purchase-receipts', route => route.fulfill({ json: [
    { id: 'a', code: 'PN-A', status: 'DRAFT', canComplete: true },
    { id: 'b', code: 'PN-B', status: 'DRAFT', canComplete: false },
    { id: 'c', code: 'PN-C', status: 'COMPLETED', documentStatus: 'READY', documentId: 'd', canComplete: false },
  ] }));
  await page.goto('/warehouse/receipts/legacy');
  await expect(page.getByRole('row', { name: /PN-A/ }).getByRole('button', { name: 'Hoàn thành' })).toBeVisible();
  await expect(page.getByRole('row', { name: /PN-B/ }).getByRole('button')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Mở PDF' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Lưu tạm' })).toHaveCount(0);
});

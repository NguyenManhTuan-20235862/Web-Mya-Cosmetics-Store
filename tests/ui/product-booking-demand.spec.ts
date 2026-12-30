import { expect, test } from '@playwright/test';

const a = { id: '11111111-1111-4111-8111-111111111111', sku: 'DEMAND-A', name: 'Demand A',
  onHand: 9, baseUnit: { id: 'unit-bottle', name: 'chai' } };
const b = { id: '22222222-2222-4222-8222-222222222222', sku: 'DEMAND-B', name: 'Demand B',
  onHand: 4, baseUnit: { id: 'unit-box', name: 'hộp' } };

for (const available of [true, false]) {
  test('catalog exposes booking demand only when available: ' + available, async ({ page }) => {
    const skus = available ? [{ ...a, bookedQuantity: '3' }, { ...b, bookedQuantity: '0' }] : [a, b];
    let columns = available ? ['sku', 'name', 'stock'] : ['sku', 'name', 'stock', 'reserved'];
    await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'],
      id: 'qa-demand', role: 'STAFF', displayName: 'Nhân viên',
      permissions: available ? ['product.view', 'booking.view', 'booking.view.others'] : ['product.view'],
    } }));
    await page.route('**/api/v1/product-list-columns', route => {
      if (route.request().method() === 'PUT') columns = route.request().postDataJSON().columns;
      return route.fulfill({ json: { columns } });
    });
    await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: {
      items: [{ id: '33333333-3333-4333-8333-333333333333', name: 'Nhóm Demand', isGroup: true, skus }],
      page: 1, pageSize: 20, totalGroups: 1, totalSkus: 2,
      ...(available ? { bookingDemandAvailable: true } : {}),
      stockSummary: { unassignedSkuCount: 0, byUnit: skus.map((row, i) => ({
        ...row.baseUnit, onHand: String(row.onHand), ...(available ? { bookedQuantity: i === 0 ? '3' : '0' } : {}),
      })) },
    } }));
    await page.route('**/api/v1/products/*/images', route => route.fulfill({ json: [] }));
    await page.route('**/api/v1/products/*/units', route => route.fulfill({ json: [] }));
    await page.route('**/api/v1/products/*/related-skus', route => route.fulfill({ json: skus }));

    await page.setViewportSize({ width: 420, height: 880 });
    await page.goto('/products');
    await page.getByRole('button', { name: 'Hiển thị cột' }).click();
    const picker = page.getByRole('dialog', { name: 'Hiển thị cột' });
    const booking = picker.getByRole('checkbox', { name: 'Khách đặt' });
    if (available) {
      await booking.check();
      await picker.getByRole('button', { name: 'Lưu cấu hình' }).click();
      expect(columns).toContain('reserved');
      await expect(page.locator('.product-table td[data-label="Khách đặt"]').first()).toBeVisible();
      await expect(page.getByRole('cell', { name: 'Tổng khách đặt theo đơn vị' })).toHaveText('3 chai · 0 hộp');
    } else {
      await expect(booking).toBeDisabled();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('columnheader', { name: 'Khách đặt', includeHidden: true })).toHaveCount(0);
    }

    await page.getByRole('button', { name: 'Nhóm Demand', exact: true }).click();
    const rowA = page.getByRole('row').filter({ has: page.getByRole('button', { name: a.name, exact: true }) });
    if (available) {
      await expect(rowA.getByRole('cell', { name: 'Khách đặt 3', exact: true })).toBeVisible();
      const rowB = page.getByRole('row').filter({ has: page.getByRole('button', { name: b.name, exact: true }) });
      await expect(rowB.getByRole('cell', { name: 'Khách đặt 0', exact: true })).toBeVisible();
    }
    await rowA.getByRole('button', { name: a.name, exact: true }).click();
    const detail = page.getByRole('region', { name: 'Chi tiết ' + a.sku, exact: true });
    await detail.getByRole('tab', { name: 'Tồn kho' }).click();
    if (available) {
      const stock = detail.getByRole('region', { name: 'Tồn kho của hàng hóa' });
      await expect(stock.getByRole('columnheader', { name: 'Khách đặt' })).toBeVisible();
      await expect(stock.getByRole('cell', { name: '3', exact: true })).toBeVisible();
    } else await expect(detail.getByText('Khách đặt', { exact: true })).toHaveCount(0);
    await detail.getByRole('tab', { name: 'Hàng hóa cùng loại' }).click();
    const related = detail.getByRole('region', { name: 'Danh sách hàng hóa cùng loại' });
    await expect(related).toBeVisible();
    if (available) {
      await expect(related.getByRole('columnheader', { name: 'Khách đặt' })).toBeVisible();
      await expect(related.getByRole('row', { name: /DEMAND-A/ }).getByRole('cell', { name: '3', exact: true })).toBeVisible();
    } else await expect(related.getByRole('columnheader', { name: 'Khách đặt' })).toHaveCount(0);
    expect(await page.locator('html').evaluate(root => root.scrollWidth)).toBe(420);
  });
}

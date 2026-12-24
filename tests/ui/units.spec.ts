import { expect, test } from '@playwright/test';

import { mockCatalogSettings } from './catalog-settings-fixture.js';
import { mockFlatProductCatalog } from './product-catalog-fixture.js';

const unitId = 'b0b834c5-ff6c-4681-8a3b-fd037f65d371';
const legacyId = 'c6f94fa3-a600-477f-853e-baf1f9f286ab';

test('an admin manages units and assigns an existing SKU without changing the stock', async ({ page }) => {
  let unit: { id: string; name: string; skuCount: number } | undefined;
  let assigned = false;
  await page.route('**/api/v1/session', route => route.fulfill({
    json: {enabledModules:['goods','stocktake'], id: unitId, role: 'ADMIN', displayName: 'Quản trị thử' },
  }));
  await page.route('**/api/v1/units', async route => {
    if (route.request().method() === 'POST') {
      unit = { id: unitId, name: route.request().postDataJSON().name, skuCount: 0 };
      await route.fulfill({ status: 201, json: unit });
    } else {
      await route.fulfill({ json: unit ? [unit] : [] });
    }
  });
  await page.route('**/api/v1/units/' + unitId, async route => {
    const { name } = route.request().postDataJSON();
    if (name === 'Trùng') {
      await route.fulfill({ status: 409, json: { code: 'UNIT_DUPLICATE', detail: 'Tên đơn vị tính đã tồn tại' } });
      return;
    }
    unit = { id: unitId, name, skuCount: Number(assigned) };
    await route.fulfill({ json: unit });
  });
  function product() {
    return { id: legacyId, sku: 'LEGACY-SON', name: 'Son mẫu', onHand: 12,
      baseUnit: assigned ? { id: unitId, name: unit!.name } : null };
  }
  await mockFlatProductCatalog(page, () => [product()]);
  await page.route('**/api/v1/products/' + legacyId + '/base-unit', async route => {
    expect(route.request().method()).toBe('PUT');
    expect(route.request().postDataJSON()).toEqual({ baseUnitId: unitId });
    assigned = true;
    unit!.skuCount = 1;
    await route.fulfill({ json: product() });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/settings/goods/units');
  await expect(page.getByText('Chưa có đơn vị tính.')).toBeVisible();
  const create = page.getByRole('button', { name: 'Tạo đơn vị tính' });
  await create.focus();
  await page.keyboard.press('Enter');
  const form = page.getByRole('dialog', { name: 'Tạo đơn vị tính' });
  const name = form.getByLabel('Tên đơn vị tính');
  await expect(name).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(create).toBeFocused();
  await create.click();
  await name.fill('Thỏi');
  await form.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByRole('row', { name: /Thỏi/ })).toBeVisible();
  await create.click();
  await name.fill('  THỎI  ');
  await expect(form.getByRole('alert')).toHaveText('Tên đơn vị tính đã tồn tại');
  await expect(form.getByRole('button', { name: 'Lưu' })).toBeDisabled();
  await form.getByRole('button', { name: 'Bỏ qua' }).click();
  await form.getByRole('button', { name: 'Bỏ thay đổi' }).click();
  expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBe(390);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('combobox', { name: 'Đơn vị tính', exact: true }).selectOption('unassigned');
  const row = page.getByRole('row').filter({ hasText: 'LEGACY-SON' }).first();
  await expect(row.getByText('Chưa gán đơn vị')).toBeVisible();
  await row.getByRole('button', { name: 'Son mẫu' }).click();
  await page.getByRole('button', { name: 'Gán đơn vị' }).click();
  const assignment = page.getByRole('dialog', { name: 'Gán đơn vị cơ bản' });
  await expect(assignment.getByText(/LEGACY-SON.*12/)).toBeVisible();
  await assignment.getByLabel('Đơn vị cơ bản').selectOption(unitId);
  await assignment.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByText('Không có hàng hóa phù hợp.')).toBeVisible();
  await page.getByRole('combobox', { name: 'Đơn vị tính', exact: true }).selectOption('');
  await expect(row.getByText('12 Thỏi')).toBeVisible();

  await mockCatalogSettings(page);
  await page.route('**/api/v1/product-attributes', route => route.fulfill({ json: [] }));
  await page.getByRole('link', { name: 'Thiết lập', exact: true }).click();
  await page.getByRole('navigation', { name: 'Thiết lập hàng hóa', exact: true })
    .getByRole('link', { name: 'Đơn vị tính', exact: true }).click();
  await page.getByRole('button', { name: 'Đổi tên Thỏi' }).click();
  const rename = page.getByRole('dialog', { name: 'Đổi tên đơn vị tính' });
  await rename.getByLabel('Tên đơn vị tính').fill('Trùng');
  await rename.getByRole('button', { name: 'Lưu' }).click();
  await expect(rename.getByRole('alert')).toHaveText('Tên đơn vị tính đã tồn tại');
  await expect(rename.getByLabel('Tên đơn vị tính')).toHaveValue('Trùng');
  await rename.getByLabel('Tên đơn vị tính').fill('Cây');
  await rename.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByRole('row', { name: /Cây/ }).getByRole('cell', { name: '1', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Xóa Cây' })).toBeDisabled();
});

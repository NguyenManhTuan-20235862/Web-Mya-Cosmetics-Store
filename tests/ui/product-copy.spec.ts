import { catalogCategory, mockCatalogSettings } from './catalog-settings-fixture';
import { expect, test, type Page } from '@playwright/test';

const unit = { id: '11111111-1111-4111-8111-111111111111', name: 'chai' };
const sourceId = '22222222-2222-4222-8222-222222222222';
const groupId = '33333333-3333-4333-8333-333333333333';
const redId = '44444444-4444-4444-8444-444444444444';
const orangeId = '55555555-5555-4555-8555-555555555555';
const attributeId = '66666666-6666-4666-8666-666666666666';

async function prepare(page: Page, item: unknown, showSource = () => true) {
  await mockCatalogSettings(page);
  await page.route('**/api/v1/session', route => route.fulfill({
    json: {enabledModules:['goods','stocktake'], id: 'copy-user', role: 'ADMIN', displayName: 'Nhân viên thử nghiệm' },
  }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku', 'name', 'stock', 'status'] } }));
  await page.route('**/api/v1/units', route => route.fulfill({ json: [unit] }));
  await page.route('**/api/v1/product-catalog?*', route => {
    const items = showSource() ? [item] : [];
    return route.fulfill({ json: { items, page: 1, pageSize: 20, totalGroups: items.length, totalSkus: items.length } });
  });
  await page.goto('/products');
}

test('copies one SKU by source id and retains edits after a save error', async ({ page }) => {
  const source = { id: sourceId, sku: 'SRC-01', name: 'Son dưỡng', onHand: 4, baseUnit: unit, salePrice: 0 };
  await prepare(page, { id: sourceId, name: source.name, isGroup: false, skus: [source] });
  let reads = 0;
  const gate = Promise.withResolvers<void>();
  await page.route(`**/api/v1/product-copies/single/${sourceId}`, async route => {
    if (route.request().method() === 'GET') {
      reads++;
      await gate.promise;
      return route.fulfill({ json: { name: 'Son dưỡng', rows: [{ id: sourceId, sku: 'SRC-01', name: 'Son dưỡng', baseUnitId: null, salePriceVnd: 0, values: [] }] } });
    }
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toEqual({ name: 'Son dưỡng bản sao', categoryId: catalogCategory.id, rows: [{ sourceId, sku: 'NEW-01', baseUnitId: unit.id, salePriceVnd: 0, values: [] }] });
    return route.fulfill({ status: 409, json: { detail: 'Mã SKU đã được sử dụng.' } });
  });
  await page.getByRole('button', { name: source.name, exact: true }).click();
  expect(reads).toBe(0);
  const trigger = page.getByRole('button', { name: 'Sao chép', exact: true });
  await trigger.click();

  const dialog = page.getByRole('dialog', { name: 'Sao chép hàng hóa' });
  await expect(dialog.getByRole('status')).toContainText('Đang tải');
  gate.resolve();
  await expect(dialog.getByLabel('Tên hàng')).toHaveValue('Son dưỡng');
  await expect(dialog.getByLabel('Mã SKU mới')).toHaveValue('');
  await expect(dialog.getByLabel('Mã vạch mới')).toHaveValue('');
  await expect(dialog.getByLabel('Giá bán (₫)')).toHaveValue('0');
  await expect(dialog.getByText('Tồn đầu 0')).toBeVisible();
  await dialog.getByLabel('Tên hàng').fill('Son dưỡng bản sao');
  await dialog.getByLabel('Mã SKU mới').fill('NEW-01');
  await dialog.getByLabel('Đơn vị cơ bản').selectOption(unit.id);
  await expect(dialog.getByRole('button', { name: 'Lưu & Tạo thêm', exact: true })).toBeDisabled();
  await dialog.getByRole('combobox', { name: 'Nhóm hàng', exact: true }).selectOption(catalogCategory.id);
  await dialog.getByRole('button', { name: 'Lưu & Tạo thêm', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Mã SKU đã được sử dụng.');
  await expect(dialog.getByLabel('Tên hàng')).toHaveValue('Son dưỡng bản sao');
  await expect(dialog.getByLabel('Mã SKU mới')).toHaveValue('NEW-01');
  expect(reads).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  const confirmDiscard = page.getByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' });
  await expect(confirmDiscard).toBeVisible();
  await confirmDiscard.getByRole('button', { name: 'Tiếp tục chỉnh sửa' }).click();
  await expect(dialog).toHaveCSS('pointer-events', 'auto');
  await page.keyboard.press('Escape');
  await page.getByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' }).getByRole('button', { name: 'Bỏ nháp' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('continues after copying into a blank standalone create and uses the create endpoint next', async ({ page }) => {
  const source = { id: sourceId, sku: 'SRC-01', name: 'Son dưỡng', onHand: 4, baseUnit: unit, salePrice: 10 };
  let copyPosts = 0;
  let createPosts = 0;
  await prepare(page, { id: sourceId, name: source.name, isGroup: false, skus: [source] }, () => copyPosts === 0);
  await page.route(`**/api/v1/product-copies/single/${sourceId}`, async route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { name: 'Son dưỡng', categoryId: catalogCategory.id, rows: [
      { id: sourceId, sku: 'SRC-01', name: 'Son dưỡng', baseUnitId: unit.id, salePriceVnd: 10, values: [] },
    ] } });
    copyPosts++;
    expect(route.request().postDataJSON()).toEqual({ name: 'Son dưỡng bản sao', categoryId: catalogCategory.id, rows: [
      { sourceId, sku: '', baseUnitId: unit.id, salePriceVnd: 10, values: [] },
    ] });
    return route.fulfill({ status: 201, json: { id: '77777777-7777-4777-8777-777777777777' } });
  });
  await page.route('**/api/v1/products', async route => {
    if (route.request().method() !== 'POST') return route.continue();
    createPosts++;
    expect(route.request().postDataJSON()).toEqual({ sku: 'NEXT-01', name: 'Hàng tiếp theo', baseUnitId: unit.id, categoryId: catalogCategory.id });
    return route.fulfill({ status: 201, json: { id: '88888888-8888-4888-8888-888888888888', sku: 'NEXT-01', name: 'Hàng tiếp theo', onHand: 0, baseUnit: unit } });
  });

  await page.getByRole('button', { name: source.name, exact: true }).click();
  await page.getByRole('button', { name: 'Sao chép', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sao chép hàng hóa' });
  await dialog.getByLabel('Tên hàng').fill('Son dưỡng bản sao');
  await expect(dialog.getByLabel('Mã SKU mới')).toHaveValue('');
  await dialog.getByRole('button', { name: 'Lưu & Tạo thêm' }).click();

  const createDialog = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  await expect(createDialog.getByRole('status')).toContainText('Đã lưu hàng hóa');
  await expect(page.getByText(source.name, { exact: true })).toHaveCount(0);
  await expect(createDialog.getByLabel('Mã SKU')).toBeFocused();
  await expect(createDialog.getByLabel('Mã SKU')).toHaveValue('');
  await expect(createDialog.getByLabel('Tên hàng')).toHaveValue('');
  await expect(createDialog.getByLabel('Đơn vị cơ bản')).toHaveValue('');
  await createDialog.getByLabel('Mã SKU').fill('NEXT-01');
  await createDialog.getByLabel('Tên hàng').fill('Hàng tiếp theo');
  await createDialog.getByLabel('Đơn vị cơ bản').selectOption(unit.id);
  await createDialog.getByRole('combobox', { name: 'Nhóm hàng', exact: true }).selectOption(catalogCategory.id);
  await createDialog.getByRole('button', { name: 'Lưu hàng hóa' }).click();
  await expect(createDialog).toHaveCount(0);
  expect(copyPosts).toBe(1);
  expect(createPosts).toBe(1);
});

test('copies only retained group rows and does not post when canceled', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  const skus = [
    { id: redId, sku: 'SRC-01', name: 'Đỏ', onHand: 3, baseUnit: unit, salePrice: 10 },
    { id: orangeId, sku: 'SRC-02', name: 'Cam', onHand: 1, baseUnit: unit, salePrice: 20 },
  ];
  await prepare(page, { id: groupId, name: 'Son màu', isGroup: true, skus });
  let posts = 0;
  await page.route(`**/api/v1/product-copies/group/${groupId}`, async route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { name: 'Son màu', categoryId: catalogCategory.id, rows: [
      { id: redId, sku: 'SRC-01', name: 'Đỏ', baseUnitId: unit.id, salePriceVnd: 0, values: [{ attributeId, name: 'Màu', value: 'Đỏ' }] },
      { id: orangeId, sku: 'SRC-02', name: 'Cam', baseUnitId: null, salePriceVnd: 20, values: [{ attributeId, name: 'Màu', value: 'Cam' }] },
    ] } });
    posts++;
    expect(route.request().postDataJSON()).toEqual({ name: 'Son màu copy', categoryId: catalogCategory.id, rows: [{ sourceId: redId, sku: 'RED-NEW', name: 'Đỏ', baseUnitId: unit.id, salePriceVnd: 0, values: [{ attributeId, value: 'Đỏ mới' }] }] });
    return route.fulfill({ json: { id: '77777777-7777-4777-8777-777777777777' } });
  });
  await page.getByRole('button', { name: 'Son màu', exact: true }).click();
  await page.getByRole('button', { name: 'Sao chép', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sao chép hàng hóa' });
  expect((await dialog.boundingBox())?.width).toBeLessThanOrEqual(390);
  await expect(dialog.getByLabel('Mã SKU mới SRC-01')).toBeVisible();
  await expect(dialog.getByLabel('Mã SKU mới SRC-02')).toBeVisible();
  await expect(dialog.getByLabel('Tên SKU SRC-01', { exact: true })).toHaveValue('Đỏ');
  await dialog.getByLabel('Tên hàng').fill('Son màu copy');
  await dialog.getByLabel('Lưu biến thể SRC-02').uncheck();
  await dialog.getByLabel('Mã SKU mới SRC-01').fill('RED-NEW');
  await dialog.getByLabel('Đơn vị cơ bản').first().selectOption(unit.id);
  await dialog.getByLabel('Giá bán (₫) SRC-01').fill('0');
  await dialog.getByRole('group', { name: 'Biến thể SRC-01' }).getByLabel('Màu').fill('Đỏ mới');
  await dialog.getByRole('button', { name: 'Lưu hàng hóa' }).click();
  await expect(dialog).toHaveCount(0);
  expect(posts).toBe(1);

  await page.getByRole('button', { name: 'Sao chép', exact: true }).click();
  const reopened = page.getByRole('dialog', { name: 'Sao chép hàng hóa' });
  await expect(reopened.getByLabel('Lưu biến thể SRC-02')).toBeChecked();
  await reopened.getByRole('button', { name: 'Bỏ qua' }).click();
  expect(posts).toBe(1);
});

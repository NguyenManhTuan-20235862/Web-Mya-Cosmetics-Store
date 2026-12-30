import { catalogCategory, mockCatalogSettings } from './catalog-settings-fixture';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { mockFlatProductCatalog } from './product-catalog-fixture';

const color = { id: '7c3182c2-5858-4bda-a2cc-b84b57aa9810', name: 'Màu sắc' };
const size = { id: '6c3182c2-5858-4bda-a2cc-b84b57aa9811', name: 'Dung tích' };
const bottle = { id: 'd8850f21-4262-4e2c-9add-de9a32baee2b', name: 'Chai', skuCount: 0 };
const box = { id: 'c8850f21-4262-4e2c-9add-de9a32baee2b', name: 'Hộp', skuCount: 0 };

async function addValues(dialog: Locator, name: string, values: string[]) {
  const input = dialog.getByRole('textbox', { name: 'Giá trị ' + name, exact: true });
  for (const value of values) {
    await input.fill(value);
    await input.press('Enter');
    await expect(input).toHaveValue('');
  }
}

async function openVariantForm(page: Page) {
  await mockCatalogSettings(page);
  await page.route('**/api/v1/session', route => route.fulfill({
    json: {enabledModules:['goods','stocktake'], id: 'product-variant-tester', role: 'ADMIN', displayName: 'Tài khoản thử' },
  }));
  await page.route('**/api/v1/units', route => route.fulfill({ json: [bottle, box] }));
  await page.route('**/api/v1/product-attributes', route => route.fulfill({ json: [color, size] }));
  await page.goto('/products');
  await page.getByRole('main').getByRole('button', { name: 'Tạo mới', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  await dialog.getByRole('radio', { name: 'Hàng nhiều biến thể' }).check();
  await dialog.getByLabel('Tên hàng', { exact: true }).fill('Son tint');
  await dialog.getByRole('combobox', { name: 'Nhóm hàng', exact: true }).selectOption(catalogCategory.id);
  await dialog.getByRole('combobox', { name: 'Đơn vị cơ bản', exact: true }).selectOption(bottle.id);
  await dialog.getByRole('combobox', { name: 'Thuộc tính 1', exact: true }).selectOption(color.id);
  await addValues(dialog, 'Màu sắc', ['Hồng', 'Xanh']);
  await dialog.getByRole('button', { name: 'Thêm thuộc tính' }).click();
  await dialog.getByRole('combobox', { name: 'Thuộc tính 2', exact: true }).selectOption(size.id);
  await addValues(dialog, 'Dung tích', ['30 ml', '50 ml', '100 ml']);
  await dialog.getByRole('button', { name: 'Sinh bảng biến thể' }).click();
  return dialog;
}

test('retains row edits, exclusions and attribute values after regeneration and API errors', async ({ page }) => {
  await mockFlatProductCatalog(page, () => []);
  const requests: unknown[] = [];
  await page.route('**/api/v1/product-groups', async route => {
    requests.push(route.request().postDataJSON());
    if (requests.length === 1) {
      await route.fulfill({ status: 409, json: { detail: 'Mã SKU đã được sử dụng.' } });
    } else if (requests.length === 2) {
      await route.fulfill({ status: 422, json: { detail: 'Đơn vị cơ bản không tồn tại.' } });
    } else {
      await route.fulfill({ status: 201, json: { id: 'a1c8850f-4262-4e2c-9add-de9a32baee2b' } });
    }
  });

  const dialog = await openVariantForm(page);
  const save = dialog.getByRole('button', { name: 'Lưu hàng hóa' });
  const skuInputs = dialog.getByRole('textbox', { name: /^Mã SKU / });
  await expect(skuInputs).toHaveCount(6);
  await dialog.getByLabel('Lưu biến thể Xanh / 50 ml', { exact: true }).uncheck();
  for (const [index, label] of ['Hồng / 30 ml', 'Hồng / 50 ml', 'Hồng / 100 ml', 'Xanh / 30 ml', 'Xanh / 100 ml'].entries()) {
    if (index < 3) await dialog.getByLabel('Mã SKU ' + label, { exact: true }).fill('son-0' + (index + 1));
  }

  const firstSku = dialog.getByLabel('Mã SKU Hồng / 30 ml', { exact: true });
  const firstBarcode = dialog.getByLabel('Mã vạch Hồng / 30 ml', { exact: true });
  const firstPrice = dialog.getByLabel('Giá bán Hồng / 30 ml', { exact: true });
  const firstUnit = dialog.getByLabel('Đơn vị Hồng / 30 ml', { exact: true });
  await firstBarcode.fill('Box01');
  await firstPrice.fill('45000');
  await firstUnit.selectOption(box.id);
  const sizes = dialog.getByRole('list', { name: 'Đã thêm cho Dung tích' }).getByRole('listitem');
  for (const value of ['30 ml', '50 ml']) await dialog.getByRole('button', { name: 'Xóa giá trị ' + value, exact: true }).click();
  await addValues(dialog, 'Dung tích', [' 30  ml ', '50 ml']);
  await expect(sizes).toHaveText(['100 ml', '30 ml', '50 ml']);
  await expect(save).toBeDisabled();
  await dialog.getByRole('button', { name: 'Sinh bảng biến thể' }).click();

  for (const message of ['Mã SKU đã được sử dụng.', 'Đơn vị cơ bản không tồn tại.']) {
    await save.click();
    await expect(dialog.getByRole('alert')).toHaveText(message);
    await expect(firstSku).toHaveValue('son-01');
    await expect(firstBarcode).toHaveValue('Box01');
    await expect(firstPrice).toHaveValue('45.000');
    await expect(firstUnit).toHaveValue(box.id);
    await expect(dialog.getByLabel('Tên hàng', { exact: true })).toHaveValue('Son tint');
    await expect(sizes).toHaveText(['100 ml', '30 ml', '50 ml']);
    await expect(dialog.getByLabel('Lưu biến thể Xanh / 50 ml', { exact: true })).not.toBeChecked();
  }

  const refetch = page.waitForResponse(response => response.url().includes('/api/v1/product-catalog?'));
  await save.click();
  await expect(dialog).toHaveCount(0);
  await refetch;
  expect(requests).toHaveLength(3);
  expect(requests[2]).toEqual({
    name: 'Son tint', categoryId: catalogCategory.id,
    attributes: [
      { attributeId: color.id, values: ['Hồng', 'Xanh'] },
      { attributeId: size.id, values: ['100 ml', '30 ml', '50 ml'] },
    ],
    variants: [
      { values: ['Hồng', '100 ml'], sku: 'SON-03', baseUnitId: bottle.id, salePriceVnd: 0 },
      { values: ['Hồng', '30 ml'], sku: 'SON-01', baseUnitId: box.id, barcode: 'Box01', salePriceVnd: 45000 },
      { values: ['Hồng', '50 ml'], sku: 'SON-02', baseUnitId: bottle.id, salePriceVnd: 0 },
      { values: ['Xanh', '100 ml'], sku: '', baseUnitId: bottle.id, salePriceVnd: 0 },
      { values: ['Xanh', '30 ml'], sku: '', baseUnitId: bottle.id, salePriceVnd: 0 },
    ],
  });
});

test('shows variants as cards on narrow screens and returns focus to the launcher', async ({ page }) => {
  await mockFlatProductCatalog(page, () => []);
  await page.setViewportSize({ width: 390, height: 844 });
  const dialog = await openVariantForm(page);
  const matrix = dialog.getByRole('region', { name: 'Bảng biến thể' });
  await expect(matrix).toBeVisible();
  const overflow = await matrix.evaluate(element => element.scrollWidth > element.clientWidth);
  expect(overflow).toBe(false);
  const outsideDialog = await dialog.evaluate(element => element.scrollWidth > element.clientWidth);
  expect(outsideDialog).toBe(false);
  await matrix.focus();
  await expect(matrix).toBeFocused();
  await page.mouse.click(2, 2);
  const discard = page.getByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' });
  await expect(discard.getByRole('button', { name: 'Tiếp tục chỉnh sửa' })).toBeFocused();
  await discard.getByRole('button', { name: 'Tiếp tục chỉnh sửa' }).click();
  await expect(matrix).toBeFocused();
  await expect(dialog).toHaveCSS('pointer-events', 'auto');
  await page.keyboard.press('Escape');
  await discard.getByRole('button', { name: 'Bỏ nháp' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('button', { name: 'Tạo mới', exact: true })).toBeFocused();
});

for (const width of [390, 768, 1440]) test('PRD-AC-19 thêm, xóa, chọn nhanh giá trị và sinh lại bảng không mất dữ liệu ở ' + width, async ({ page }) => {
  await mockFlatProductCatalog(page, () => []);
  await page.route('**/api/v1/product-catalog?*', route => new URL(route.request().url()).searchParams.get('includeFilters')
    ? route.fulfill({ json: { items: [], page: 1, pageSize: 10, totalGroups: 0, totalSkus: 0, filterOptions: [
      { key: 'attributeValue', id: color.id + ':Cam', name: 'Cam', attributeName: color.name },
      { key: 'attributeValue', id: color.id + ':Hồng', name: 'Hồng', attributeName: color.name },
      { key: 'attributeValue', id: size.id + ':200 ml', name: '200 ml', attributeName: size.name },
    ] } })
    : route.fallback());
  await page.setViewportSize({ width, height: 900 });
  const dialog = await openVariantForm(page);
  const input = dialog.getByRole('textbox', { name: 'Giá trị Màu sắc', exact: true });
  const tags = dialog.getByRole('list', { name: 'Đã thêm cho Màu sắc' }).getByRole('listitem');
  const generate = dialog.getByRole('button', { name: 'Sinh bảng biến thể' });
  const cell = (field: string, label: string) => dialog.getByLabel(field + ' ' + label, { exact: true });

  // Trùng thì báo và giữ chữ đang gõ, không phân biệt hoa thường.
  await input.fill('hồng');
  await input.press('Enter');
  await expect(dialog.getByRole('alert')).toHaveText('Đã có giá trị hồng.');
  await expect(input).toHaveValue('hồng');
  await expect(tags).toHaveCount(2);

  // Chọn nhanh chỉ nêu giá trị chưa thêm của đúng thuộc tính.
  await input.fill('');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  const quick = dialog.getByRole('group', { name: 'Chọn nhanh Màu sắc' });
  await expect(quick.getByRole('button')).toHaveText(['Cam']);
  await quick.getByRole('button', { name: 'Cam' }).click();
  await expect(tags).toHaveText(['Hồng', 'Xanh', 'Cam']);
  await expect(input).toBeFocused();

  await cell('Mã SKU', 'Hồng / 30 ml').fill('son-01');
  await cell('Mã vạch', 'Hồng / 30 ml').fill('BOX01');
  await cell('Giá bán', 'Hồng / 30 ml').fill('45000');
  await cell('Đơn vị', 'Hồng / 30 ml').selectOption(box.id);
  await generate.click();
  await expect(dialog.getByRole('textbox', { name: /^Mã SKU / })).toHaveCount(9);
  const kept = async () => {
    await expect(cell('Mã SKU', 'Hồng / 30 ml')).toHaveValue('son-01');
    await expect(cell('Mã vạch', 'Hồng / 30 ml')).toHaveValue('BOX01');
    await expect(cell('Giá bán', 'Hồng / 30 ml')).toHaveValue('45.000');
    await expect(cell('Đơn vị', 'Hồng / 30 ml')).toHaveValue(box.id);
  };
  await kept();

  // Bỏ giá trị, sinh lại, rồi thêm lại: chữ chưa nhấn Enter vẫn được tính.
  await dialog.getByRole('button', { name: 'Xóa giá trị Hồng', exact: true }).click();
  await generate.click();
  await expect(cell('Mã SKU', 'Hồng / 30 ml')).toHaveCount(0);
  await input.fill('Hồng');
  await expect(dialog.getByRole('button', { name: 'Lưu hàng hóa' })).toBeDisabled();
  await generate.click();
  await expect(tags).toHaveText(['Xanh', 'Cam', 'Hồng']);
  await kept();

  // Bỏ hẳn một thuộc tính: dòng mới lấy lại dữ liệu của dòng cũ cùng giá trị.
  await dialog.getByRole('button', { name: 'Bỏ thuộc tính Dung tích' }).click();
  await generate.click();
  await expect(cell('Mã SKU', 'Hồng')).toHaveValue('son-01');
  await expect(cell('Giá bán', 'Hồng')).toHaveValue('45.000');
  expect(await dialog.evaluate(node => node.scrollWidth > node.clientWidth)).toBe(false);
});

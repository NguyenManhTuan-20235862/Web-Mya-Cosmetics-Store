import { catalogCategory, mockCatalogSettings } from './catalog-settings-fixture';
import { expect, test } from '@playwright/test';

const unit = { id: 'a4137a53-c4e5-4e6b-b687-dad508c76b9c', name: 'thỏi' };
const alternateUnit = { id: 'b4137a53-c4e5-4e6b-b687-dad508c76b9c', name: 'hộp' };
const product = {
  id: '11111111-1111-4111-8111-111111111111', sku: 'LIP-01', categoryId: catalogCategory.id, name: 'Son đỏ', onHand: 12,
  baseUnit: unit, salePrice: 90000, attributes: [{ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: 'Màu', value: 'Đỏ' }],
};

test('continues adding SKUs in the same group and preserves the draft after a duplicate', async ({ page }) => {
  await mockCatalogSettings(page);
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'], id: 'user', role: 'ADMIN', displayName: 'Quản trị' } }));
  await page.route('**/api/v1/units', route => route.fulfill({ json: [unit, alternateUnit] }));
  await page.route('**/api/v1/product-attributes', route => route.fulfill({ json: product.attributes.map(({ id, name }) => ({ id, name })) }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku', 'name', 'stock', 'status'] } }));
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: {
    items: [{ id: 'group', name: 'Son', isGroup: true, skus: [product] }], page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1,
  } }));
  const submissions: { url: string; input: unknown }[] = [];
  await page.route('**/api/v1/products/*/related-skus', route => {
    if (route.request().method() !== 'POST') return route.fulfill({ json: [product] });
    submissions.push({ url: route.request().url(), input: route.request().postDataJSON() });
    if (submissions.length === 1) return route.fulfill({ status: 409, json: { detail: 'Mã SKU đã tồn tại.' } });
    return route.fulfill({ status: 201, json: { groupId: 'group', productId: 'new-product' } });
  });
  await page.goto('/products');
  await page.getByRole('button', { name: 'Son', exact: true }).click();
  await page.getByRole('button', { name: 'Son đỏ', exact: true }).click();
  await page.getByRole('tab', { name: 'Hàng hóa cùng loại' }).click();
  await page.getByRole('button', { name: 'Thêm hàng cùng loại' }).click();
  const sku = page.getByLabel('Mã SKU mới');
  const barcode = page.getByLabel('Mã vạch mới');
  const baseUnit = page.getByRole('combobox', { name: 'Đơn vị cơ bản', exact: true });
  const price = page.getByLabel('Giá bán (₫)');
  const color = page.getByLabel('Giá trị Màu');
  const continueButton = page.getByRole('button', { name: 'Lưu & Thêm cùng loại' });
  await sku.fill('LIP-02');
  await barcode.fill('123456');
  await baseUnit.selectOption(alternateUnit.id);
  await price.fill('0');
  await color.fill('Cam');
  await continueButton.click();
  await expect(page.getByRole('alert')).toContainText('Mã SKU đã tồn tại.');
  await expect(sku).toHaveValue('LIP-02');
  await expect(barcode).toHaveValue('123456');
  await expect(baseUnit).toHaveValue(alternateUnit.id);
  await expect(price).toHaveValue('0');
  await expect(color).toHaveValue('Cam');
  await sku.fill('LIP-03');
  await continueButton.click();
  await expect(sku).toBeFocused();
  await expect(sku).toHaveValue('');
  await expect(barcode).toHaveValue('');
  await expect(baseUnit).toHaveValue(alternateUnit.id);
  await expect(price).toHaveValue('0');
  await expect(color).toHaveValue('');
  await expect(page.getByRole('status')).toContainText('LIP-03');
  expect(submissions).toHaveLength(2);
  await expect(sku).toHaveValue('');
  await color.fill('Hồng');
  await sku.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(submissions).toHaveLength(3);
  for (const { url } of submissions) expect(url).toContain(`/products/${product.id}/related-skus`);
  expect(submissions[2]?.input).toEqual({
    sku: '', categoryId: catalogCategory.id, baseUnitId: alternateUnit.id, salePriceVnd: 0,
    values: [{ attributeId: product.attributes[0]!.id, value: 'Hồng' }],
  });
});

test('conversion requires complete base data, an attribute combination, and confirmation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await mockCatalogSettings(page);
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'], id: 'user', role: 'ADMIN', displayName: 'Quản trị' } }));
  await page.route('**/api/v1/units', route => route.fulfill({ json: [unit, alternateUnit] }));
  await page.route('**/api/v1/product-attributes', route => route.fulfill({ json: product.attributes.map(({ id, name }) => ({ id, name })) }));
  await page.route('**/api/v1/product-list-columns', route => route.fulfill({ json: { columns: ['sku', 'name', 'stock', 'status'] } }));
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: { items: [{ id: product.id, name: product.name, isGroup: false, skus: [product] }], page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1 } }));
  await page.route('**/api/v1/products/*/related-skus', route => route.request().method() === 'POST'
    ? route.fulfill({ status: 201, json: { groupId: 'group', productId: product.id } })
    : route.fulfill({ json: [product] }));
  await page.goto('/products');
  await page.getByRole('button', { name: 'Son đỏ', exact: true }).click();
  await page.getByRole('button', { name: 'Chuyển thành hàng nhiều biến thể' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Lưu & Thêm cùng loại' })).toHaveCount(0);
  expect((await dialog.boundingBox())?.width).toBeLessThanOrEqual(390);
  await expect(page.getByText('Tồn hiện tại 12 thỏi', { exact: false })).toBeVisible();
  await page.getByLabel('Thuộc tính 1').selectOption(product.attributes[0]!.id);
  await page.getByLabel('Giá trị SKU gốc Màu').fill('Đỏ');
  await page.getByLabel('Giá trị SKU mới Màu').fill('Cam');
  await page.getByLabel('Mã SKU mới').fill('LIP-02');
  await expect(page.getByRole('button', { name: 'Lưu SKU mới' })).toBeDisabled();
  const sale = page.getByRole('checkbox', { name: 'Bán trực tiếp theo đơn vị cơ bản', exact: true });
  await expect(sale).toHaveAccessibleDescription(/sẽ hiện khi bán hàng và đặt hàng/);
  await page.getByLabel('Xác nhận tổ hợp của SKU gốc').check();
  await expect(page.getByRole('button', { name: 'Lưu SKU mới' })).toBeEnabled();
  await page.getByLabel('Giá trị SKU gốc Màu').fill('Hồng');
  await expect(page.getByRole('button', { name: 'Lưu SKU mới' })).toBeDisabled();
  await page.keyboard.press('Escape');
  const confirmation = page.getByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' });
  await expect(confirmation.getByRole('button', { name: 'Tiếp tục chỉnh sửa' })).toBeFocused();
  await confirmation.getByRole('button', { name: 'Tiếp tục chỉnh sửa' }).click();
  await expect(page.getByLabel('Giá trị SKU gốc Màu')).toHaveValue('Hồng');
  await dialog.getByRole('button', { name: 'Hủy' }).click();
  await confirmation.getByRole('button', { name: 'Bỏ nháp' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Chuyển thành hàng nhiều biến thể' })).toBeFocused();
});

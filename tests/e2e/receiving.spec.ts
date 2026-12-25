import { testPng } from '../product-image-fixture';
import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

async function logIn(page: Page, username: 'admin' | 'warehouse' | 'orders') {
  await page.goto('/');
  await page.getByRole('link', { name: 'Đăng nhập' }).click();
  await page.locator('#username').fill(username);
  await page.locator('#password').fill('MyaLocalTest123!');
  await page.locator('#kc-login').click();
  await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toBeVisible();
}

async function fixtureCategory(page: Page, headers: { origin: string }, name: string) {
  const result = await page.request.post('/api/v1/catalog-settings/categories', { headers, data: { name } });
  expect(result.status()).toBe(201);
  return (await result.json()).id as string;
}

test('keeps stock, ledger and PDF when editing and converting a stocked SKU', async ({ page }) => {
  const sku = 'E2E-' + randomUUID().slice(0, 8).toUpperCase();
  const supplier = 'NCC test ' + sku;
  const anonymous = await page.request.get('/api/v1/products');
  expect(anonymous.status()).toBe(401);
  expect((await page.request.get(`/api/v1/products/${randomUUID()}/related-skus`)).status()).toBe(401);
  const origin = { origin: new URL(anonymous.url()).origin };
  expect((await page.request.post(`/api/v1/products/${randomUUID()}/related-skus`, { headers: origin, data: {} })).status()).toBe(401);
  await logIn(page, 'admin');
  expect((await page.request.get('/api/v1/products/invalid/related-skus')).status()).toBe(422);
  const unit = 'Thỏi ' + sku;
  await page.getByRole('link', { name: 'Thiết lập', exact: true }).click();
  await page.getByRole('navigation', { name: 'Thiết lập hàng hóa', exact: true })
    .getByRole('link', { name: 'Đơn vị tính', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo đơn vị tính', exact: true }).click();
  const unitForm = page.getByRole('dialog', { name: 'Tạo đơn vị tính' });
  await unitForm.getByLabel('Tên đơn vị tính').fill(unit);
  await unitForm.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByRole('rowheader', { name: unit, exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo hàng hóa', exact: true }).click();
  const productForm = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  await productForm.getByLabel('Mã SKU').fill(sku);
  await productForm.getByLabel('Tên hàng').fill('Mặt hàng thử PDF');
  await productForm.getByLabel('Đơn vị cơ bản').selectOption({ label: unit });
  await expect(productForm.getByRole('button', { name: 'Lưu hàng hóa', exact: true })).toBeDisabled();
  const quickAdd = async (label: string, value: string) => {
    await productForm.getByRole('button', { name: 'Tạo ' + label, exact: true }).click();
    const panel = page.getByRole('dialog', { name: 'Tạo ' + label, exact: true });
    await panel.getByLabel('Tên ' + label, { exact: true }).fill(value);
    await panel.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(panel).toHaveCount(0);
  };
  await quickAdd('nhóm hàng', 'Chăm sóc ' + sku);
  await quickAdd('thương hiệu', 'Mya ' + sku);
  await quickAdd('vị trí', 'Kệ ' + sku);
  await expect(productForm.getByRole('checkbox', { name: 'Kệ ' + sku })).toBeChecked();
  await productForm.getByRole('combobox', { name: 'Đơn vị trọng lượng', exact: true }).selectOption('kg');
  await productForm.getByLabel('Trọng lượng', { exact: true }).fill('0,125');
  const createMore = productForm.getByRole('button', { name: 'Lưu & Tạo thêm', exact: true });
  await expect(createMore).toBeVisible();
  await createMore.click();
  await expect(productForm.getByLabel('Mã SKU', { exact: true })).toHaveValue('');
  await expect(productForm.getByLabel('Mã SKU', { exact: true })).toBeFocused();
  await expect(productForm.getByLabel('Tên hàng', { exact: true })).toHaveValue('');
  await expect(productForm.getByRole('combobox', { name: 'Đơn vị cơ bản', exact: true })).toHaveValue('');
  await productForm.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(productForm).toHaveCount(0);
  const product = page.getByRole('row').filter({ has: page.getByRole('cell', { name: sku, exact: true }) });
  await expect(product.getByRole('cell', { name: '0 ' + unit, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Mua hàng', exact: true }).click();
  await page.getByRole('link', { name: 'Nhập hàng' }).click();
  await page.getByRole('link', { name: 'Lập nhanh theo luồng cũ' }).click();
  await page.getByRole('textbox', { name: 'Nhà cung cấp', exact: true }).fill(supplier);
  await page.getByLabel('Hàng hóa 1').selectOption({ label: sku + ' · Mặt hàng thử PDF' });
  await page.getByLabel('Số lượng 1').fill('12');
  await page.getByLabel('Đơn giá 1 (₫)', { exact: true }).fill('15000');
  await page.getByRole('button', { name: 'Lưu tạm' }).click();
  const row = page.getByRole('row').filter({ hasText: supplier });
  await expect(row.getByText('Phiếu tạm')).toBeVisible();
  const receiptList = await page.request.get('/api/v1/purchase-receipts');
  expect(receiptList.status()).toBe(200);
  const draft = (await receiptList.json()).find((receipt: { supplier: string }) => receipt.supplier === supplier);
  expect(draft).toBeDefined();
  const receiptUrl = '/api/v1/purchase-receipts/' + draft.id;
  expect((await page.request.get(receiptUrl)).status()).toBe(404);
  await row.getByRole('button', { name: 'Hoàn thành' }).click();
  await row.getByRole('button', { name: 'Xác nhận nhập kho' }).click();
  await expect(row.getByText('Đã nhập kho')).toBeVisible();
  const pdf = row.getByRole('link', { name: 'Mở PDF' });
  await expect(pdf).toBeVisible({ timeout: 50_000 });
  const path = await pdf.getAttribute('href');
  expect(path).toMatch(/^\/api\/v1\/documents\//);
  const result = await page.request.get(path!);
  expect(result.status()).toBe(200);
  expect(result.headers()['content-type']).toContain('application/pdf');
  expect((await result.body()).subarray(0, 4).toString()).toBe('%PDF');
  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await expect(product.getByRole('cell', { name: '12 ' + unit, exact: true })).toBeVisible();
  await product.getByRole('button', { name: `Xem thẻ kho ${sku}`, exact: true }).click();
  const ledger = page.getByRole('dialog', { name: 'Thẻ kho' });
  await expect(ledger.getByRole('row')).toHaveCount(2);
  const entry = ledger.getByRole('row').filter({ has: page.getByRole('button', { name: draft.code, exact: true }) });
  await expect(entry.getByRole('cell', { name: supplier, exact: true })).toBeVisible();
  await expect(entry.getByRole('cell', { name: '+12', exact: true })).toBeVisible();
  await expect(entry.getByRole('cell', { name: '0', exact: true })).toBeVisible();
  await expect(entry.getByRole('cell', { name: '12', exact: true })).toBeVisible();
  await ledger.getByRole('button', { name: 'Đóng' }).click();

  const lookup = (q: string) => page.request.get('/api/v1/product-catalog', { params: { q } });
  const oldProduct = (await (await lookup(sku)).json()).items[0].skus[0];
  expect(oldProduct).toMatchObject({ category: 'Chăm sóc ' + sku, brand: 'Mya ' + sku, locations: ['Kệ ' + sku], weightGrams: 125 });
  await product.getByRole('button', { name: 'Mặt hàng thử PDF', exact: true }).click();
  await page.getByRole('region', { name: `Chi tiết ${sku}` }).getByRole('button', { name: 'Sửa', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Sửa hàng hóa' });
  const newSku = sku.replace('E2E-', 'EDIT-');
  const barcode = '00' + newSku;
  await expect(edit.getByLabel('Mã SKU', { exact: true })).toHaveValue(sku);
  await expect(edit.getByLabel('Giá bán (₫)', { exact: true })).toHaveValue('');
  await edit.getByLabel('Mã SKU', { exact: true }).fill(newSku.toLowerCase());
  await edit.getByLabel('Tên hàng', { exact: true }).fill('Mặt hàng đã sửa');
  await edit.getByLabel('Mã vạch', { exact: true }).fill(barcode);
  await edit.getByLabel('Giá bán (₫)', { exact: true }).fill('0');
  await expect(edit.getByRole('combobox', { name: 'Nhóm hàng', exact: true })).toHaveValue(oldProduct.categoryId);
  await expect(edit.getByRole('checkbox', { name: 'Kệ ' + sku })).toBeChecked();
  await edit.getByRole('combobox', { name: 'Thương hiệu', exact: true }).selectOption('');
  await edit.getByRole('checkbox', { name: 'Kệ ' + sku }).uncheck();
  await edit.getByRole('button', { name: 'Bỏ nhà cung cấp ' + supplier }).click();
  await edit.getByLabel('Trọng lượng', { exact: true }).fill('');
  await edit.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await expect(edit).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).fill(newSku);
  const edited = page.getByRole('row').filter({ has: page.getByRole('cell', { name: newSku, exact: true }) });
  await expect(edited.getByRole('cell', { name: '12 ' + unit, exact: true })).toBeVisible();
  expect((await (await lookup(sku)).json()).totalSkus).toBe(0);
  expect((await (await lookup(barcode)).json()).items[0].skus[0]).toMatchObject({
    id: oldProduct.id, sku: newSku, name: 'Mặt hàng đã sửa', barcode, salePrice: 0, onHand: 12, baseUnit: oldProduct.baseUnit,
    categoryId: oldProduct.categoryId,
  });
  const afterInfo = (await (await lookup(barcode)).json()).items[0].skus[0];
  expect(afterInfo.brandId).toBeUndefined();
  expect(afterInfo.locationIds).toBeUndefined();
  expect(afterInfo.weightGrams).toBeUndefined();
  expect(afterInfo.suppliers).toBeUndefined();
  const forbiddenOrigin = await page.request.patch(`/api/v1/products/${oldProduct.id}`, {
    headers: { origin: 'http://localhost:5199' }, data: { name: 'Từ origin khác' },
  });
  expect(forbiddenOrigin.status()).toBe(403);
  const addUrl = `/api/v1/products/${oldProduct.id}/related-skus`;
  expect((await page.request.post(addUrl, { headers: { origin: 'http://localhost:5199' }, data: {} })).status()).toBe(403);
  expect((await page.request.post(addUrl, { headers: origin, data: {} })).status()).toBe(422);

  const color = 'Màu son ' + sku;
  const attribute = await page.request.post('/api/v1/product-attributes', { headers: origin, data: { name: color } });
  expect(attribute.status()).toBe(201);
  const detail = page.getByRole('region', { name: `Chi tiết ${newSku}` });
  if (await detail.count() === 0) await edited.getByRole('button', { name: 'Mặt hàng đã sửa', exact: true }).click();
  await detail.getByRole('button', { name: 'Chuyển thành hàng nhiều biến thể' }).click();
  const convert = page.getByRole('dialog', { name: 'Chuyển thành hàng nhiều biến thể' });
  await expect(convert.getByText('12 ' + unit, { exact: false })).toBeVisible();
  const secondSku = newSku + '-A2';
  const groupName = 'Nhóm son ' + sku;
  await convert.getByLabel('Tên nhóm hàng').fill(groupName);
  await convert.getByLabel('Mã SKU mới').fill(secondSku);
  await expect(convert.getByLabel('Giá bán (₫)', { exact: true })).toHaveValue('0');
  await convert.getByRole('combobox', { name: 'Thuộc tính 1', exact: true }).selectOption({ label: color });
  await convert.getByLabel('Giá trị SKU gốc ' + color).fill('A1');
  await convert.getByLabel('Giá trị SKU mới ' + color).fill('A2');
  await convert.getByRole('checkbox', { name: 'Xác nhận tổ hợp của SKU gốc' }).check();
  await convert.getByRole('button', { name: 'Lưu SKU mới', exact: true }).click();
  await expect(convert).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).fill(groupName);
  await expect(edited.getByRole('cell', { name: '12 ' + unit, exact: true })).toBeVisible();
  const variant = page.getByRole('row').filter({ has: page.getByRole('cell', { name: secondSku, exact: true }) });
  await expect(variant.getByRole('cell', { name: '0 ' + unit, exact: true })).toBeVisible();
  const converted = (await (await lookup(groupName)).json()).items[0];
  expect(converted.skus).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: oldProduct.id, sku: newSku, onHand: 12, attributes: [expect.objectContaining({ value: 'A1' })] }),
    expect.objectContaining({ sku: secondSku, onHand: 0, barcode: null, attributes: [expect.objectContaining({ value: 'A2' })] }),
  ]));
  await edited.getByRole('button', { name: `Xem thẻ kho ${newSku}`, exact: true }).click();
  await expect(ledger.getByRole('row')).toHaveCount(2);
  const receiptTrigger = ledger.getByRole('button', { name: draft.code, exact: true });
  await receiptTrigger.press('Enter');
  const receipt = page.getByRole('dialog', { name: /Chi tiết phiếu nhập/ });
  await expect(receipt.getByText(supplier, { exact: true })).toBeVisible();
  const historicalLine = receipt.getByRole('row').filter({ hasText: sku });
  await expect(historicalLine).toContainText('Mặt hàng thử PDF');
  await expect(historicalLine.getByRole('cell', { name: '12 ' + unit, exact: true })).toBeVisible();
  await expect(historicalLine.getByRole('cell', { name: /^15\.000(?:\s*₫)?$/ })).toBeVisible();
  await expect(historicalLine.getByRole('cell', { name: /^180\.000(?:\s*₫)?$/ })).toBeVisible();
  await expect(receipt.getByText(newSku, { exact: true })).toHaveCount(0);
  await expect(receipt.getByRole('link', { name: 'Mở PDF', exact: true })).toHaveAttribute('href', path!);
  await expect(page.locator('[role="dialog"]').filter({ has: page.getByText('Thẻ kho', { exact: true }) })).toHaveCSS('pointer-events', 'none');
  await page.keyboard.press('Escape');
  await expect(receipt).toHaveCount(0);
  await expect(receiptTrigger).toBeFocused();
  await ledger.getByRole('button', { name: 'Đóng', exact: true }).click();
  await variant.getByRole('button', { name: `Xem thẻ kho ${secondSku}`, exact: true }).click();
  await expect(ledger.getByText('Chưa có biến động.', { exact: true })).toBeVisible();
  const originalPdf = await page.request.get(path!);
  expect(originalPdf.status()).toBe(200);
  expect((await originalPdf.body()).equals(await result.body())).toBe(true);
});

test('unprivileged Staff cannot access the catalog or complete a receipt', async ({ page }) => {
  await logIn(page, 'orders');
  const session = await page.request.get('/api/v1/session');
  expect(await session.json()).toMatchObject({ role: 'STAFF', permissions: [] });
  await expect(page.getByRole('link', { name: 'Hàng hóa', exact: true })).toHaveCount(0);
  expect((await page.request.get('/api/v1/product-catalog')).status()).toBe(403);
  await expect(page.getByRole('link', { name: 'Nhập hàng' })).toHaveCount(0);
  const result = await page.request.post('/api/v1/purchase-receipts/' + randomUUID() + '/complete',
    { headers: { origin: new URL(page.url()).origin } });
  expect(result.status()).toBe(403);
  expect((await result.json()).code).toBe('FORBIDDEN');
  expect((await page.request.get('/api/v1/purchase-receipts/' + randomUUID())).status()).toBe(403);
  expect((await page.request.get(`/api/v1/products/${randomUUID()}/stock-ledger`)).status()).toBe(403);
  const update = await page.request.patch(`/api/v1/products/${randomUUID()}`, {
    headers: { origin: new URL(page.url()).origin }, data: { name: 'Tên mới' },
  });
  expect(update.status()).toBe(403);
  expect((await update.json()).code).toBe('FORBIDDEN');
  const addVariant = await page.request.post(`/api/v1/products/${randomUUID()}/related-skus`, {
    headers: { origin: new URL(page.url()).origin }, data: {},
  });
  expect(addVariant.status()).toBe(403);
  expect((await addVariant.json()).code).toBe('FORBIDDEN');
  const copyUrl = `/api/v1/product-copies/single/${randomUUID()}`;
  expect((await page.request.get(copyUrl)).status()).toBe(403);
  expect((await page.request.post(copyUrl, { headers: { origin: new URL(page.url()).origin }, data: {} })).status()).toBe(403);
});

test('creates five variants, receives stock for one SKU and continues adding to the same group', async ({ page }) => {
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const name = 'Son biến thể ' + tag;
  const unit = 'Thỏi ' + tag;
  const color = 'Màu ' + tag;
  const size = 'Dung tích ' + tag;
  await logIn(page, 'admin');
  const origin = { origin: new URL(page.url()).origin };
  const baseUnit = await page.request.post('/api/v1/units', { headers: origin, data: { name: unit } });
  expect(baseUnit.status()).toBe(201);
  const { id: baseUnitId } = await baseUnit.json();
  for (const attribute of [color, size]) {
    expect((await page.request.post('/api/v1/product-attributes', { headers: origin, data: { name: attribute } })).status()).toBe(201);
  }
  const categoryId = await fixtureCategory(page, origin, 'Biến thể ' + tag);
  const existingSku = `${tag}-DUP`;
  expect((await page.request.post('/api/v1/products', {
    headers: origin, data: { sku: existingSku, name: 'SKU kiểm tra trùng', baseUnitId, categoryId },
  })).status()).toBe(201);

  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo hàng hóa', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  await form.getByRole('radio', { name: 'Hàng nhiều biến thể' }).check();
  await form.getByLabel('Tên hàng', { exact: true }).fill(name);
  await form.getByRole('combobox', { name: 'Nhóm hàng', exact: true }).selectOption(categoryId);
  await form.getByRole('combobox', { name: 'Đơn vị cơ bản', exact: true }).selectOption({ label: unit });
  await form.getByRole('combobox', { name: 'Thuộc tính 1', exact: true }).selectOption({ label: color });
  for (const value of ['Đỏ', 'Hồng']) {
    await form.getByLabel('Giá trị ' + color).fill(value);
    await form.getByLabel('Giá trị ' + color).press('Enter');
  }
  await form.getByRole('button', { name: 'Thêm thuộc tính' }).click();
  await form.getByRole('combobox', { name: 'Thuộc tính 2', exact: true }).selectOption({ label: size });
  for (const value of ['30 ml', '50 ml', '100 ml']) {
    await form.getByLabel('Giá trị ' + size).fill(value);
    await form.getByLabel('Giá trị ' + size).press('Enter');
  }
  await form.getByRole('button', { name: 'Sinh bảng biến thể' }).click();
  const rows = ['Đỏ / 30 ml', 'Đỏ / 50 ml', 'Đỏ / 100 ml', 'Hồng / 30 ml', 'Hồng / 50 ml'];
  await form.locator('summary').getByText('Ảnh theo biến thể', { exact: true }).click();
  await form.locator('details[aria-label="Ảnh theo biến thể"]').locator('summary').getByText(rows[0], { exact: true }).click();
  const photo = form.getByRole('group', { name: 'Ảnh ' + rows[0], exact: true });
  await photo.getByLabel('Thêm ảnh').setInputFiles({ name: 'variant.png', mimeType: 'image/png', buffer: testPng() });
  await expect(photo.getByRole('img')).toHaveCount(1);
  await form.getByRole('checkbox', { name: 'Lưu biến thể Hồng / 100 ml', exact: true }).uncheck();
  for (const [index, label] of rows.entries()) {
    await form.getByLabel('Mã SKU ' + label, { exact: true }).fill(`${tag}-${index + 1}`);
  }
  const barcode = '00' + tag;
  await form.getByLabel('Mã vạch Đỏ / 30 ml', { exact: true }).fill(barcode);
  await form.getByLabel('Giá bán Đỏ / 30 ml', { exact: true }).fill('175000');
  const lastSku = form.getByLabel('Mã SKU Hồng / 50 ml', { exact: true });
  await lastSku.fill(existingSku);
  const save = form.getByRole('button', { name: 'Lưu hàng hóa', exact: true });
  const conflict = page.waitForResponse(response => response.url().endsWith('/api/v1/product-groups'));
  await save.click();
  expect((await conflict).status()).toBe(409);
  await expect(form.getByRole('alert')).toBeVisible();
  await expect(form.getByLabel('Giá bán Đỏ / 30 ml', { exact: true })).toHaveValue('175.000');
  const findGroup = () => page.request.get('/api/v1/product-catalog', { params: { q: name } });
  expect((await (await findGroup()).json()).totalSkus).toBe(0);

  await lastSku.fill(`${tag}-5`);
  await save.click();
  await expect(form).toHaveCount(0);
  const search = page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' });
  const matchedSku = page.getByRole('button', { name: name + ' — Đỏ / 30 ml', exact: true });
  for (const q of [barcode.slice(0, -1), `son bien the ${tag} — do / 30 ml`]) {
    const lookup = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname === '/api/v1/product-catalog' && url.searchParams.get('q') === q;
    });
    await search.fill(q);
    const response = await lookup;
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({
      totalGroups: 1, totalSkus: 1, items: [{ name, skus: [{ sku: `${tag}-1` }] }],
    });
    await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-expanded', 'true');
    await expect(matchedSku).toBeVisible();
  }
  await matchedSku.click();
  const detail = page.getByRole('region', { name: `Chi tiết ${tag}-1` });
  await expect(detail.getByText(barcode)).toBeVisible();
  const related = detail.getByRole('tab', { name: 'Hàng hóa cùng loại' });
  const relatedTable = detail.getByRole('region', { name: 'Danh sách hàng hóa cùng loại' });
  await related.click();
  for (const index of [1, 2, 3, 4, 5]) {
    await expect(relatedTable.getByRole('rowheader', { name: `${tag}-${index}`, exact: true })).toBeVisible();
  }
  await expect(relatedTable.getByRole('row', { name: /Hồng \/ 100 ml/ })).toHaveCount(0);

  const created = await (await findGroup()).json();
  expect(created).toMatchObject({ totalGroups: 1, totalSkus: 5, items: [{ name, isGroup: true }] });
  const skuRows = created.items[0].skus as { id: string; sku: string }[];
  const imageLists = await Promise.all(skuRows.map(async row => ({
    sku: row.sku, images: (await (await page.request.get('/api/v1/products/' + row.id + '/images')).json()).length,
  })));
  expect(imageLists.filter(row => row.images)).toEqual([{ sku: tag + '-1', images: 1 }]);
  expect(created.items[0].skus).toEqual(expect.arrayContaining([expect.objectContaining({
    sku: `${tag}-1`, onHand: 0, barcode, salePrice: 175000, baseUnit: { id: baseUnitId, name: unit },
  })]));

  const draft = await page.request.post('/api/v1/purchase-receipts', { headers: origin, data: {
    supplier: 'NCC biến thể ' + tag, note: '', lines: [{
      productId: created.items[0].skus.find((product: { sku: string }) => product.sku === `${tag}-1`).id,
      quantity: 2, unitPriceMinor: '0',
    }],
  } });
  expect(draft.status()).toBe(201);
  const { id: receiptId } = await draft.json();
  expect((await page.request.post(`/api/v1/purchase-receipts/${receiptId}/complete`, { headers: origin })).status()).toBe(200);
  const stocked = await (await findGroup()).json();
  expect(stocked.items[0].skus.map(({ sku, onHand }: { sku: string; onHand: number }) => [sku, onHand]).sort())
    .toEqual(rows.map((_, index) => [`${tag}-${index + 1}`, index ? 0 : 2]));
  await page.context().clearCookies();
  await logIn(page, 'warehouse');
  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await search.fill(barcode);
  await matchedSku.click();
  await related.click();
  const stockedRow = relatedTable.getByRole('row').filter({ has: page.getByRole('rowheader', { name: `${tag}-1`, exact: true }) });
  await expect(stockedRow.getByRole('cell', { name: '2 ' + unit, exact: true })).toBeVisible();
  await detail.getByRole('button', { name: 'Thêm hàng cùng loại', exact: true }).click();
  const add = page.getByRole('dialog', { name: 'Thêm hàng cùng loại', exact: true });
  await expect(add.getByLabel('Giá bán (₫)', { exact: true })).toHaveValue('175.000');
  await expect(add.getByLabel('Mã vạch mới', { exact: true })).toHaveValue('');
  await add.getByLabel('Giá bán (₫)', { exact: true }).fill('180000');
  await add.getByLabel('Mã vạch mới', { exact: true }).fill('01' + tag);
  await add.getByLabel('Mã SKU mới').fill(`${tag}-6`);
  await add.getByLabel('Giá trị ' + color).fill('Hồng');
  await add.getByLabel('Giá trị ' + size).fill('100 ml');
  const addMore = add.getByRole('button', { name: 'Lưu & Thêm cùng loại', exact: true });
  await expect(addMore).toBeVisible();
  await addMore.click();
  await expect(add.getByLabel('Mã SKU mới')).toHaveValue('');
  await expect(add.getByLabel('Mã SKU mới')).toBeFocused();
  await expect(add.getByLabel('Mã vạch mới', { exact: true })).toHaveValue('');
  await expect(add.getByLabel('Giá bán (₫)', { exact: true })).toHaveValue('180.000');
  await expect(add.getByRole('combobox', { name: 'Đơn vị cơ bản', exact: true })).toHaveValue(baseUnitId);
  await expect(add.getByLabel('Giá trị ' + color)).toHaveValue('');
  await expect(add.getByLabel('Giá trị ' + size)).toHaveValue('');
  expect((await (await findGroup()).json()).totalSkus).toBe(6);
  await add.getByLabel('Mã SKU mới').fill(`${tag}-7`);
  await add.getByLabel('Giá trị ' + color).fill('Hồng');
  await add.getByLabel('Giá trị ' + size).fill('100 ml');
  const duplicate = page.waitForResponse(response =>
    response.url().endsWith('/related-skus') && response.request().method() === 'POST');
  await addMore.click();
  expect((await duplicate).status()).toBe(409);
  await expect(add.getByRole('alert')).toBeVisible();
  await expect(add.getByLabel('Mã SKU mới')).toHaveValue(`${tag}-7`);
  await add.getByLabel('Giá trị ' + size).fill('125 ml');
  await add.getByRole('button', { name: 'Lưu SKU mới', exact: true }).click();
  await expect(add).toHaveCount(0);
  const newRow = relatedTable.getByRole('row').filter({ has: page.getByRole('rowheader', { name: `${tag}-6`, exact: true }) });
  await expect(newRow.getByRole('cell', { name: '0 ' + unit, exact: true })).toBeVisible();
  await expect(stockedRow.getByRole('cell', { name: '2 ' + unit, exact: true })).toBeVisible();
  const finalGroup = await (await findGroup()).json();
  expect(finalGroup.totalSkus).toBe(7);
  expect(finalGroup.items[0].id).toBe(created.items[0].id);
  expect(finalGroup.items[0].skus).toEqual(expect.arrayContaining([
    expect.objectContaining({ sku: `${tag}-7`, onHand: 0, salePrice: 180000 }),
  ]));
});

test('copies a stocked standalone SKU with its configuration and zero stock', async ({ page }) => {
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const sourceSku = `SOURCE-${tag}`;
  const copiedSku = `COPY-${tag}`;
  const unit = 'Thỏi ' + tag;
  const sourceName = 'Son A1 ' + tag;
  const copyName = 'Son bản sao ' + tag;
  await logIn(page, 'admin');
  const headers = { origin: new URL(page.url()).origin };
  const baseUnit = await page.request.post('/api/v1/units', { headers, data: { name: unit } });
  expect(baseUnit.status()).toBe(201);
  const { id: baseUnitId } = await baseUnit.json();
  const source = await page.request.post('/api/v1/products', {
    headers, data: { sku: sourceSku, name: sourceName, baseUnitId, categoryId: await fixtureCategory(page, headers, 'Sao chép ' + tag) },
  });
  expect(source.status()).toBe(201);
  const { id: sourceId } = await source.json();
  expect((await page.request.patch(`/api/v1/products/${sourceId}`, {
    headers, data: { salePriceVnd: 95000, barcode: '00' + tag },
  })).status()).toBe(200);
  const draft = await page.request.post('/api/v1/purchase-receipts', { headers, data: {
    supplier: 'NCC ' + tag, note: '', lines: [{ productId: sourceId, quantity: 12, unitPriceMinor: '0' }],
  } });
  expect(draft.status()).toBe(201);
  const { id: receiptId } = await draft.json();
  expect((await page.request.post(`/api/v1/purchase-receipts/${receiptId}/complete`, { headers })).status()).toBe(200);
  const ledgerUrl = (id: string) => `/api/v1/products/${id}/stock-ledger`;
  const ledger = await (await page.request.get(ledgerUrl(sourceId))).json();
  expect(ledger).toMatchObject([{ delta: 12, after: 12 }]);

  const copyUrl = `/api/v1/product-copies/single/${sourceId}`;
  expect((await page.request.post(copyUrl, { headers: { origin: 'http://localhost:5199' }, data: {} })).status()).toBe(403);
  expect((await page.request.post(copyUrl, { headers, data: {} })).status()).toBe(422);
  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  const search = page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' });
  await search.fill(sourceSku);
  await page.getByRole('button', { name: sourceName, exact: true }).click();
  const detail = page.getByRole('region', { name: `Chi tiết ${sourceSku}` });
  const trigger = detail.getByRole('button', { name: 'Sao chép', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Sao chép hàng hóa', exact: true });
  await expect(dialog.getByLabel('Tên hàng', { exact: true })).toHaveValue(sourceName);
  await expect(dialog.getByLabel('Mã SKU mới', { exact: true })).toHaveValue('');
  await expect(dialog.getByLabel('Mã vạch mới', { exact: true })).toHaveValue('');
  await expect(dialog.getByLabel('Giá bán (₫)', { exact: true })).toHaveValue('95.000');
  await expect(dialog.getByRole('combobox', { name: 'Đơn vị cơ bản', exact: true })).toHaveValue(baseUnitId);
  await dialog.getByLabel('Tên hàng', { exact: true }).fill(copyName);
  await dialog.getByLabel('Mã SKU mới', { exact: true }).fill(copiedSku.toLowerCase());
  const createMore = dialog.getByRole('button', { name: 'Lưu & Tạo thêm', exact: true });
  await expect(createMore).toBeVisible();
  await createMore.click();
  const fresh = page.getByRole('dialog', { name: 'Tạo hàng hóa', exact: true });
  await expect(fresh.getByRole('radio', { name: 'Hàng đơn', exact: true })).toBeChecked();
  await expect(fresh.getByLabel('Mã SKU', { exact: true })).toHaveValue('');
  await expect(fresh.getByLabel('Mã SKU', { exact: true })).toBeFocused();
  await fresh.getByLabel('Tên hàng', { exact: true }).fill('Nháp chưa lưu ' + tag);
  await page.keyboard.press('Escape');
  const discard = page.getByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' });
  await expect(discard).toBeVisible();
  await discard.getByRole('button', { name: 'Tiếp tục chỉnh sửa', exact: true }).click();
  await expect(fresh.getByLabel('Tên hàng', { exact: true })).toHaveValue('Nháp chưa lưu ' + tag);
  await fresh.getByRole('button', { name: 'Hủy', exact: true }).click();
  await discard.getByRole('button', { name: 'Bỏ nháp', exact: true }).click();
  await expect(fresh).toHaveCount(0);
  const list = async (q: string) => (await page.request.get('/api/v1/product-catalog', { params: { q } })).json();
  const copied = (await list(copiedSku)).items[0].skus[0];
  expect(copied).toMatchObject({ sku: copiedSku, name: copyName, onHand: 0, salePrice: 95000, baseUnit: { id: baseUnitId, name: unit } });
  expect(copied.barcode).toBeUndefined();
  expect(copied.id).not.toBe(sourceId);
  expect((await list(sourceSku)).items[0].skus[0]).toMatchObject({ id: sourceId, onHand: 12, barcode: '00' + tag });
  expect(await (await page.request.get(ledgerUrl(sourceId))).json()).toEqual(ledger);
  expect(await (await page.request.get(ledgerUrl(copied.id))).json()).toEqual([]);
});

test('copies five existing combinations while the catalog shows only one source SKU', async ({ page }) => {
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const name = 'Nguồn ' + tag;
  const newName = 'Bản sao ' + tag;
  const sourceSku = (index: number) => `ORIG-${tag}-${index + 1}`;
  const newSku = (index: number) => `NEW-${tag}-${index + 1}`;
  await logIn(page, 'admin');
  const headers = { origin: new URL(page.url()).origin };
  const unit = await page.request.post('/api/v1/units', { headers, data: { name: 'Thỏi ' + tag } });
  expect(unit.status()).toBe(201);
  const { id: baseUnitId } = await unit.json();
  const attributes = [];
  for (const [attribute, values] of [['Màu', ['Đỏ', 'Hồng']], ['Dung tích', ['30 ml', '50 ml', '100 ml']]] as const) {
    const response = await page.request.post('/api/v1/product-attributes', {
      headers, data: { name: attribute + ' ' + tag },
    });
    expect(response.status()).toBe(201);
    attributes.push({ attributeId: (await response.json()).id, values });
  }
  const values = [['Đỏ', '30 ml'], ['Đỏ', '50 ml'], ['Đỏ', '100 ml'], ['Hồng', '30 ml'], ['Hồng', '50 ml']];
  const group = await page.request.post('/api/v1/product-groups', { headers, data: {
    categoryId: await fixtureCategory(page, headers, 'Nhóm thử ' + tag),
    name, attributes, variants: values.map((pair, index) => ({
      sku: sourceSku(index), baseUnitId, salePriceVnd: 95000 + index, values: pair,
    })),
  } });
  expect(group.status()).toBe(201);
  const { id } = await group.json();
  await page.context().clearCookies();
  await logIn(page, 'warehouse');
  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).fill(sourceSku(0));
  const groupRow = page.getByRole('rowheader').filter({ has: page.getByRole('button', { name, exact: true }) });
  await expect(groupRow.getByText('1 SKU', { exact: true })).toBeVisible();
  await groupRow.getByRole('button', { name: 'Sao chép', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sao chép hàng hóa', exact: true });
  await dialog.getByLabel('Tên hàng', { exact: true }).fill(newName);
  await expect(dialog.getByLabel('Tên SKU ' + sourceSku(0), { exact: true })).toHaveValue(name + ' — Đỏ / 30 ml');
  await dialog.getByLabel('Tên SKU ' + sourceSku(0), { exact: true }).fill('Tên biến thể mới ' + tag);
  for (const [index] of values.entries()) {
    const sku = dialog.getByLabel('Mã SKU mới ' + sourceSku(index), { exact: true });
    await expect(sku).toHaveValue('');
    await sku.fill(index ? newSku(index) : sourceSku(0));
  }
  const save = dialog.getByRole('button', { name: 'Lưu hàng hóa', exact: true });
  const conflict = page.waitForResponse(response =>
    response.url().endsWith('/api/v1/product-copies/group/' + id) && response.request().method() === 'POST');
  await save.click();
  expect((await conflict).status()).toBe(409);
  await expect(dialog.getByRole('alert')).toBeVisible();
  const list = async (q: string) => (await page.request.get('/api/v1/product-catalog', { params: { q } })).json();
  expect((await list(newName)).totalSkus).toBe(0);
  await expect(dialog.getByLabel('Mã SKU mới ' + sourceSku(4), { exact: true })).toHaveValue(newSku(4));
  await dialog.getByLabel('Mã SKU mới ' + sourceSku(0), { exact: true }).fill(newSku(0));
  await save.click();
  await expect(dialog).toHaveCount(0);
  const copied = await list(newName);
  expect(copied).toMatchObject({ totalGroups: 1, totalSkus: 5, items: [{ name: newName, isGroup: true }] });
  expect(copied.items[0].id).not.toBe(id);
  expect(copied.items[0].skus).toEqual(expect.arrayContaining(values.map((_, index) =>
    expect.objectContaining({ sku: newSku(index), onHand: 0, salePrice: 95000 + index }))));
  expect(copied.items[0].skus.find((row: { sku: string }) => row.sku === newSku(0)).name).toBe('Tên biến thể mới ' + tag);
  const original = await page.request.get('/api/v1/product-copies/group/' + id);
  expect((await original.json()).rows).toHaveLength(5);
});

test('edits notes on one SKU and combines advanced text and created-date filters', async ({ page }) => {
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const sourceSku = 'NOTES-' + tag;
  const title = 'Son ghi chú ' + tag;
  await logIn(page, 'admin');
  const headers = { origin: new URL(page.url()).origin };
  const unit = await page.request.post('/api/v1/units', { headers, data: { name: 'Thỏi ' + tag } });
  expect(unit.status()).toBe(201);
  const { id: baseUnitId } = await unit.json();
  const source = await page.request.post('/api/v1/products', { headers, data: { sku: sourceSku, name: title, baseUnitId, categoryId: await fixtureCategory(page, headers, 'Ghi chú ' + tag) } });
  expect(source.status()).toBe(201);
  const { id } = await source.json();

  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).fill(sourceSku);
  await page.getByRole('button', { name: title, exact: true }).click();
  const detail = page.getByRole('region', { name: 'Chi tiết ' + sourceSku });
  await detail.getByRole('tab', { name: 'Mô tả, ghi chú' }).click();
  await detail.getByRole('button', { name: 'Sửa mô tả, ghi chú', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Sửa hàng hóa' });
  await edit.getByLabel('Mô tả', { exact: true }).fill('Giữ hộp đứng khi trưng bày');
  await edit.getByLabel('Ghi chú đặt hàng', { exact: true }).fill('Kho gọi trước khi giao');
  await edit.getByRole('button', { name: 'Lưu ghi chú', exact: true }).click();
  await expect(edit).toHaveCount(0);
  await expect(detail.getByText('Kho gọi trước khi giao', { exact: true })).toBeVisible();
  const persisted = await page.request.get(`/api/v1/products/${id}/notes`);
  expect(await persisted.json()).toEqual({
    description: 'Giữ hộp đứng khi trưng bày', orderNote: 'Kho gọi trước khi giao', invoiceNote: '',
  });

  await page.getByRole('button', { name: 'Tìm kiếm nâng cao' }).click();
  const search = page.getByRole('form', { name: 'Tìm kiếm nâng cao' });
  await search.getByLabel('Theo mã, tên hàng').fill(sourceSku);
  await search.getByLabel('Theo mô tả, ghi chú đặt hàng').fill('goi truoc');
  await search.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect(page.getByRole('button', { name: title, exact: true })).toBeVisible();

  const date = page.getByRole('combobox', { name: 'Thời gian tạo' });
  await date.selectOption('custom');
  await page.getByLabel('Từ ngày', { exact: true }).fill('2000-01-01');
  await page.getByLabel('Đến ngày', { exact: true }).fill('2000-01-01');
  await page.getByRole('button', { name: 'Áp dụng ngày tạo' }).click();
  await expect(page.getByText('Không có hàng hóa phù hợp.', { exact: true })).toBeVisible();
  await date.selectOption('');
  await expect(page.getByRole('button', { name: title, exact: true })).toBeVisible();
});

test('persists a SKU star and limits group selection to the filtered SKU', async ({ page }) => {
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const name = 'Son đánh sao ' + tag;
  const firstSku = 'STAR-' + tag + '-A1';
  const secondSku = 'STAR-' + tag + '-A2';
  await logIn(page, 'admin');
  const headers = { origin: new URL(page.url()).origin };
  const unit = await page.request.post('/api/v1/units', { headers, data: { name: 'Thỏi ' + tag } });
  const attribute = await page.request.post('/api/v1/product-attributes', { headers, data: { name: 'Màu ' + tag } });
  expect(unit.status()).toBe(201);
  expect(attribute.status()).toBe(201);
  const { id: baseUnitId } = await unit.json();
  const { id: attributeId } = await attribute.json();
  const group = await page.request.post('/api/v1/product-groups', { headers, data: {
    categoryId: await fixtureCategory(page, headers, 'Nhóm thử ' + tag),
    name,
    attributes: [{ attributeId, values: ['Đỏ', 'Hồng'] }],
    variants: [
      { sku: firstSku, baseUnitId, salePriceVnd: 95000, values: ['Đỏ'] },
      { sku: secondSku, baseUnitId, salePriceVnd: 95000, values: ['Hồng'] },
    ],
  } });
  expect(group.status()).toBe(201);

  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).fill(name);
  const firstStar = 'Đánh dấu sao ' + firstSku;
  const starred = 'Bỏ đánh dấu sao ' + firstSku;
  await page.getByRole('button', { name: firstStar, exact: true }).click();
  await expect(page.getByRole('button', { name: starred, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Đánh dấu sao ' + secondSku, exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Chỉ hiện SKU đã đánh sao', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Đánh dấu sao ' + secondSku, exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: starred, exact: true })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Chọn nhóm ' + name, exact: true }).check();
  await expect(page.getByRole('checkbox', { name: 'Bỏ chọn ' + firstSku, exact: true })).toBeChecked();
  await expect(page.getByText('Đã chọn 1 SKU', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Chỉ hiện SKU đã đánh sao', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Đánh dấu sao ' + secondSku, exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Chọn ' + firstSku, exact: true })).not.toBeChecked();
});

test('uses stock thresholds, filtered group prices and saved columns after receiving', async ({ page }) => {
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const name = 'Son định mức ' + tag;
  const firstSku = 'LIMIT-' + tag + '-A1';
  const secondSku = 'LIMIT-' + tag + '-A2';
  const firstBarcode = '00' + tag;
  await logIn(page, 'admin');
  const headers = { origin: new URL(page.url()).origin };
  const unit = await page.request.post('/api/v1/units', { headers, data: { name: 'Thỏi ' + tag } });
  const attribute = await page.request.post('/api/v1/product-attributes', { headers, data: { name: 'Màu ' + tag } });
  expect(unit.status()).toBe(201);
  expect(attribute.status()).toBe(201);
  const { id: baseUnitId, name: unitName } = await unit.json();
  const { id: attributeId } = await attribute.json();
  const group = await page.request.post('/api/v1/product-groups', { headers, data: {
    categoryId: await fixtureCategory(page, headers, 'Nhóm thử ' + tag),
    name,
    attributes: [{ attributeId, values: ['Đỏ', 'Hồng'] }],
    variants: [
      { sku: firstSku, baseUnitId, barcode: firstBarcode, salePriceVnd: 0, values: ['Đỏ'] },
      { sku: secondSku, baseUnitId, salePriceVnd: 120000, values: ['Hồng'] },
    ],
  } });
  expect(group.status()).toBe(201);
  const catalog = async (params: Record<string, string> = {}) => {
    const response = await page.request.get('/api/v1/product-catalog', { params: { q: name, ...params } });
    expect(response.status()).toBe(200);
    return response.json();
  };
  const initial = await catalog();
  expect(initial).toMatchObject({ totalSkus: 2, items: [{ skus: [
    { onHand: 0, minStock: 5, maxStock: 999999999 },
    { onHand: 0, minStock: 5, maxStock: 999999999 },
  ] }] });
  const first = initial.items[0].skus.find((sku: { sku: string }) => sku.sku === firstSku);
  expect(first).toBeDefined();
  const draft = await page.request.post('/api/v1/purchase-receipts', { headers, data: {
    supplier: 'NCC định mức ' + tag,
    note: '',
    lines: [{ productId: first.id, quantity: 5, unitPriceMinor: '0' }],
  } });
  expect(draft.status()).toBe(201);
  const { id: receiptId } = await draft.json();
  expect((await page.request.post('/api/v1/purchase-receipts/' + receiptId + '/complete', { headers })).status()).toBe(200);
  expect(await catalog({ stock: 'below-min' })).toMatchObject({
    totalSkus: 2,
    stockSummary: { byUnit: [{ id: baseUnitId, name: unitName, onHand: '5' }], unassignedSkuCount: 0 },
    items: [{ priceSummary: { min: 0, max: 120000, unpricedSkuCount: 0 } }],
  });

  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).fill(name);
  await expect(page.getByText('Tổng tồn của tất cả SKU khớp bộ lọc.', { exact: true })).toBeVisible();
  const stockSummary = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Tổng tồn kho', exact: true }) });
  await expect(stockSummary.getByText('5 ' + unitName, { exact: true })).toBeVisible();
  const item = page.getByRole('row').filter({ has: page.getByRole('cell', { name: firstSku, exact: true }) });
  await item.getByRole('button', { name: first.name, exact: true }).click();
  const details = page.getByRole('region', { name: 'Chi tiết ' + firstSku });
  await details.getByRole('tab', { name: 'Tồn kho', exact: true }).click();
  await expect(details.getByText('5 ' + unitName, { exact: true })).toBeVisible();
  await expect(details.getByText('Dưới định mức', { exact: true })).toBeVisible();
  await details.getByRole('tab', { name: 'Thông tin', exact: true }).click();
  await details.getByRole('button', { name: 'Sửa', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Sửa hàng hóa', exact: true });
  await editor.getByLabel('Định mức tồn ít nhất', { exact: true }).fill('4');
  await editor.getByLabel('Định mức tồn nhiều nhất', { exact: true }).fill('4');
  await editor.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await expect(editor).toHaveCount(0);

  const filter = page.getByRole('combobox', { name: 'Tồn kho', exact: true });
  await filter.selectOption('above-max');
  await expect(item).toBeVisible();
  await expect(page.getByRole('cell', { name: secondSku, exact: true })).toHaveCount(0);
  expect(await catalog({ stock: 'range', stockFrom: '5', stockTo: '5' })).toMatchObject({
    totalSkus: 1, items: [{
      priceSummary: { min: 0, max: 0, unpricedSkuCount: 0 },
      skus: [{ sku: firstSku, onHand: 5, minStock: 4, maxStock: 4 }],
    }],
  });
  expect(await catalog({ q: secondSku })).toMatchObject({
    totalSkus: 1, items: [{ skus: [{ sku: secondSku, onHand: 0, minStock: 5, maxStock: 999999999 }] }],
  });

  const preferences = await page.request.get('/api/v1/product-list-columns');
  expect(preferences.status()).toBe(200);
  const originalColumns = await preferences.json();
  try {
    await page.getByRole('button', { name: 'Hiển thị cột', exact: true }).click();
    const columns = page.getByRole('dialog', { name: 'Hiển thị cột', exact: true });
    for (const column of ['Mã vạch', 'Giá bán', 'Định mức tồn ít nhất', 'Định mức tồn nhiều nhất']) {
      await columns.getByRole('checkbox', { name: column, exact: true }).check();
    }
    await columns.getByRole('button', { name: 'Lưu cấu hình', exact: true }).click();
    await expect(columns).toHaveCount(0);
    await page.reload();
    await expect(item.getByRole('cell', { name: firstBarcode, exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Định mức tồn ít nhất', exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Định mức tồn nhiều nhất', exact: true })).toBeVisible();
    const parent = page.getByRole('row').filter({ has: page.getByRole('button', { name, exact: true }) });
    await expect(parent).toContainText(/Giá bán:\s*0\s*₫/);
    await expect(parent).not.toContainText('120.000');
    await filter.selectOption('all');
    await expect(parent).toContainText(/0(?:\s*₫)?\s*[–-]\s*120\.000\s*₫/);
  } finally {
    expect((await page.request.put('/api/v1/product-list-columns', { headers, data: originalColumns })).status()).toBe(200);
  }
});

test('HH22 lưu mã hàng tự động và cấp số phiếu nhập riêng', async ({ page }) => {
  await logIn(page, 'admin');
  const headers = { origin: new URL(page.url()).origin };
  const unit = 'Cái ' + randomUUID().slice(0, 8);
  expect((await page.request.post('/api/v1/units', { headers, data: { name: unit } })).status()).toBe(201);
  const category = await page.request.post('/api/v1/catalog-settings/categories', { headers, data: { name: 'Mã tự động ' + unit } });
  expect(category.status()).toBe(201);
  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo hàng hóa', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  await form.getByLabel('Tên hàng').fill('Son tự cấp mã');
  await form.getByRole('combobox', { name: 'Nhóm hàng', exact: true }).selectOption((await category.json()).id);
  await form.getByLabel('Đơn vị cơ bản').selectOption({ label: unit });
  const saved = page.waitForResponse(r => r.url().endsWith('/api/v1/products') && r.request().method() === 'POST');
  await form.getByRole('button', { name: 'Lưu hàng hóa', exact: true }).click();
  const response = await saved;
  expect(response.status()).toBe(201);
  const { id, sku } = await response.json();
  expect(sku).toMatch(/^SP\d{6,}$/);
  await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).fill(sku);
  await expect(page.getByRole('cell', { name: sku, exact: true })).toBeVisible();
  const draft = await page.request.post('/api/v1/purchase-receipts', {
    headers, data: { supplier: 'NCC', note: '', lines: [{ productId: id, quantity: 1, unitPriceMinor: '123' }] },
  });
  expect(draft.status()).toBe(201);
  expect((await draft.json()).code).toMatch(/^PN\d{6,}$/);
});

test('HH21 uploads private SKU pictures, persists order and removes a saved image', async ({ page }) => {
  await logIn(page, 'admin');
  const headers = { origin: new URL(page.url()).origin };
  const tag = randomUUID().slice(0, 8);
  const unit = 'Lọ ' + tag;
  await page.request.post('/api/v1/units', { headers, data: { name: unit } });
  const categoryId = await fixtureCategory(page, headers, 'Ảnh ' + tag);
  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo hàng hóa', exact: true }).click();
  const create = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  const name = 'Kem dưỡng ảnh ' + tag;
  await create.getByLabel('Tên hàng', { exact: true }).fill(name);
  await create.getByRole('combobox', { name: 'Nhóm hàng', exact: true }).selectOption(categoryId);
  await create.getByRole('combobox', { name: 'Đơn vị cơ bản', exact: true }).selectOption({ label: unit });
  await create.getByLabel('Thêm ảnh').setInputFiles({ name: 'false.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
  await expect(create.getByRole('alert')).toContainText('Chỉ nhận ảnh');

  const uploads: string[] = [];
  page.on('response', async response => {
    if (response.url().endsWith('/product-image-uploads') && response.status() === 201) uploads.push((await response.json()).id);
  });
  await create.getByLabel('Thêm ảnh').setInputFiles([
    { name: 'front.png', mimeType: 'image/png', buffer: testPng(300 * 1024) },
    { name: 'back.png', mimeType: 'image/png', buffer: testPng() },
  ]);
  await expect(create.getByRole('img')).toHaveCount(2);
  await expect.poll(() => uploads.length).toBe(2);
  expect((await page.request.get('/api/v1/product-images/' + uploads[0])).status()).toBe(404);
  await create.getByRole('button', { name: 'Đưa ảnh 2 lên trước' }).click();
  const saved = page.waitForResponse(r => r.url().endsWith('/api/v1/products') && r.request().method() === 'POST');
  await create.getByRole('button', { name: 'Lưu hàng hóa', exact: true }).click();
  const result = await saved;
  expect(result.status()).toBe(201);
  const { id } = await result.json();
  await expect(create).toHaveCount(0);
  const url = '/api/v1/products/' + id + '/images';
  const photoRows = await (await page.request.get(url)).json();
  expect(photoRows.map((row: { id: string }) => row.id)).toEqual([uploads[1], uploads[0]]);
  const first = await page.request.get('/api/v1/product-images/' + uploads[0]);
  expect(first.status()).toBe(200);
  expect(first.headers()['content-type']).toBe('image/png');
  expect(await first.body()).toEqual(testPng(300 * 1024));

  await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).fill(name);
  await page.getByRole('button', { name, exact: true }).click();
  const gallery = page.getByRole('region', { name: 'Ảnh hàng hóa', exact: true });
  await expect(gallery.getByRole('img')).toHaveCount(2);
  const firstPhoto = gallery.getByRole('img').first();
  await firstPhoto.scrollIntoViewIfNeeded();
  await expect(firstPhoto).toBeInViewport();
  await expect.poll(() => firstPhoto.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await firstPhoto.evaluate((image: HTMLImageElement) => image.decode());
  const detail = page.getByRole('region', { name: /^Chi tiết SP/ });
  await detail.getByRole('button', { name: 'Sửa', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Sửa hàng hóa' });
  await edit.getByRole('button', { name: 'Bỏ ảnh 1', exact: true }).click();
  await edit.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(edit).toHaveCount(0);
  expect((await (await page.request.get(url)).json()).map((row: { id: string }) => row.id)).toEqual([uploads[0]]);
  expect((await page.request.get('/api/v1/product-images/' + uploads[1])).status()).toBe(404);
});

test('HH23 sets up a six-bottle pack, receives two packs and locks the factor after posting', async ({ page }) => {
  await logIn(page, 'admin');
  const headers = { origin: new URL(page.url()).origin };
  const tag = randomUUID().slice(0, 8);
  const base = 'Chai ' + tag;
  const box = 'Hộp ' + tag;
  for (const name of [base, box]) expect((await page.request.post('/api/v1/units', { headers, data: { name } })).status()).toBe(201);
  const categoryId = await fixtureCategory(page, headers, 'Quy đổi ' + tag);
  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo hàng hóa', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  const name = 'Serum quy đổi ' + tag;
  await form.getByLabel('Tên hàng', { exact: true }).fill(name);
  await form.getByRole('combobox', { name: 'Nhóm hàng', exact: true }).selectOption(categoryId);
  await form.getByRole('combobox', { name: 'Đơn vị cơ bản', exact: true }).selectOption({ label: base });
  await form.getByLabel('Giá bán cơ bản (₫)', { exact: true }).fill('10000');
  await form.getByRole('button', { name: 'Thêm đơn vị quy đổi', exact: true }).click();
  await form.getByRole('combobox', { name: 'Chọn đơn vị quy đổi 1', exact: true }).selectOption({ label: box });
  await form.getByLabel('Hệ số 1', { exact: true }).fill('6');
  await form.getByRole('button', { name: 'Dùng giá gợi ý', exact: true }).click();
  await expect(form.getByLabel('Giá bán quy đổi 1 (₫)', { exact: true })).toHaveValue('60.000');
  await form.getByLabel('Giá bán quy đổi 1 (₫)', { exact: true }).fill('55000');
  await form.getByRole('checkbox', { name: 'Bán trực tiếp đơn vị 1', exact: true }).uncheck();
  const saved = page.waitForResponse(r => r.url().endsWith('/api/v1/products') && r.request().method() === 'POST');
  await form.getByRole('button', { name: 'Lưu hàng hóa', exact: true }).click();
  const response = await saved;
  expect(response.status()).toBe(201);
  const { id, sku } = await response.json();
  await expect(form).toHaveCount(0);
  const states = (await (await page.request.get('/api/v1/products/' + id + '/units')).json());
  expect(states[1]).toMatchObject({ name: box, factor: 6, salePriceVnd: 55000, directSale: false });

  await page.getByRole('button', { name: 'Mua hàng', exact: true }).click();
  await page.getByRole('link', { name: 'Nhập hàng', exact: true }).click();
  await page.getByRole('link', { name: 'Lập nhanh theo luồng cũ' }).click();
  const supplier = 'NCC quy đổi ' + tag;
  await page.getByRole('textbox', { name: 'Nhà cung cấp', exact: true }).fill(supplier);
  await page.getByLabel('Hàng hóa 1').selectOption({ label: sku + ' · ' + name });
  await page.getByRole('combobox', { name: 'Đơn vị nhập 1', exact: true }).selectOption({ label: box + ' · 6 ' + base });
  await page.getByLabel('Số lượng 1').fill('2');
  await page.getByLabel('Đơn giá 1 (₫)', { exact: true }).fill('3000');
  const drafted = page.waitForResponse(r => r.url().endsWith('/api/v1/purchase-receipts') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Lưu tạm', exact: true }).click();
  const draft = await drafted;
  expect(draft.status()).toBe(201);
  const receiptId = (await draft.json()).id;
  await page.getByRole('row').filter({ hasText: supplier }).getByRole('button', { name: 'Hoàn thành', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận nhập kho' }).click();
  await expect(page.getByRole('row').filter({ hasText: supplier })).toContainText('Đã nhập kho');
  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('searchbox').fill(name);
  const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: sku, exact: true }) });
  await expect(row.getByRole('cell', { name: '12 ' + base, exact: true })).toBeVisible();
  await row.getByRole('button', { name, exact: true }).click();
  await page.getByRole('region', { name: 'Chi tiết ' + sku }).getByRole('button', { name: 'Sửa', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Sửa hàng hóa' });
  await expect(edit.getByLabel('Hệ số 1', { exact: true })).toBeDisabled();
  await edit.getByRole('checkbox', { name: 'Đang sử dụng đơn vị 1', exact: true }).uncheck();
  await edit.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(edit).toHaveCount(0);
  await expect(row.getByRole('cell', { name: '12 ' + base, exact: true })).toBeVisible();
  const snapshot = await page.request.get('/api/v1/purchase-receipts/' + receiptId);
  expect(await snapshot.json()).toMatchObject({ lines: [{ unitName: box, unitFactor: 6, quantity: 2, quantityBase: 12 }] });
});

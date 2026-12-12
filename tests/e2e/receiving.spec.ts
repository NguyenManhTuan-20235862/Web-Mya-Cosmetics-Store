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
  await productForm.getByRole('button', { name: 'Lưu hàng hóa' }).click();
  const product = page.getByRole('row').filter({ has: page.getByRole('cell', { name: sku, exact: true }) });
  await expect(product.getByRole('cell', { name: '0 ' + unit, exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Nhập hàng' }).click();
  await page.getByLabel('Nhà cung cấp').fill(supplier);
  await page.getByLabel('Hàng hóa 1').selectOption({ label: sku + ' · Mặt hàng thử PDF' });
  await page.getByLabel('Số lượng 1').fill('12');
  await page.getByRole('button', { name: 'Lưu tạm' }).click();
  const row = page.getByRole('row').filter({ hasText: supplier });
  await expect(row.getByText('Phiếu tạm')).toBeVisible();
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
  await expect(ledger.getByRole('row').nth(1).getByRole('cell')).toHaveText([/\S/, '+12', '0', '12']);
  await ledger.getByRole('button', { name: 'Đóng' }).click();

  const lookup = (q: string) => page.request.get('/api/v1/product-catalog', { params: { q } });
  const oldProduct = (await (await lookup(sku)).json()).items[0].skus[0];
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
  await edit.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await expect(edit).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' }).fill(newSku);
  const edited = page.getByRole('row').filter({ has: page.getByRole('cell', { name: newSku, exact: true }) });
  await expect(edited.getByRole('cell', { name: '12 ' + unit, exact: true })).toBeVisible();
  expect((await (await lookup(sku)).json()).totalSkus).toBe(0);
  expect((await (await lookup(barcode)).json()).items[0].skus[0]).toMatchObject({
    id: oldProduct.id, sku: newSku, name: 'Mặt hàng đã sửa', barcode, salePrice: 0, onHand: 12, baseUnit: oldProduct.baseUnit,
  });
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
  await expect(ledger.getByRole('row').nth(1).getByRole('cell')).toHaveText([/\S/, '+12', '0', '12']);
  const originalPdf = await page.request.get(path!);
  expect(originalPdf.status()).toBe(200);
  expect((await originalPdf.body()).equals(await result.body())).toBe(true);
});

test('orders role cannot complete a receipt through the API', async ({ page }) => {
  await logIn(page, 'orders');
  await expect(page.getByRole('link', { name: 'Nhập hàng' })).toHaveCount(0);
  const result = await page.request.post('/api/v1/purchase-receipts/' + randomUUID() + '/complete',
    { headers: { origin: new URL(page.url()).origin } });
  expect(result.status()).toBe(403);
  expect((await result.json()).code).toBe('FORBIDDEN');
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

test('creates five variants, receives stock for one SKU and adds a sixth as warehouse staff', async ({ page }) => {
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
  const existingSku = `${tag}-DUP`;
  expect((await page.request.post('/api/v1/products', {
    headers: origin, data: { sku: existingSku, name: 'SKU kiểm tra trùng', baseUnitId },
  })).status()).toBe(201);

  await page.getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo hàng hóa', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  await form.getByRole('radio', { name: 'Hàng nhiều biến thể' }).check();
  await form.getByLabel('Tên hàng', { exact: true }).fill(name);
  await form.getByRole('combobox', { name: 'Đơn vị cơ bản', exact: true }).selectOption({ label: unit });
  await form.getByRole('combobox', { name: 'Thuộc tính 1', exact: true }).selectOption({ label: color });
  await form.getByLabel('Giá trị ' + color).fill('Đỏ\nHồng');
  await form.getByRole('button', { name: 'Thêm thuộc tính' }).click();
  await form.getByRole('combobox', { name: 'Thuộc tính 2', exact: true }).selectOption({ label: size });
  await form.getByLabel('Giá trị ' + size).fill('30 ml\n50 ml\n100 ml');
  await form.getByRole('button', { name: 'Sinh bảng biến thể' }).click();
  const rows = ['Đỏ / 30 ml', 'Đỏ / 50 ml', 'Đỏ / 100 ml', 'Hồng / 30 ml', 'Hồng / 50 ml'];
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
  await expect(form.getByLabel('Giá bán Đỏ / 30 ml', { exact: true })).toHaveValue('175000');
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
  await expect(add.getByLabel('Giá bán (₫)', { exact: true })).toHaveValue('175000');
  await expect(add.getByLabel('Mã vạch mới', { exact: true })).toHaveValue('');
  await add.getByLabel('Mã SKU mới').fill(`${tag}-6`);
  await add.getByLabel('Giá trị ' + color).fill('Hồng');
  await add.getByLabel('Giá trị ' + size).fill('100 ml');
  await add.getByRole('button', { name: 'Lưu SKU mới', exact: true }).click();
  await expect(add).toHaveCount(0);
  const newRow = relatedTable.getByRole('row').filter({ has: page.getByRole('rowheader', { name: `${tag}-6`, exact: true }) });
  await expect(newRow.getByRole('cell', { name: '0 ' + unit, exact: true })).toBeVisible();
  await expect(stockedRow.getByRole('cell', { name: '2 ' + unit, exact: true })).toBeVisible();
  expect((await (await findGroup()).json()).totalSkus).toBe(6);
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
    headers, data: { sku: sourceSku, name: sourceName, baseUnitId },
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
  await expect(dialog.getByLabel('Giá bán (₫)', { exact: true })).toHaveValue('95000');
  await expect(dialog.getByRole('combobox', { name: 'Đơn vị cơ bản', exact: true })).toHaveValue(baseUnitId);
  await dialog.getByLabel('Tên hàng', { exact: true }).fill(copyName);
  await dialog.getByLabel('Mã SKU mới', { exact: true }).fill(copiedSku.toLowerCase());
  await dialog.getByRole('button', { name: 'Lưu hàng hóa', exact: true }).click();
  await expect(dialog).toHaveCount(0);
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

import { renderTableExport, type ExportCell } from '../../apps/server/src/modules/common-export/table-export.js';
import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page) {
  const fixtureToken = process.env.MYA_RECEIPT_E2E_SESSION;
  if (fixtureToken) {
    const origin = new URL(test.info().project.use.baseURL!);
    if (origin.hostname !== 'localhost' && origin.hostname !== '127.0.0.1') throw new Error('Expected local fixture');
    await page.context().addCookies([{ name: 'mya_session', value: fixtureToken, url: origin.origin }]);
    await page.goto('/');
  } else {
    await page.goto('/');
    await page.getByRole('link', { name: 'Đăng nhập', exact: true }).click();
    await page.locator('#username').fill('admin');
    await page.locator('#password').fill('MyaLocalTest123!');
    await page.locator('#kc-login').click();
  }
}


test('receipt XLSX previews all rows, skips or replaces draft lines, and saves only a draft', async ({ page }) => {
  test.setTimeout(60_000);
  await signIn(page);
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const headers = { origin: new URL(page.url()).origin };
  const create = async (path: string, data: object) => {
    const response = await page.request.post('/api/v1/' + path, { headers, data });
    expect(response.status(), await response.text()).toBe(201);
    return response.json();
  };
  const unit = await create('units', { name: 'XLSX ' + tag });
  const category = await create('catalog-settings/categories', { name: 'XLSX ' + tag });
  const skuA = '000' + tag, skuB = 'BX-' + tag;
  const a = await create('products', { name: 'XLSX A ' + tag, sku: skuA, baseUnitId: unit.id, categoryId: category.id });
  const b = await create('products', { name: 'XLSX B ' + tag, sku: skuB, baseUnitId: unit.id, categoryId: category.id });
  await page.goto('/warehouse/receipts/new');
  const picker = page.getByRole('searchbox', { name: 'Tìm SKU, tên hoặc mã vạch' });
  await picker.fill(skuA);
  await page.getByRole('button', { name: new RegExp(skuA + '.*XLSX A') }).click();
  await page.getByLabel('Số lượng 1', { exact: true }).fill('5');
  const openImport = async () => {
    await page.getByRole('button', { name: 'Nhập dòng từ Excel', exact: true }).click();
    return page.getByRole('dialog', { name: 'Nhập dòng từ Excel' });
  };
  let dialog = await openImport();
  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Tải mẫu Excel' }).click();
  expect((await download).suggestedFilename()).toBe('NhapHang_Mau.xlsx');
  const importRows = async (rows: ExportCell[][]) => {
    const workbook = await renderTableExport('xlsx',
      ['Mã đơn vị hàng','Số lượng','Đơn giá','Loại giảm giá','Giá trị giảm giá','Ghi chú'], rows,
      'Nhập hàng', { textColumns: [0,2,3,4,5] });
    await dialog.getByLabel('Tệp Excel (.xlsx)').setInputFiles({
      name: 'NhapHang_Mau.xlsx', mimeType: workbook.type, buffer: workbook.body,
    });
    await dialog.getByRole('button', { name: 'Kiểm tra tệp' }).click();
  };
  await importRows([[skuA,2,0,'VND',0,null], ['MISSING-' + tag,2,0,'VND',0,null]]);
  await expect(dialog.getByRole('alert')).toContainText('Dòng 3');
  await expect(dialog.getByRole('button', { name: 'Áp vào bản nháp' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Bỏ qua', exact: true }).click();
  await expect(page.getByLabel('Số lượng 1', { exact: true })).toHaveValue('5');
  dialog = await openImport();
  await importRows([[skuA,2,0,'VND',0,'Tặng'],[skuB,3,null,'%',0,null]]);
  await expect(dialog.getByRole('region', { name: 'Xem trước dòng nhập từ Excel' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Áp vào bản nháp' }).click();
  await expect(page.getByLabel('Số lượng 1', { exact: true })).toHaveValue('5');
  await expect(page.getByLabel('Số lượng 2', { exact: true })).toHaveValue('3');
  dialog = await openImport();
  await importRows([[skuA,2,0,'VND',0,'Tặng']]);
  await dialog.getByLabel('Xử lý dòng 2 đã có').selectOption('overwrite');
  await dialog.getByRole('button', { name: 'Áp vào bản nháp' }).click();
  await expect(page.getByLabel('Số lượng 1', { exact: true })).toHaveValue('2');
  await expect(page.getByLabel('Đơn giá 1 (₫)', { exact: true })).toHaveValue('0');
  await expect(page.getByLabel('Đơn giá 2 (₫)', { exact: true })).toHaveValue('');
  const saved = page.waitForResponse(response => response.url().endsWith('/api/v1/purchase-receipts/workspace') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Lưu tạm', exact: true }).click();
  const created = await saved;
  expect(created.status(), await created.text()).toBe(201);
  const record = await (await page.request.get('/api/v1/purchase-receipts/' + (await created.json()).id + '/workspace')).json();
  expect(record).toMatchObject({ status:'DRAFT', lines:[
    { productId:a.id, quantity:2, unitPriceMinor:'0', note:'Tặng' },
    { productId:b.id, quantity:3, unitPriceMinor:null },
  ] });
  for (const id of [a.id,b.id]) expect(await (await page.request.get('/api/v1/products/' + id + '/stock-ledger')).json()).toEqual([]);
});

test('saves a real unpriced draft, completes it at explicit zero, and records inventory exactly once', async ({ page }) => {
  test.setTimeout(45_000);
  await signIn(page);
  await expect(page.getByRole('button', { name: 'Mua hàng', exact: true })).toBeVisible();
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const sku = 'RWS-' + tag;
  const productName = 'Hàng nhận thử ' + tag;
  const supplierName = 'Nhà cung cấp thử ' + tag;
  const origin = new URL(page.url()).origin;
  const headers = { origin };
  const create = async (path: string, data: object) => {
    const result = await page.request.post('/api/v1/' + path, { headers, data });
    expect(result.status(), await result.text()).toBe(201);
    return result.json();
  };
  const unit = await create('units', { name: 'Hộp ' + tag });
  const category = await create('catalog-settings/categories', { name: 'Nhóm ' + tag });
  const product = await create('products', { name: productName, sku, baseUnitId: unit.id, categoryId: category.id });
  const supplier = await create('suppliers', { name: supplierName, requestId: randomUUID() });
  const ledgerPath = '/api/v1/products/' + product.id + '/stock-ledger';

  await page.getByRole('button', { name: 'Mua hàng', exact: true }).click();
  await page.getByRole('link', { name: 'Nhập hàng', exact: true }).click();
  await page.getByRole('link', { name: 'Lập phiếu nhập', exact: true }).click();
  const search = page.getByRole('searchbox', { name: 'Tìm SKU, tên hoặc mã vạch' });
  await expect(search).toBeVisible();
  await page.getByRole('link', { name: 'Quay lại', exact: true }).press('F3');
  await expect(search).toBeFocused();
  await search.fill(sku);
  await page.getByRole('button', { name: new RegExp(sku + '.*' + productName) }).click();
  await expect(page.getByLabel('Đơn giá 1 (₫)', { exact: true })).toHaveValue('');
  await page.getByLabel('Số lượng 1', { exact: true }).fill('2');
  await page.getByRole('textbox', { name: 'Ghi chú phiếu', exact: true }).fill('Giữ nháp ' + tag);
  const creating = page.waitForResponse(response =>
    response.url().endsWith('/api/v1/purchase-receipts/workspace') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Lưu tạm', exact: true }).click();
  const created = await creating;
  expect(created.status(), await created.text()).toBe(201);
  const draft = await created.json();
  const readPath = '/api/v1/purchase-receipts/' + draft.id + '/workspace';
  expect(await (await page.request.get(readPath)).json()).toMatchObject({
    status: 'DRAFT', supplierId: null, lines: [{ unitPriceMinor: null, quantity: 2 }],
  });
  expect(await (await page.request.get(ledgerPath)).json()).toEqual([]);

  const details = page.getByRole('region', { name: 'Chi tiết phiếu nhập' });
  await details.getByRole('link', { name: 'Sửa phiếu tạm', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Ghi chú phiếu', exact: true })).toHaveValue('Giữ nháp ' + tag);
  await expect(page.getByLabel('Số lượng 1', { exact: true })).toHaveValue('2');
  await page.getByLabel('Đơn giá 1 (₫)', { exact: true }).fill('0');
  await page.getByRole('button', { name: 'Chọn nhà cung cấp', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Tìm nhà cung cấp', exact: true }).fill(supplier.code);
  await page.getByRole('button', { name: supplierName + ' · ' + supplier.code, exact: true }).click();
  const editing = page.waitForResponse(response => response.url().endsWith(readPath) && response.request().method() === 'PATCH');
  await page.getByRole('button', { name: 'Lưu tạm', exact: true }).click();
  const edited = await editing;
  expect(edited.ok(), await edited.text()).toBe(true);
  expect(edited.request().postDataJSON()).toMatchObject({ supplierId: supplier.id, lines: [{ unitPriceMinor: '0' }] });

  await details.getByRole('button', { name: 'Hoàn thành', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Hoàn thành phiếu ' + draft.code });
  await expect(confirm.getByLabel('Tiền trả ngay (₫)')).toHaveValue('0');
  const posting = page.waitForResponse(response => response.url().endsWith('/api/v1/purchase-receipts/' + draft.id + '/post'));
  await confirm.getByRole('button', { name: 'Xác nhận nhập kho', exact: true }).click();
  const posted = await posting;
  expect(posted.ok(), await posted.text()).toBe(true);
  await expect(details.getByText('Đã nhập kho', { exact: true })).toBeVisible();
  expect(await (await page.request.get(readPath)).json()).toMatchObject({
    status: 'COMPLETED', supplier: supplierName, totalMinor: '0', paidMinor: '0', lines: [{ lineTotalMinor: '0' }],
  });
  const replay = await page.request.post('/api/v1/purchase-receipts/' + draft.id + '/post', {
    headers, data: posted.request().postDataJSON(),
  });
  expect(replay.ok(), await replay.text()).toBe(true);
  expect(await replay.json()).toMatchObject(await posted.json());
  expect(await (await page.request.get(ledgerPath)).json()).toMatchObject([
    { kind: 'RECEIPT', delta: 2, before: 0, after: 2, receipt: { code: draft.code } },
  ]);

  await page.getByRole('button', { name: 'Đánh dấu ' + draft.code, exact: true }).click();
  await expect(page.getByRole('button', { name: 'Bỏ đánh dấu ' + draft.code, exact: true })).toBeVisible();
  const markedOnly = page.getByRole('checkbox', { name: 'Chỉ phiếu đánh dấu' });
  await markedOnly.click();
  await expect(markedOnly).toBeChecked();
  await expect(page).toHaveURL(/starred=1/u);
  await expect(page.getByRole('button', { name: draft.code, exact: true })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Chọn ' + draft.code, exact: true }).check();
  await page.getByRole('button', { name: 'Xuất file', exact: true }).click();
  const exporter = page.getByRole('dialog', { name: 'Xuất danh sách phiếu nhập' });
  await exporter.getByLabel('Định dạng').selectOption('csv');
  const downloadEvent = page.waitForEvent('download');
  await exporter.getByRole('button', { name: 'Tải xuống', exact: true }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toMatch(/^PhieuNhap_DanhSach_.*\.csv$/u);
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString('utf8')).toContain(draft.code);
});

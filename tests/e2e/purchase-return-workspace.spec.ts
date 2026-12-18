import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { renderTableExport } from '../../apps/server/src/modules/common-export/table-export.js';

async function signIn(page: Page) {
  const fixtureToken = process.env.MYA_PURCHASE_RETURN_E2E_SESSION;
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

test('returns only from a posted source, updates stock once, and links from supplier history', async ({ page }) => {
  test.setTimeout(50_000);
  await signIn(page);
  await expect(page.getByRole('button', { name: 'Mua hàng', exact: true })).toBeVisible();
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const sku = 'RET-' + tag;
  const productName = 'Hàng trả thử ' + tag;
  const supplierName = 'Nhà cung cấp trả thử ' + tag;
  const origin = new URL(page.url()).origin;
  const headers = { origin };
  const write = async (path: string, data: object, expected = 201) => {
    const result = await page.request.post('/api/v1/' + path, { headers, data });
    expect(result.status(), await result.text()).toBe(expected);
    return result.json();
  };
  const unit = await write('units', { name: 'Hộp ' + tag });
  const category = await write('catalog-settings/categories', { name: 'Nhóm ' + tag });
  const product = await write('products', { name: productName, sku, baseUnitId: unit.id, categoryId: category.id });
  const supplier = await write('suppliers', { name: supplierName, requestId: randomUUID() });
  const original = await write('purchase-receipts/workspace', {
    supplierId: supplier.id, requestId: randomUUID(), note: 'Phiếu nguồn ' + tag, discountType: 'AMOUNT', discountValue: '400',
    lines: [{ productId: product.id, unitId: unit.id, quantity: 4, unitPriceMinor: '1100', discountType: 'AMOUNT', discountValue: '0' }],
  });
  await write('purchase-receipts/' + original.id + '/post', { expectedVersion: original.version, operationId: randomUUID(), paidVnd: '0' }, 200);
  const ledgerUrl = '/api/v1/products/' + product.id + '/stock-ledger';
  const sourceUrl = '/api/v1/purchase-return-sources/' + original.id;
  const available = await (await page.request.get(sourceUrl)).json();
  expect(available).toMatchObject({ lines: [{ remainingQuantity: 4, onHand: 4, netMinor: '4000' }] });

  await page.goto('/warehouse/receipts?receipt=' + original.id);
  const sourceDetails = page.getByRole('region', { name: 'Chi tiết phiếu nhập' });
  await sourceDetails.getByRole('link', { name: 'Trả hàng từ phiếu này', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Lập phiếu trả hàng nhập', exact: true })).toBeVisible();
  const detailMeta = page.getByRole('region', { name: 'Phiếu nguồn', exact: true });
  await expect(detailMeta.getByRole('link', { name: original.code, exact: true })).toBeVisible();
  await expect(detailMeta.getByText(supplierName, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Nhập dòng từ Excel', exact: true }).click();
  const importer = page.getByRole('dialog', { name: 'Nhập dòng từ Excel', exact: true });
  const templateEvent = page.waitForEvent('download');
  await importer.getByRole('button', { name: 'Tải mẫu Excel', exact: true }).click();
  expect((await templateEvent).suggestedFilename()).toBe('TraHangNhap_Mau.xlsx');
  const header = ['ID dòng nhập gốc', 'Số lượng trả', 'Ghi chú'];
  const upload = async (qty: number) => {
    const book = await renderTableExport('xlsx', header, [[available.lines[0].id, qty, 'Dòng từ Excel']], 'Trả hàng nhập');
    await importer.getByLabel('Tệp Excel (.xlsx)', { exact: true }).setInputFiles({
      name: 'phieu-tra.xlsx', mimeType: book.type, buffer: book.body,
    });
    await importer.getByRole('button', { name: 'Kiểm tra tệp', exact: true }).click();
  };
  await upload(5);
  await expect(importer.getByRole('alert')).toContainText('vượt số lượng còn được trả');
  await expect(importer.getByRole('button', { name: 'Áp vào bản nháp', exact: true })).toBeDisabled();
  await upload(2);
  await expect(importer.getByRole('region', { name: 'Xem trước dòng nhập từ Excel' })).toContainText(productName);
  await importer.getByRole('button', { name: 'Áp vào bản nháp', exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: 'Số lượng trả ' + sku, exact: true })).toHaveValue('2');
  await page.getByRole('textbox', { name: 'Ghi chú phiếu', exact: true }).fill('Trả nửa ' + tag);
  const saving = page.waitForResponse(response =>
    response.url().endsWith('/api/v1/purchase-returns') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Lưu tạm', exact: true }).click();
  const saved = await saving;
  expect(saved.status(), await saved.text()).toBe(201);
  const draft = await saved.json();
  const detailUrl = '/api/v1/purchase-returns/' + draft.id;
  expect(saved.request().postDataJSON()).toMatchObject({ receiptId: original.id, lines: [{ receiptLineId: available.lines[0].id, quantity: 2 }] });
  expect(await (await page.request.get(detailUrl)).json()).toMatchObject({ status:'DRAFT',receiptId:original.id,completedAt:null });
  expect(await (await page.request.get(ledgerUrl)).json()).toMatchObject([{kind:'RECEIPT',delta:4,after:4}]);
  expect(await (await page.request.get(sourceUrl)).json()).toMatchObject({lines:[{remainingQuantity:4,onHand:4}]});

  const detail = page.getByRole('region', { name: 'Chi tiết phiếu trả' });
  await detail.getByRole('button', { name: 'Hoàn thành', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Hoàn thành ' + draft.code, exact: true });
  const postPath = detailUrl + '/post';
  const posting = page.waitForResponse(response => response.url().endsWith(postPath) && response.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'Xác nhận trả hàng', exact: true }).click();
  const posted = await posting;
  expect(posted.ok(), await posted.text()).toBe(true);
  await expect(detail.getByText('Đã trả hàng', { exact: true })).toBeVisible();
  const completed = await (await page.request.get(detailUrl)).json();
  expect(completed).toMatchObject({ status:'RETURNED',totalMinor:'2000',completedAt:expect.any(String),lines:[{netMinor:'2000'}] });
  const replay = await page.request.post(postPath, { headers, data: posted.request().postDataJSON() });
  expect(replay.ok(), await replay.text()).toBe(true);
  expect(await replay.json()).toMatchObject(await posted.json());
  expect(await (await page.request.get(detailUrl)).json()).toMatchObject({completedAt:completed.completedAt});
  const movements = await (await page.request.get(ledgerUrl)).json();
  expect(movements).toHaveLength(2);
  expect(movements).toMatchObject([{kind:'PURCHASE_RETURN',delta:-2,before:4,after:2,purchaseReturn:{id:draft.id,code:draft.code}},{kind:'RECEIPT',delta:4,before:0,after:4}]);
  expect(await (await page.request.get(sourceUrl)).json()).toMatchObject({lines:[{remainingQuantity:2,remainingQuantityBase:2,onHand:2}]});

  await page.getByRole('checkbox',{name:'Chọn '+draft.code,exact:true}).check();
  await page.getByRole('button',{name:'Xuất file',exact:true}).click();
  const exporter = page.getByRole('dialog',{name:'Xuất danh sách trả hàng nhập',exact:true});
  await exporter.getByLabel('Định dạng').selectOption('csv');
  const downloadEvent = page.waitForEvent('download');
  await exporter.getByRole('button',{name:'Tải xuống',exact:true}).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toMatch(/^TraHangNhap_DanhSach_.*\.csv$/u);
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString('utf8')).toContain(draft.code);
  await expect(exporter).toHaveCount(0);

  await detail.getByRole('link',{name:supplierName,exact:true}).click();
  await expect(page).toHaveURL(new RegExp('profile='+supplier.id));
  await page.getByRole('tab',{name:'Lịch sử nhập/trả hàng',exact:true}).click();
  const history = page.getByRole('region',{name:'Phiếu trả hàng nhập đã hoàn thành'});
  await history.getByRole('link',{name:draft.code,exact:true}).click();
  await expect(detail.getByText('Đã trả hàng',{exact:true})).toBeVisible();
  // Viewing settings after posting must leave both historical documents and stock untouched.
  const receiptDetailUrl = '/api/v1/purchase-receipts/' + original.id;
  const read = async (url: string) => {
    const response = await page.request.get(url);
    expect(response.ok(), await response.text()).toBe(true);
    return response.json();
  };
  const receiptBeforeSettings = await read(receiptDetailUrl);
  await page.getByRole('link', { name: 'Thiết lập Mua hàng', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thiết lập Mua hàng', exact: true })).toBeVisible();
  expect(await read(receiptDetailUrl)).toEqual(receiptBeforeSettings);
  expect(await read(detailUrl)).toEqual({ ...completed, documentStatus: expect.stringMatching(/^(PENDING|READY|FAILED)$/u) });
  expect(await read(ledgerUrl)).toEqual(movements);
});

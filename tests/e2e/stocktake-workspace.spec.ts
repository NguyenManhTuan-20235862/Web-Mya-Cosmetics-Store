import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { renderTableExport } from '../../apps/server/src/modules/common-export/table-export.js';

async function signIn(page: Page) {
  const fixtureToken = process.env.MYA_STOCKTAKE_E2E_SESSION;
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

test('filters the child category, recounts after a receipt, previews Excel and writes one balanced movement', async ({ page }) => {
  test.setTimeout(70_000);
  await signIn(page);
  await expect(page.getByRole('link', { name: 'Kiểm kho', exact: true })).toBeVisible();
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const sku = 'COUNT-' + tag;
  const productName = 'Hàng đếm thử ' + tag;
  const headers = { origin: new URL(page.url()).origin };
  const write = async (path: string, data: object, expected = 201) => {
    const result = await page.request.post('/api/v1/' + path, { headers, data });
    expect(result.status(), await result.text()).toBe(expected);
    return result.json();
  };
  const unit = await write('units', { name: 'Lọ ' + tag });
  const parent = await write('catalog-settings/categories', { name: 'Nhóm cha ' + tag });
  const child = await write('catalog-settings/categories', { name: 'Nhóm con ' + tag, parentId:parent.id });
  const product = await write('products', { name: productName, sku, baseUnitId: unit.id, categoryId: child.id });
  const supplier = await write('suppliers', { name: 'NCC kiểm thử ' + tag, requestId: randomUUID() });
  const receive = async (quantity: number) => {
    const receipt = await write('purchase-receipts/workspace', {
      requestId:randomUUID(), supplierId:supplier.id, note:'Nạp tồn để đếm ' + tag,
      lines:[{productId:product.id,unitId:unit.id,quantity,unitPriceMinor:'1100'}],
    });
    return write('purchase-receipts/'+receipt.id+'/post', { expectedVersion:receipt.version,operationId:randomUUID(),paidVnd:'0' },200);
  };
  await receive(5);
  const ledgerUrl = '/api/v1/products/' + product.id + '/stock-ledger';
  await page.getByRole('link',{name:'Kiểm kho',exact:true}).click();
  await page.getByRole('link',{name:'Tạo phiếu kiểm kho',exact:true}).click();
  const skuSearch = page.getByRole('searchbox',{name:'Tìm theo mã, tên hoặc mã vạch'});
  await skuSearch.fill(sku);
  await page.getByRole('button',{name:'Tìm SKU',exact:true}).click();
  await page.getByRole('button',{name:sku+' · '+productName,exact:true}).click();
  const actual = page.getByRole('spinbutton',{name:'Thực tế '+sku,exact:true});
  await actual.fill('4');
  const creating = page.waitForResponse(r => r.request().method()==='POST' && r.url().endsWith('/api/v1/stocktakes'));
  await page.getByRole('button',{name:'Lưu tạm',exact:true}).click();
  const created = await creating;
  expect(created.status(),await created.text()).toBe(201);
  const saved = await created.json();
  const detailUrl = '/api/v1/stocktakes/'+saved.id;
  const details = page.getByRole('region',{name:'Chi tiết phiếu kiểm kho',exact:true});
  await expect(details.getByText(sku,{exact:true})).toBeVisible();
  expect(await (await page.request.get(ledgerUrl)).json()).toMatchObject([{kind:'RECEIPT',delta:5,after:5}]);

  await page.getByRole('combobox',{name:'Nhóm hàng',exact:true}).selectOption(parent.id);
  await expect(page).toHaveURL(new RegExp('categoryId='+parent.id));
  await page.getByRole('link',{name:saved.code,exact:true}).click();
  await expect(details.getByText(sku,{exact:true})).toBeVisible();
  await receive(1);
  await details.getByRole('button',{name:'Cân bằng kho',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Xác nhận cân bằng kho',exact:true});
  await expect(dialog.getByRole('button',{name:'Xác nhận cân bằng',exact:true})).toBeDisabled();
  await dialog.getByRole('link',{name:'Quay lại phiếu để kiểm đếm',exact:true}).click();
  page.once('dialog', popup => {
    expect(popup.message()).toContain('Xóa số đếm cũ để kiểm lại?');
    return popup.accept();
  });
  await page.getByRole('button',{name:new RegExp(sku+'.*Lấy tồn mới')}).click();
  await expect(actual).toHaveValue('');
  const rebasing = page.waitForResponse(r => r.request().method()==='PATCH' && r.url().endsWith(detailUrl));
  await page.getByRole('button',{name:'Lưu tạm',exact:true}).click();
  const rebased = await rebasing;
  expect(rebased.ok(),await rebased.text()).toBe(true);
  expect(await rebased.json()).toMatchObject({lines:[{onHand:6,actual:null}]});

  await details.getByRole('link',{name:'Sửa phiếu tạm',exact:true}).click();
  const upload = page.getByRole('region',{name:'Nhập số đếm Excel',exact:true}).locator('input[type=file]');
  const headersXlsx = ['SKU','Số thực tế'];
  const invalidFile = await renderTableExport('xlsx',headersXlsx,[[sku,2],[sku,3]],'Kiểm kho');
  await upload.setInputFiles({name:'trung.xlsx',mimeType:invalidFile.type,buffer:invalidFile.body});
  await expect(page.getByRole('alert').filter({hasText:'SKU bị trùng'})).toBeVisible();
  await expect(actual).toHaveValue('');
  const validFile = await renderTableExport('xlsx',headersXlsx,[[sku,2]],'Kiểm kho');
  await upload.setInputFiles({name:'kiem.xlsx',mimeType:validFile.type,buffer:validFile.body});
  const preview = page.getByRole('dialog',{name:'Xem trước số đếm Excel',exact:true});
  await expect(preview.getByText(sku,{exact:true})).toBeVisible();
  await preview.getByRole('button',{name:'Áp dụng số đếm',exact:true}).click();
  await expect(actual).toHaveValue('2');
  expect(await (await page.request.get(detailUrl)).json()).toMatchObject({lines:[{actual:null}]});
  const updating = page.waitForResponse(r=>r.request().method()==='PATCH' && r.url().endsWith(detailUrl));
  await page.getByRole('button',{name:'Lưu tạm',exact:true}).click();
  const updated = await updating;
  expect(updated.ok(),await updated.text()).toBe(true);

  const countedRow = details.getByRole('row').filter({ has: page.getByRole('rowheader', { name: sku, exact: true }) });
  await expect(countedRow.getByRole('cell', { name: '2', exact: true })).toBeVisible();
  await details.getByRole('button',{name:'Cân bằng kho',exact:true}).click();
  const confirm = dialog.getByRole('button',{name:'Xác nhận cân bằng',exact:true});
  await expect(confirm).toBeEnabled();
  const balanceUrl = detailUrl + '/balance';
  const posting = page.waitForResponse(r=>r.request().method()==='POST' && r.url().endsWith(balanceUrl));
  await confirm.click();
  const posted = await posting;
  expect(posted.ok(),await posted.text()).toBe(true);
  const balanced = await posted.json();
  expect(balanced).toMatchObject({status:'BALANCED',finalizedAt:expect.any(String),netDelta:-4,lines:[{onHand:6,actual:2,difference:-4}]});
  expect(Number(balanced.valueVnd)).toBe(-4400);
  const replay = await page.request.post(balanceUrl,{headers,data:posted.request().postDataJSON()});
  expect(replay.ok(),await replay.text()).toBe(true);
  expect(await replay.json()).toMatchObject({status:'BALANCED',finalizedAt:balanced.finalizedAt});
  const movements = await (await page.request.get(ledgerUrl)).json();
  expect(movements).toHaveLength(3);
  expect(movements).toMatchObject([{kind:'STOCKTAKE',delta:-4,before:6,after:2,stocktake:{id:saved.id}},
    {kind:'RECEIPT',delta:1,after:6},{kind:'RECEIPT',delta:5,after:5}]);

  await page.goto('/');
  const dashboard = page.getByRole('region',{name:'Phiếu kiểm kho đã cân bằng',exact:true});
  await dashboard.getByRole('link',{name:saved.code,exact:true}).click();
  await expect(details.getByRole('heading',{name:saved.code,exact:true})).toBeVisible();
  await expect(details.getByText('Đã cân bằng',{exact:true})).toBeVisible();

  await page.goto('/products?'+new URLSearchParams({q:sku,inspect:product.id}));
  await page.getByRole('tab',{name:'Thẻ kho',exact:true}).click();
  await page.getByRole('tabpanel').getByRole('link',{name:saved.code,exact:true}).click();
  await expect(details.getByRole('heading',{name:saved.code,exact:true})).toBeVisible();
  await expect(details.getByText('Đã cân bằng',{exact:true})).toBeVisible();
});

import { renderTableExport } from '../../apps/server/src/modules/common-export/table-export.js';
import { expect, test, type Page } from '@playwright/test';

const path = '/warehouse/receipts';
const product = { id: '9af795ed-b92b-470b-8c34-273c1b9358be', sku: 'MH101', name: 'Sữa rửa mặt', barcode: '000101', active: true };
const row = { id: '3521a6c8-21ec-4d75-95a4-19b231a28ec2', code: 'PN000424', status: 'DRAFT',
  supplier: 'NCC thử', supplierId: null, supplierCode: null, note: 'Bản nháp thử', createdAt: '2026-12-17T09:00:00.000Z',
  completedAt: null, createdByName: 'Kiểm thử', receiverName: 'Kiểm thử', receiverId: null, documentId: null,
  documentStatus: null, totalMinor: null, canComplete: false, canEdit: true, canCancel: true, starred: false,
  itemCount: 1, version: 1, workspace: true };
const line = { id: crypto.randomUUID(), productId: product.id, sku: product.sku, name: product.name, quantity: 2,
  unitId: null, unitName: null, unitFactor: 1, unitPriceMinor: null, lineTotalMinor: null, note: '', discountType: 'AMOUNT', discountValue: '0' };

async function setup(page: Page) {
  const writes: unknown[] = [];
  let drafted = row;
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'], id: 'admin44', displayName: 'Kiểm thử', role: 'ADMIN', permissions: [] } }));
  await page.route('**/api/v1/purchase-receipts/directory?*', route => {
    const query = new URL(route.request().url()).searchParams;
    const matches = !query.get('q') || drafted.code.includes(query.get('q')!);
    return route.fulfill({ json: { items: matches ? [drafted] : [], total: matches ? 1 : 0, page: 1, pageSize: 20, completedTotalMinor: '0' } });
  });
  await page.route('**/api/v1/purchase-receipts/*/workspace', route => route.fulfill({ json: { ...drafted, lines: [line] } }));
  await page.route('**/api/v1/purchase-receipts/workspace', route => {
    if (route.request().method() === 'POST') writes.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: { id: drafted.id, code: drafted.code, status: drafted.status, version: drafted.version } });
  });
  await page.route('**/api/v1/receipt-list-columns', route => route.fulfill({ json: { columns: ['code', 'supplier', 'status'] } }));
  await page.route('**/api/v1/receipt-workspace-products?*', route => route.fulfill({ json: [
    { ...product, units: [{ id: null, name: 'Đơn vị cơ bản', factor: 1, referencePrice: null, onHand: 0 }] },
  ] }));
  await page.route('**/api/v1/receipt-workspace-receivers', route => route.fulfill({ json: [] }));
  await page.route('**/api/v1/products/*/receiving-units', route => route.fulfill({ json: [] }));
  await page.route('**/api/v1/purchase-receipts/*/favorite', route => {
    drafted = { ...drafted, starred: route.request().postDataJSON().starred };
    return route.fulfill({ json: { starred: drafted.starred } });
  });
  return { writes };
}

test('uses a dedicated list, searches, opens real inline data and marks a receipt', async ({ page }) => {
  await setup(page);
  await page.goto(path);
  await expect(page.getByRole('heading', { name: 'Nhập hàng', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Lập phiếu nhập', exact: true })).toHaveCount(0);
  const button = page.getByRole('button', { name: 'PN000424', exact: true });
  await button.click();
  await expect(page.getByRole('region', { name: 'Chi tiết phiếu nhập' })).toContainText('Sữa rửa mặt');
  const favorite = page.getByRole('button', { name: 'Đánh dấu PN000424' });
  await favorite.click();
  await expect(page.getByRole('button', { name: 'Bỏ đánh dấu PN000424' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Tìm theo mã phiếu nhập' }).fill('KHONG-CO');
  await expect(page.getByText('Không tìm thấy phiếu nhập phù hợp.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Chi tiết phiếu nhập' })).toHaveCount(0);
});

test('presses F3 and saves an incomplete draft without replacing an empty price with zero', async ({ page }) => {
  const { writes } = await setup(page);
  await page.goto(path);
  await page.getByRole('link', { name: 'Nhập hàng', exact: true }).click();
  const find = page.getByRole('searchbox', { name: 'Tìm SKU, tên hoặc mã vạch' });
  await expect(find).toBeVisible();
  await page.getByRole('link', { name: 'Quay lại' }).press('F3');
  await expect(find).toBeFocused();
  await find.fill('000101');
  await page.getByRole('button', { name: /Sữa rửa mặt.*MH101/ }).click();
  await expect(page.getByLabel('Đơn giá 1 (₫)')).toHaveValue('');
  await page.getByRole('button', { name: 'Lưu tạm', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Chi tiết phiếu nhập' })).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({ supplierId: null, lines: [{ productId: product.id, quantity: 1, unitPriceMinor: null }] });
});

test('báo hàng đã ngừng kinh doanh ở ô tìm, dòng hàng và phiếu tạm mở lại', async ({ page }) => {
  await setup(page);
  const units = [{ id: null, name: 'Đơn vị cơ bản', factor: 1, referencePrice: null, onHand: 0 }];
  await page.route('**/api/v1/receipt-workspace-products?*', route => route.fulfill({ json: [
    { ...product, units }, { ...product, id: crypto.randomUUID(), sku: 'MH102', name: 'Kem cũ', active: false, units },
  ] }));
  await page.goto(path + '/new');
  await page.getByRole('searchbox', { name: 'Tìm SKU, tên hoặc mã vạch' }).fill('MH10');
  await expect(page.getByRole('button', { name: /MH101/ })).not.toContainText('Ngừng kinh doanh');
  const stopped = page.getByRole('button', { name: /MH102/ });
  await expect(stopped).toContainText('Ngừng kinh doanh');
  await stopped.click();
  await expect(page.getByRole('row', { name: 'Dòng 1' })).toContainText('Ngừng kinh doanh');

  await page.route('**/api/v1/receipt-import/preview', route => route.fulfill({ json: { errors: [], items: [
    { ...route.request().postDataJSON().lines[0], productId: crypto.randomUUID(), sku: 'MH104', name: 'Son cũ', active: false,
      unitId: null, unitName: null, factor: 1, isBase: true },
  ] } }));
  const book = await renderTableExport('xlsx', ['Mã đơn vị hàng', 'Số lượng', 'Đơn giá', 'Loại giảm giá', 'Giá trị giảm giá', 'Ghi chú'],
    [['MH104', 1, null, 'VND', 0, null]], 'Nhập hàng', { textColumns: [0, 2, 3, 4, 5] });
  await page.getByRole('button', { name: 'Nhập dòng từ Excel', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Nhập dòng từ Excel' });
  await dialog.getByLabel('Tệp Excel (.xlsx)').setInputFiles({ name: 'NhapHang_Mau.xlsx', mimeType: book.type, buffer: book.body });
  await dialog.getByRole('button', { name: 'Kiểm tra tệp' }).click();
  await expect(dialog.getByRole('region', { name: 'Xem trước dòng nhập từ Excel' })).toContainText('Ngừng kinh doanh');
  await dialog.getByRole('button', { name: 'Áp vào bản nháp' }).click();
  await expect(page.getByRole('row', { name: 'Dòng 2' })).toContainText('Ngừng kinh doanh');

  await page.route('**/api/v1/purchase-receipts/*/workspace', route => route.fulfill({ json: { ...row, lines: [
    { ...line, productActive: false }, { ...line, id: crypto.randomUUID(), productId: crypto.randomUUID(), sku: 'MH103', productActive: true },
  ] } }));
  page.on('dialog', dialog => void dialog.accept());
  await page.goto(path + '/' + row.id + '/edit');
  await expect(page.getByRole('row', { name: 'Dòng 1' })).toContainText('Ngừng kinh doanh');
  await expect(page.getByRole('row', { name: 'Dòng 2' })).not.toContainText('Ngừng kinh doanh');
});

test('hoàn thành ngay từ màn lập phiếu: lưu tạm trước, mang số tiền trả sang hộp nhập kho', async ({ page }) => {
  const { writes } = await setup(page);
  const supplier = { id: 'c3e1f0aa-8d5e-4c0b-9a53-0b8f0c1f4a10', name: 'NCC thử', code: 'NCC000001', version: 1, groupId: null, groupName: null, createdAt: null };
  await page.route(/\/api\/v1\/suppliers(\/|\?|$)/, route => route.fulfill({ json: { items: [supplier], total: 1, page: 1, pageSize: 20 } }));
  const posts: unknown[] = [];
  await page.route('**/api/v1/purchase-receipts/*/preview', route => route.fulfill({ json: { version: 1, merchandiseVnd: '300000', discountVnd: '0', payableVnd: '300000',
    cashAccounts: [{ id: 'd3e1f0aa-8d5e-4c0b-9a53-0b8f0c1f4a10', name: 'Tiền mặt' }] } }));
  await page.route('**/api/v1/purchase-receipts/*/post', route => { posts.push(route.request().postDataJSON()); return route.fulfill({ json: { id: row.id, code: row.code, status: 'COMPLETED', version: 2 } }); });
  await page.goto(path + '/new');
  await page.getByRole('searchbox', { name: 'Tìm SKU, tên hoặc mã vạch' }).fill('MH101');
  await page.getByRole('button', { name: /Sữa rửa mặt.*MH101/ }).click();
  await page.getByLabel('Số lượng 1').fill('3');
  const complete = page.getByRole('button', { name: 'Hoàn thành', exact: true });
  await complete.click();
  await expect(page.getByRole('alert')).toBeVisible();
  expect(writes).toHaveLength(0);
  await page.getByLabel('Đơn giá 1 (₫)').fill('100000');
  await page.getByRole('searchbox', { name: 'Tìm nhà cung cấp' }).fill('NCC');
  await page.getByRole('button', { name: /NCC thử/ }).click();
  await page.getByLabel(/Tiền trả nhà cung cấp/).fill('100000');
  await complete.click();
  const dialog = page.getByRole('dialog', { name: 'Hoàn thành phiếu PN000424' });
  await expect(dialog.getByLabel('Tiền trả ngay (₫)')).toHaveValue('100.000');
  await expect(dialog).toContainText('200.000');
  expect(posts).toHaveLength(0);
  await dialog.getByLabel('Quỹ thanh toán').selectOption({ label: 'Tiền mặt' });
  await dialog.getByRole('button', { name: 'Xác nhận nhập kho' }).click();
  await expect(dialog).toHaveCount(0);
  expect(writes).toHaveLength(1);
  expect(posts).toHaveLength(1);
  expect(posts[0]).toMatchObject({ expectedVersion: 1, paidVnd: '100000', cashAccountId: 'd3e1f0aa-8d5e-4c0b-9a53-0b8f0c1f4a10' });
});

test('ô tiền phiếu nhập có dấu chấm, giữ phần lẻ của đơn giá và gửi đúng số', async ({ page }) => {
  const { writes } = await setup(page);
  await page.goto(path + '/new');
  await page.getByRole('searchbox', { name: 'Tìm SKU, tên hoặc mã vạch' }).fill('MH101');
  await page.getByRole('button', { name: /Sữa rửa mặt.*MH101/ }).click();
  await page.getByLabel('Số lượng 1').fill('2');
  const price = page.getByLabel('Đơn giá 1 (₫)');
  await price.pressSequentially('1250000,75');
  await expect(price).toHaveValue('1.250.000,75');
  await price.press('Tab');
  const discount = page.getByLabel('Giảm dòng 1', { exact: true });
  await discount.fill('50000');
  await expect(discount).toHaveValue('50.000');
  await page.getByLabel(/Tiền trả nhà cung cấp/).fill('1000000');
  await expect(page.getByLabel(/Tiền trả nhà cung cấp/)).toHaveValue('1.000.000');
  await expect(page.getByText('2.450.002 ₫').first()).toBeVisible();
  await page.getByLabel('Loại giảm toàn phiếu').selectOption('PERCENT');
  await page.getByLabel('Giảm toàn phiếu', { exact: true }).fill('12.5');
  await expect(page.getByLabel('Giảm toàn phiếu', { exact: true })).toHaveValue('12.5');
  await page.getByRole('button', { name: 'Lưu tạm', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Chi tiết phiếu nhập' })).toBeVisible();
  expect(writes[0]).toMatchObject({ discountType: 'PERCENT', discountValue: '12.5', lines: [{ unitPriceMinor: '1250000.75', discountType: 'AMOUNT', discountValue: '50000' }] });
});

for (const width of [390, 768, 1440]) {
  test('entry form keeps total and save visible without page overflow at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await setup(page);
    await page.goto(path + '/new');
    const find = page.getByRole('searchbox', { name: 'Tìm SKU, tên hoặc mã vạch' });
    await find.fill('MH101');
    await page.getByRole('button', { name: /Sữa rửa mặt.*MH101/ }).click();
    await page.getByLabel('Số lượng 1').fill('3');
    await page.getByLabel('Đơn giá 1 (₫)').fill('100000');
    await page.getByLabel('Loại giảm dòng 1').selectOption('PERCENT');
    await page.getByLabel('Giảm dòng 1', { exact: true }).fill('10');
    await expect(page.getByText('270.000 ₫')).toHaveCount(4);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.getByRole('button', { name: 'Lưu tạm', exact: true })).toBeInViewport({ ratio: 1 });
    expect(await page.locator('html').evaluate(node => node.scrollWidth)).toBe(width);
    await page.getByRole('button', { name: 'Bỏ dòng 1' }).click();
    await expect(find).toBeFocused();
    await expect(page.getByText('Thêm sản phẩm từ file Excel', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Lưu tạm', exact: true })).toBeDisabled();
  });
}

test('AC-IMP-05/15 enables six real columns and preserves 4/370/84.750.000 total after line filtering at 390/768/1440',async({page})=>{
  await setup(page);
  const defaults=['code','completedAt','supplierCode','supplier','totalMinor','status'];
  const fields=[['returnCodes','Mã trả hàng nhập'],['updatedAt','Ngày cập nhật'],['quantityTotal','Tổng số lượng'],
    ['merchandiseMinor','Tổng tiền hàng'],['discountMinor','Giảm giá'],['paidMinor','Tiền đã trả NCC']] as const;
  const posted={...row,status:'COMPLETED',completedAt:'2026-12-18T10:00:00.000Z',updatedAt:'2026-12-19T10:00:00.000Z',
    returnCodes:'THN000001, THN000002',itemCount:4,quantityTotal:370,totalMinor:'84750000',merchandiseMinor:'85000000',discountMinor:'250000',paidMinor:'100000',canEdit:false,canCancel:false};
  const lines=[100,120,50,100].map((quantity,i)=>({...line,id:crypto.randomUUID(),sku:'MH168'+i,name:'Hàng mẫu '+i,quantity,unitPriceMinor:'225000',lineTotalMinor:'20000000'}));
  let cols=[...defaults],role:'ADMIN'|'STAFF'='ADMIN';
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake'],id:role==='ADMIN'?'168-admin':'168-staff',displayName:'Kiểm thử',role,permissions:['purchase.view']}}));
  await page.route('**/api/v1/receipt-list-columns',r=>{
    if(r.request().method()==='PUT'){const saved=r.request().postDataJSON().columns;cols=saved.length?saved:[...defaults];}
    return r.fulfill({json:{columns:cols}});
  });
  const present=()=>role==='ADMIN'?posted:{...posted,totalMinor:null,merchandiseMinor:null,discountMinor:null,paidMinor:null};
  await page.route('**/api/v1/purchase-receipts/directory?*',r=>r.fulfill({json:{items:[present()],total:1,page:1,pageSize:20,completedTotalMinor:role==='ADMIN'?'84750000':null,people:{creators:[],receivers:[]}}}));
  await page.route('**/api/v1/purchase-receipts/*/workspace',r=>r.fulfill({json:{...present(),lines}}));
  for(const width of [390,768,1440]){
    cols=[...defaults];
    await page.setViewportSize({width,height:900});await page.goto(path);
    const code=page.getByRole('button',{name:'PN000424',exact:true});await expect(code).toBeVisible();
    for(const [,label] of fields)await expect(page.getByRole('columnheader',{name:label,exact:true,includeHidden:true})).toHaveCount(0);
    await page.getByRole('button',{name:'Cấu hình cột'}).click();
    const config=page.getByRole('dialog',{name:'Cấu hình cột phiếu nhập'});
    await expect(config.getByRole('checkbox',{name:'Chiết khấu thanh toán',exact:true})).toHaveCount(0);
    for(const [,label] of fields){const box=config.getByRole('checkbox',{name:label,exact:true});await expect(box).not.toBeChecked();await box.check();}
    await config.getByRole('button',{name:'Lưu cột'}).click();await expect(config).toHaveCount(0);
    expect(cols).toEqual([...defaults,...fields.map(([key])=>key)]);
    for(const [,label] of fields){
      await expect(page.locator('thead th').filter({hasText:label})).toBeAttached();
      await expect(page.locator('tbody td[data-label="'+label+'"]')).toBeVisible();
    }
    await expect(page.getByText('THN000001, THN000002',{exact:true})).toBeAttached();
    await code.click();
    const detail=page.getByRole('region',{name:'Chi tiết phiếu nhập'});
    const totals=detail.locator('dl[aria-label="Tổng toàn phiếu"]');
    const full=()=>expect(totals).toContainText('84.750.000');
    await expect(totals).toContainText('Số lượng mặt hàng4');await expect(totals).toContainText('Tổng tiền hàng (370)');await full();
    const table=detail.getByRole('region',{name:'Dòng hàng trong phiếu'});
    await expect(table.locator('tbody tr')).toHaveCount(4);
    await detail.getByRole('searchbox',{name:'Tìm mã hàng trong phiếu'}).fill('MH1680');
    await expect(table.locator('tbody tr')).toHaveCount(1);
    await expect(totals).toContainText('Số lượng mặt hàng4');await expect(totals).toContainText('Tổng tiền hàng (370)');await full();
  }
  role='STAFF';cols=[...defaults,...fields.map(([k])=>k)];await page.goto(path);
  await expect(page.getByRole('button',{name:'PN000424',exact:true})).toBeVisible();
  for(const label of ['Cần trả NCC','Tổng tiền hàng','Giảm giá','Tiền đã trả NCC'])await expect(page.getByRole('columnheader',{name:label,exact:true,includeHidden:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Cấu hình cột'}).click();
  const config=page.getByRole('dialog',{name:'Cấu hình cột phiếu nhập'});
  for(const label of ['Cần trả NCC','Tổng tiền hàng','Giảm giá','Tiền đã trả NCC'])await expect(config.getByRole('checkbox',{name:label,exact:true})).toHaveCount(0);
  await config.getByRole('button',{name:'Bỏ qua'}).click();
  await page.getByRole('button',{name:'PN000424',exact:true}).click();
  const totals=page.getByRole('region',{name:'Chi tiết phiếu nhập'}).locator('dl[aria-label="Tổng toàn phiếu"]');
  await expect(totals).toContainText('Số lượng mặt hàng4');await expect(totals).toContainText('Tổng số lượng370');
  await expect(totals).not.toContainText('84.750.000');
});

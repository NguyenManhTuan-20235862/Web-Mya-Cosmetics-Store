import { expect, test, type Page } from '@playwright/test';

const home = '/warehouse/purchase-returns';
const sourceId = '62c29641-2bb9-4194-b414-a0da6b607ce5';
const lineId = '16cb4219-a3e5-4c38-8abe-56d443d085ea';
const returnId = '9de65b15-977b-49d8-bafa-7cc4dc2aa928';
const source = { id: sourceId, code: 'PN000456', supplier: 'NCC Thử', supplierId: '6f49e46b-2335-4fc8-a0ee-e0f49699cbfc',
  completedAt: '2026-12-17T09:00:00Z', lines: [{ id: lineId, productId: '323c6ea4-49a9-466f-85da-6e42db4f8587',
    sku: 'H-456', name: 'Hàng đang trả', unitId: 'f4603a67-04be-4443-9b12-a461817915dd', unitName: 'Hộp',
    unitFactor: 3, quantity: 3, quantityBase: 9, remainingQuantityBase: 6, onHand: 9, netMinor: '100000', unitPriceMinor: '33333.333333' }] };
const summary = { id: returnId, code: 'THN000123', status: 'DRAFT', receiptId: sourceId, receiptCode: source.code, supplierId: source.supplierId,
  supplier: source.supplier, note: 'Nháp thử', createdAt: '2026-12-17T09:10:00Z', completedAt: null, createdByName: 'Kiểm thử', creatorId: 'admin',
  version: 1, totalMinor: null, starred: false, canEdit: true, canCancel: true, canComplete: true };

async function mock(page: Page) {
  const writes: unknown[] = [];
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'], id: 'admin', role: 'ADMIN', displayName: 'Kiểm thử', permissions: [] } }));
  await page.route('**/api/v1/purchase-return-sources?*', route => route.fulfill({ json: { items: [source], total: 1, page: 1, pageSize: 20 } }));
  await page.route('**/api/v1/purchase-return-sources/' + sourceId, route => route.fulfill({ json: source }));
  await page.route('**/api/v1/purchase-return-sources/' + sourceId + '/preview', route => route.fulfill({ status: 503, json: { detail: 'Fixture không định giá' } }));
  await page.route('**/api/v1/purchase-return-list-columns', route => route.fulfill({ json: { columns: ['code','supplier','status'] } }));
  await page.route('**/api/v1/purchase-returns?*', route => route.fulfill({ json: { items: [summary], total: 1, page: 1, pageSize: 20, completedTotalMinor: '0' } }));
  await page.route('**/api/v1/purchase-returns', route => {
    writes.push(route.request().postDataJSON()); return route.fulfill({ status: 201, json: summary });
  });
  await page.route('**/api/v1/purchase-returns/' + returnId, route => route.fulfill({ json: { ...summary, lines: [] } }));
  return writes;
}

test('chooses one completed source, enforces its remaining quantity, and saves only source line IDs', async ({ page }) => {
  const writes = await mock(page);
  await page.goto(home);
  await page.getByRole('link', { name: 'Trả hàng nhập', exact: true }).click();
  await page.getByRole('button', { name: /PN000456/ }).click();
  await expect(page.getByText('NCC Thử', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Thêm nhà cung cấp' })).toHaveCount(0);
  const lookup = page.getByRole('searchbox', { name: 'Tìm hàng trong phiếu gốc' });
  await expect(lookup).toBeVisible();
  await page.getByRole('link', { name: 'Quay lại', exact: true }).press('F3');
  await expect(lookup).toBeFocused();
  await page.getByRole('button', { name: /Hàng đang trả.*H-456/ }).click();
  await page.getByRole('spinbutton', { name: 'Số lượng trả H-456' }).fill('3');
  await page.getByRole('button', { name: 'Lưu tạm', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('vượt lượng còn trả');
  expect(writes).toHaveLength(0);
  await page.getByRole('spinbutton', { name: 'Số lượng trả H-456' }).fill('2');
  await page.getByRole('button', { name: 'Lưu tạm', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Chi tiết phiếu trả' })).toContainText('THN000123');
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({ receiptId: sourceId, lines: [{ receiptLineId: lineId, quantity: 2 }] });
  expect(writes[0]).not.toHaveProperty('supplierId');
  expect(writes[0]).not.toHaveProperty('totalMinor');
});


test('retries an uncertain completion with the same key and prints a posted return without another write', async ({ page }) => {
  await mock(page);
  const writes: unknown[] = [];
  let posted = false;
  const active = () => posted ? { ...summary, status: 'RETURNED', totalMinor: '33333', version: 2, canEdit: false,
    canCancel: false, canComplete: false, completedAt: '2026-12-17T09:30:00Z' } : summary;
  await page.route('**/api/v1/purchase-returns?*', route => route.fulfill({ json: {
    items: [active()], total: 1, page: 1, pageSize: 20, completedTotalMinor: posted ? '33333' : '0',
  } }));
  await page.route('**/api/v1/purchase-returns/' + returnId, route => route.fulfill({ json: {
    ...active(), lines: [{ ...source.lines[0], id: 'return-line', receiptLineId: lineId,
      quantity: 1, quantityBase: 3, netMinor: posted ? '33333' : null, note: '' }],
  } }));
  await page.route('**/api/v1/purchase-returns/' + returnId + '/preview', route => route.fulfill({ json: {
    id: returnId, version: 1, totalMinor: '33333', debtDeltaMinor: '-33333',
    lines: [{ id: 'return-line', receiptLineId: lineId, quantityBase: 3, netMinor: '33333' }],
  } }));
  await page.route('**/api/v1/purchase-returns/' + returnId + '/post', route => {
    writes.push(route.request().postDataJSON());
    posted = true;
    if (writes.length === 1) return route.abort();
    return route.fulfill({ json: active() });
  });
  await page.goto(home);
  await page.getByRole('button', { name: 'THN000123', exact: true }).click();
  await page.getByRole('button', { name: 'Hoàn thành', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Hoàn thành THN000123' });
  await expect(confirm.getByText('Biến động công nợ')).toBeVisible();
  await confirm.getByRole('button', { name: 'Xác nhận trả hàng', exact: true }).click();
  await expect(confirm.getByRole('alert')).toContainText('Chưa nhận được kết quả');
  await confirm.getByRole('button', { name: 'Kiểm tra lại yêu cầu' }).click();
  await expect(confirm).toHaveCount(0);
  expect(writes).toHaveLength(2);
  expect(writes[0]).toEqual(writes[1]);
  await page.getByRole('button', { name: 'In', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'In phiếu THN000123' })).toContainText('PN000456');
  expect(writes).toHaveLength(2);
});

test('new posted returns wait for the stored PDF instead of printing live data', async ({ page }) => {
  await mock(page);
  let ready = false;
  await page.route('**/api/v1/purchase-returns/' + returnId, route => route.fulfill({ json: {
    ...summary, status: 'RETURNED', documentStatus: ready ? 'READY' : 'PENDING', lines: [],
  } }));
  await page.goto(home + '?return=' + returnId);
  const detail = page.getByRole('region', { name: 'Chi tiết phiếu trả' });
  await expect(detail.getByText('Đang tạo PDF…')).toBeVisible();
  await expect(detail.getByRole('button', { name: 'In phiếu trả', exact: true })).toHaveCount(0);
  ready = true;
  await expect(detail.getByRole('link', { name: 'Mở PDF', exact: true }))
    .toHaveAttribute('href', '/api/v1/purchase-returns/' + returnId + '/pdf');
});

test('PDF polling keeps a note draft on 503 and hides the return when access is revoked', async ({ page }) => {
  await mock(page);
  let status = 200;
  await page.route('**/api/v1/purchase-returns/' + returnId, route => route.fulfill({
    status, json: status === 200 ? {
      ...summary, status: 'RETURNED', documentStatus: 'PENDING', canEditNote: true,
      canEdit: false, canComplete: false, lines: [],
    } : { detail: status === 503 ? 'Lỗi tải phiếu' : 'Không có quyền' },
  }));
  await page.goto(home + '?return=' + returnId);
  const note = page.getByRole('textbox', { name: 'Ghi chú phiếu' });
  await note.fill('Ghi chú chưa lưu');
  status = 503;
  await expect(page.getByText('Lỗi tải phiếu')).toBeVisible({ timeout: 8000 });
  await expect(note).toHaveValue('Ghi chú chưa lưu');
  status = 403;
  await expect(page.getByText('Không có quyền')).toBeVisible({ timeout: 8000 });
  await expect(note).toHaveCount(0);
  const details = page.getByRole('region', { name: 'Chi tiết phiếu trả' });
  status = 503;
  await details.getByRole('button', { name: 'Thử lại' }).click();
  await expect(details.getByText('Lỗi tải phiếu')).toBeVisible();
  await expect(details.getByRole('heading', { name: summary.code })).toHaveCount(0);
});

test('RET-AC15/30 displays source prices read-only, toggles images and sorts only presentation at 390, 768 and 1440', async ({ page }) => {
  const writes = await mock(page);
  const second = { ...source.lines[0]!, id: '176b4219-a3e5-4c38-8abe-56d443d085ea', sku: 'A-100', name: 'Alpha',
    originalUnitPriceMinor: '60000.000000', unitPriceMinor: '50000.000000', remainingQuantityBase: 6 };
  const first = { ...source.lines[0]!, name: 'Zulu', originalUnitPriceMinor: '40000.000000',
    primaryImageId: '236b4219-a3e5-4c38-8abe-56d443d085ea' };
  await page.route('**/api/v1/purchase-return-sources/' + sourceId, route => route.fulfill({json:{...source,lines:[first,second]}}));
  await page.route('**/api/v1/product-images/*', route => route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>'}));
  await page.goto(home + '/new?receipt=' + sourceId);
  await page.getByRole('button', {name:/Zulu.*H-456/}).click();
  const lookup = page.getByRole('searchbox', {name:'Tìm hàng trong phiếu gốc'});
  await lookup.fill('A-100');
  await page.getByRole('button', {name:/Alpha.*A-100/}).click();
  await page.getByRole('spinbutton',{name:'Số lượng trả H-456'}).fill('2');
  const region=page.getByRole('region',{name:'Dòng hàng trong phiếu trả'});
  const sort=page.getByRole('combobox',{name:'Sắp xếp dòng'});
  const images=page.getByRole('switch',{name:'Ảnh hàng hóa'});
  const codes=region.locator('tbody tr .receipt-entry-sku');
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:900});
    // At narrow widths receipt-entry renders cards with each cell's explicit label.
    const beforePrice = region.locator('td[data-label="Giá nhập"]');
    const returnPrice = region.locator('td[data-label="Giá trả lại"]');
    await expect(beforePrice.first()).toBeVisible();
    await expect(returnPrice.first()).toBeVisible();
    if (width === 390) {
      expect(await beforePrice.first().evaluate(el=>getComputedStyle(el,'::before').content)).toContain('Giá nhập');
      expect(await returnPrice.first().evaluate(el=>getComputedStyle(el,'::before').content)).toContain('Giá trả lại');
    }
    await expect(region.locator('tbody tr').filter({hasText:'H-456'})).toContainText('40.000');
    await expect(region.locator('tbody tr').filter({hasText:'H-456'})).toContainText('33.333,333333');
    await expect(region.locator('tbody tr').filter({hasText:'A-100'})).toContainText('60.000');
    await expect(region.locator('tbody tr').filter({hasText:'A-100'})).toContainText('50.000');
    await expect(region.locator('td[data-label="Giá nhập"] input,td[data-label="Giá trả lại"] input')).toHaveCount(0);
    await page.getByRole('button',{name:'Tùy chọn hiển thị'}).click();await images.check(); await expect(region.locator('img')).toHaveCount(1);
    await images.uncheck();await expect(region.locator('img')).toHaveCount(0);
    for(const [value,expected] of [['sku-asc',['A-100','H-456']],['name-desc',['H-456','A-100']],['qty-asc',['A-100','H-456']],['qty-desc',['H-456','A-100']],['original',['H-456','A-100']]] as const){
      await sort.selectOption(value);await expect(codes).toHaveText([...expected]);
    }
    await page.keyboard.press('Escape');
    await expect(page.getByRole('spinbutton',{name:'Số lượng trả H-456'})).toHaveValue('2');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
  }
  await page.getByRole('button',{name:'Tùy chọn hiển thị'}).click();
  await sort.selectOption('sku-asc');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Lưu tạm',exact:true}).click();
  await expect(page.getByRole('region',{name:'Chi tiết phiếu trả'})).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({receiptId:sourceId,lines:[{receiptLineId:lineId,quantity:2,note:''},{receiptLineId:second.id,quantity:1,note:''}]});
});

// RET-AC06: submit an advanced search while the quick-field navigation is pending.
test('RET-AC06 preserves all six search fields when submitting during quick search', async ({page}) => {
  await mock(page);
  await page.goto(home);
  await expect(page.getByRole('button',{name:'THN000123',exact:true})).toBeVisible();
  await page.clock.install();
  await page.getByRole('button',{name:'Tìm nâng cao',exact:true}).click();
  await page.getByRole('button',{name:'Mở rộng',exact:true}).click();
  const fields = {source:'PN000456',product:'H-456',supplier:'NCC Thử',note:'Nháp thử',lineNote:'Dòng thử'};
  for (const [name,value] of Object.entries(fields)) await page.locator('input[name="'+name+'"]').fill(value);
  await page.getByLabel('Theo mã phiếu trả',{exact:true}).fill('THN000123');
  await page.getByRole('searchbox',{name:'Tìm theo mã phiếu trả'}).fill('THN000123');
  const matches = (url:URL) => url.searchParams.get('q') === 'THN000123' &&
    Object.entries(fields).every(([key,value])=>url.searchParams.get(key)===value);
  const request = page.waitForRequest(req=>req.url().includes('/api/v1/purchase-returns?') && matches(new URL(req.url())));
  await page.getByRole('button',{name:'Tìm kiếm',exact:true}).click();
  await request;
  await page.clock.runFor(300);
  await expect(page).toHaveURL(matches);
  await page.getByRole('button',{name:'Tìm nâng cao',exact:true}).click();
  for(const [name,value] of Object.entries(fields)) await expect(page.locator('input[name="'+name+'"]')).toHaveValue(value);
});

test('169.6 RET-AC15 quotes server line and total before saving; hides stale values at 390/768/1440', async ({page})=>{
  const writes=await mock(page);
  const quoted=page.locator('.receipt-entry-money[data-total] dd');
  const amounts=page.locator('td[data-label="Thành tiền"]');
  let hold=false, release:()=>void=()=>{}, failOnce=false;
  const calls:number[]=[];
  await page.route('**/api/v1/purchase-return-sources/'+sourceId+'/preview',async route=>{
    const body=route.request().postDataJSON() as {lines:{receiptLineId:string;quantity:number}[]};
    expect(body.lines).toHaveLength(1);expect(body.lines[0]!.receiptLineId).toBe(lineId);
    const quantity=body.lines[0]!.quantity;calls.push(quantity);
    if(hold){hold=false;await new Promise<void>(resolve=>{release=resolve;});}
    if(failOnce){failOnce=false;await route.fulfill({status:503,json:{detail:'Không tải được giá thử'}});return;}
    // Deliberately use the exact server fixture values, not a browser unit-price calculation.
    const netMinor=quantity===1?'33333':'66667';
    await route.fulfill({json:{totalMinor:netMinor,lines:[{receiptLineId:lineId,netMinor}]}});
  });
  await page.goto(home+'/new?receipt='+sourceId);
  await page.getByRole('button',{name:/Hàng đang trả.*H-456/}).click();
  await expect(quoted).toHaveText('33.333 ₫');await expect(amounts).toHaveText('33.333 ₫');
  const qty=page.getByRole('spinbutton',{name:'Số lượng trả H-456'});
  hold=true;
  const requested=page.waitForRequest(r=>r.url().endsWith('/preview'));
  await qty.fill('2');await requested;
  await expect(quoted).toHaveText('—');await expect(amounts).toHaveText('—');
  await expect(page.getByText('Đang tính thành tiền dự kiến…')).toBeVisible();
  await expect.poll(()=>calls.at(-1)).toBe(2);
  release();
  await expect(quoted).toHaveText('66.667 ₫');await expect(amounts).toHaveText('66.667 ₫');
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:900});
    await expect(quoted).toBeVisible();await expect(amounts).toBeVisible();
    if(width===390)expect(await amounts.evaluate(el=>getComputedStyle(el,'::before').content)).toContain('Thành tiền');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
  }
  await qty.fill('3');await expect(quoted).toHaveText('—');await expect(amounts).toHaveText('—');
  failOnce=true;
  await qty.fill('1');await expect(page.getByText('Không tải được giá thử')).toBeVisible();
  await expect(quoted).toHaveText('—');await expect(amounts).toHaveText('—');
  await page.getByRole('button',{name:'Tính lại thành tiền'}).click();
  await expect(quoted).toHaveText('33.333 ₫');
  expect(writes).toEqual([]);
});

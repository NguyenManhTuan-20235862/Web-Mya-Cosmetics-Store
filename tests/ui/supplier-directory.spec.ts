import { pickDateRange } from './filter-date.js';
import { expect, test, type Page } from '@playwright/test';

const legacy = { id: 'legacy', name: 'Mỹ phẩm B', code: null, version: 1, groupId: null, groupName: null, createdAt: null };
const sample = { ...legacy, id: 'new', name: 'Mỹ phẩm A', code: 'NCC000001', phone: '000000102', notes: 'Đối tác ưu tiên' };
const group = { id: 'group-1', name: 'Chăm sóc da' };

async function setup(page: Page, role: 'ADMIN' | 'STAFF' = 'ADMIN', permissions = ['supplier.view']) {
  const rows = [sample, legacy].map(row => ({ ...row }));
  const groups = [group];
  const writes: { method: string; body: Record<string, unknown> }[] = [];
  const searches: URLSearchParams[] = [];
  const savedColumns = role === 'ADMIN' ? ['code', 'name', 'groupName', 'phone', 'createdAt'] : ['code', 'name', 'groupName', 'createdAt'];
  let preferred = savedColumns;
  await page.route('**/api/v1/supplier-list-columns', route => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON();
      preferred = body.columns.length ? body.columns : savedColumns;
    }
    return route.fulfill({ json: { columns: preferred } });
  });
  let loseReply = false;
  let listError = false;
  const accepted = new Map<string, typeof sample>();
  await page.route('**/api/v1/supplier-administrative-areas*', route => route.fulfill({ json: { catalogVersion: 'test',
    items: new URL(route.request().url()).searchParams.has('provinceCode') ? [] : [{code:'01',name:'Thành phố Hà Nội'}] } }));
  await page.route('**/api/v1/catalog-settings/**', route => route.fulfill({ json: [] }));
  await page.route('**/api/v1/units', route => route.fulfill({ json: [] }));
  await page.route('**/api/v1/product-attributes', route => route.fulfill({ json: [] }));
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'], id: 's41', role, permissions, displayName: 'Kiểm thử' } }));
  await page.route(/\/api\/v1\/supplier(s|-groups)(\/|\?|$)/, async route => {
    const request = route.request();
    const url = new URL(request.url());
    const params = url.searchParams;
    const method = request.method();
    const id = url.pathname.split('/')[4];
    const present = (row: (typeof rows)[number]) => role === 'ADMIN' ? row : {
      id: row.id, name: row.name, code: row.code, groupId: row.groupId,
      groupName: row.groupName, createdAt: row.createdAt, version: row.version,
    };
    if (url.pathname.endsWith('/supplier-groups')) {
      if (method === 'GET') return route.fulfill({ json: groups });
      const body = request.postDataJSON();
      writes.push({ method, body });
      const added = { id: 'group-2', name: body.name };
      groups.push(added);
      return route.fulfill({ status: 201, json: added });
    }
    if (id && method === 'GET') return route.fulfill({ json: present(rows.find(row => row.id === id)!) });
    if (method === 'GET') {
      searches.push(params);
      if (listError) return route.fulfill({ status: 503, json: { detail: 'Tạm gián đoạn' } });
      const q = params.get('q')?.toLowerCase() ?? '';
      const notes = params.get('notes')?.toLowerCase() ?? '';
      const groupId = params.get('groupId');
      const pageNumber = Number(params.get('page') ?? 1);
      const pageSize = Number(params.get('pageSize') ?? 20);
      const found = rows.filter(row => (!groupId || row.groupId === groupId) &&
        [row.name, row.code, role === 'ADMIN' && 'phone' in row ? row.phone : ''].some(value => (value ?? '').toLowerCase().includes(q)) &&
        ('notes' in row ? row.notes ?? '' : '').toLowerCase().includes(notes));
      return route.fulfill({ json: { items: found.slice((pageNumber - 1) * pageSize, pageNumber * pageSize).map(present),
        total: found.length, page: pageNumber, pageSize } });
    }
    const body = request.postDataJSON();
    writes.push({ method, body });
    if (method === 'PATCH') {
      const existing = rows.find(row => row.id === id)!;
      if (existing.version !== body.expectedVersion) return route.fulfill({ status: 409, json: { code: 'SUPPLIER_CHANGED', detail: 'Nhà cung cấp đã được cập nhật' } });
      Object.assign(existing, body, { version: existing.version + 1 });
      return route.fulfill({ json: existing });
    }
    const prior = accepted.get(body.requestId);
    if (prior) return route.fulfill({ status: 201, json: prior });
    if (rows.some(row => row.name === body.name)) return route.fulfill({ status: 409, json: { code: 'SUPPLIER_DUPLICATE', detail: 'Tên nhà cung cấp đã tồn tại' } });
    const created = { ...sample, id: 'created', code: 'NCC000002', phone: null, notes: null, ...body };
    accepted.set(body.requestId, created);
    rows.unshift(created);
    if (loseReply) { loseReply = false; return route.abort(); }
    return route.fulfill({ status: 201, json: created });
  });
  return { rows, groups, writes, searches, loseNextReply: () => { loseReply = true; },
    listError: (value: boolean) => { listError = value; } };
}

const add = (page: Page) => page.getByRole('button', { name: 'Nhà cung cấp', exact: true });
const edit = (page: Page) => page.getByRole('button', { name: 'Chỉnh sửa', exact: true });
const supplier = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('opens from Mua hàng, searches and paginates server-side, and opens only one profile', async ({ page }) => {
  const ctx = await setup(page);
  ctx.rows.push(...Array.from({ length: 21 }, (_, i) => ({ ...legacy, id: 'x-' + i, name: 'NCC thử ' + (i + 1) })));
  await page.goto('/settings/goods');
  await page.getByRole('button', { name: 'Mua hàng', exact: true }).click();
  await page.getByRole('link', { name: 'Nhà cung cấp', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nhà cung cấp', exact: true })).toBeVisible();
  await expect(page.getByLabel('Hiển thị số dòng mỗi trang')).toHaveValue('20');
  await supplier(page, 'Mỹ phẩm A').click();
  await expect(page.getByRole('tab', { name: 'Thông tin' })).toBeVisible();
  await page.getByRole('tab', { name: 'Lịch sử nhập/trả hàng' }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Nợ cần trả nhà cung cấp' })).toBeFocused();
  await expect(page.getByRole('tabpanel')).toContainText('Chưa');
  await supplier(page, 'Mỹ phẩm B').click();
  await expect(supplier(page, 'Mỹ phẩm A')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('tabpanel')).toContainText('Chưa đối soát');
  await page.getByRole('button', { name: 'Trang sau' }).click();
  await expect(supplier(page, 'NCC thử 21')).toBeVisible();
  expect(ctx.searches.at(-1)?.get('page')).toBe('2');
  await page.getByRole('searchbox').fill('000000102');
  await expect(supplier(page, 'Mỹ phẩm A')).toBeVisible();
  await expect(supplier(page, 'Mỹ phẩm B')).toHaveCount(0);
  expect(ctx.searches.at(-1)?.get('page')).toBe('1');
  await page.getByRole('searchbox').clear();
  await page.getByRole('button', { name: 'Tìm nâng cao' }).click();
  await page.getByLabel('Theo ghi chú').fill('ưu tiên');
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect(supplier(page, 'Mỹ phẩm B')).toHaveCount(0);
  expect(ctx.searches.at(-1)?.get('notes')).toBe('ưu tiên');
});

test('admin creates after validation and duplicate rejection; invoice edit keeps immutable fields and uses version', async ({ page }) => {
  const { writes } = await setup(page);
  await page.goto('/purchase/suppliers');
  await add(page).click();
  const modal = page.getByRole('dialog', { name: 'Tạo nhà cung cấp' });
  await expect(modal.getByLabel('Mã nhà cung cấp')).toHaveValue('Tự động');
  await expect(modal.getByLabel('Mã nhà cung cấp')).not.toBeEditable();
  await modal.getByLabel('Tên nhà cung cấp').fill('Mỹ phẩm A');
  await modal.getByLabel('Điện thoại').fill('sai');
  await modal.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(modal.getByLabel('Điện thoại')).toHaveAttribute('aria-invalid', 'true');
  expect(writes).toHaveLength(0);
  await modal.getByLabel('Điện thoại').fill('0000123');
  await modal.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(modal.getByRole('alert')).toContainText('đã tồn tại');
  await page.keyboard.press('Escape');
  await expect(modal.getByRole('button', { name: 'Tiếp tục chỉnh' })).toBeFocused();
  await modal.getByRole('button', { name: 'Tiếp tục chỉnh' }).click();
  await modal.getByLabel('Tên nhà cung cấp').fill('  Nhà   mới  ');
  await modal.locator('form').evaluate(form => {
    for (let i = 0; i < 2; i++) form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
  });
  await expect(modal).toHaveCount(0);
  expect(writes).toHaveLength(2);
  expect(writes[1]?.body).toMatchObject({ name: 'Nhà mới', phone: '0000123' });
  expect(writes[1]?.body).not.toHaveProperty('code');
  await supplier(page, 'Nhà mới').click();
  await page.getByRole('button', { name: 'Thêm thông tin xuất hóa đơn' }).click();
  const editor = page.getByRole('dialog', { name: 'Sửa nhà cung cấp' });
  await expect(editor.getByLabel('Tên công ty')).toBeFocused();
  await editor.getByLabel('Mã số thuế').fill('0000102');
  await editor.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(editor).toHaveCount(0);
  await expect(page.getByText('0000102', { exact: true })).toBeVisible();
  expect(writes.at(-1)).toEqual({ method: 'PATCH', body: { expectedVersion: 1, taxCode: '0000102' } });
});

test('retains draft across nested group creation and filters by assigned group', async ({ page }) => {
  const { writes } = await setup(page);
  await page.goto('/purchase/suppliers');
  await add(page).click();
  const modal = page.getByRole('dialog', { name: 'Tạo nhà cung cấp' });
  await modal.getByLabel('Tên nhà cung cấp').fill('NCC theo nhóm');
  await modal.getByRole('button', { name: 'Tạo mới nhóm nhà cung cấp' }).click();
  const groupDialog = page.getByRole('dialog', { name: 'Tạo nhóm nhà cung cấp' });
  await groupDialog.getByLabel('Tên nhóm nhà cung cấp').fill('Nhóm mới');
  await groupDialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(modal.getByLabel('Tên nhà cung cấp')).toHaveValue('NCC theo nhóm');
  await expect(modal.getByLabel('Nhóm nhà cung cấp', { exact: true })).toHaveValue('group-2');
  await modal.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(modal).toHaveCount(0);
  expect(writes.at(-1)?.body).toMatchObject({ groupId: 'group-2' });
  await page.getByRole('combobox', { name: 'Nhóm nhà cung cấp' }).selectOption('group-2');
  await expect(supplier(page, 'NCC theo nhóm')).toBeVisible();
  await expect(supplier(page, 'Mỹ phẩm A')).toHaveCount(0);
});

test('retries an uncertain create using the same payload, and rejects a stale edit without losing text', async ({ page }) => {
  const ctx = await setup(page);
  await page.goto('/purchase/suppliers');
  await add(page).click();
  const create = page.getByRole('dialog', { name: 'Tạo nhà cung cấp' });
  await create.getByLabel('Tên nhà cung cấp').fill('Có thể đã lưu');
  ctx.loseNextReply();
  await create.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(create.getByRole('alert')).toContainText('Chưa xác nhận');
  await expect(create.getByLabel('Tên nhà cung cấp')).not.toBeEditable();
  await create.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(create).toHaveCount(0);
  expect(ctx.writes[0]).toEqual(ctx.writes[1]);
  await supplier(page, 'Mỹ phẩm A').click();
  await edit(page).click();
  const editor = page.getByRole('dialog', { name: 'Sửa nhà cung cấp' });
  await editor.getByLabel('Tên nhà cung cấp').fill('Tên tôi nhập');
  ctx.rows.find(row => row.id === 'new')!.version = 4;
  await editor.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(editor.getByRole('alert')).toContainText('đã được cập nhật');
  await expect(editor.getByLabel('Tên nhà cung cấp')).toHaveValue('Tên tôi nhập');
  await expect(editor.getByRole('button', { name: 'Lưu', exact: true })).toBeDisabled();
});

test('staff with view can only see basic data; without view the route never loads supplier data', async ({ page }) => {
  const ctx = await setup(page, 'STAFF');
  await page.goto('/purchase/suppliers');
  await supplier(page, 'Mỹ phẩm A').click();
  await expect(page.getByText('000000102', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('columnheader', { name: 'Điện thoại' })).toHaveCount(0);
  await expect(add(page)).toHaveCount(0);
  await expect(edit(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tìm nâng cao' })).toHaveCount(0);
  expect(ctx.writes).toHaveLength(0);
  const forbidden = await setup(page, 'STAFF', []);
  await page.goto('/purchase/suppliers');
  await expect(page).toHaveURL(/\/$/);
  expect(forbidden.searches).toHaveLength(0);
});

for (const width of [390, 768, 1440]) {
  test('empty and retryable list fit a ' + width + 'px screen', async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    const ctx = await setup(page);
    ctx.listError(true);
    await page.goto('/purchase/suppliers');
    if (width === 390) {
      const menu = page.getByRole('button', { name: 'Menu', exact: true });
      await menu.press('Enter');
      const purchase = page.getByRole('button', { name: 'Mua hàng', exact: true });
      await purchase.press('Enter');
      await expect(page.getByRole('link', { name: 'Nhà cung cấp', exact: true })).toHaveAttribute('aria-current', 'page');
      await purchase.press('Escape');
      await expect(purchase).toBeFocused();
      await expect(purchase).toHaveAttribute('aria-expanded', 'false');
      await purchase.press('Escape');
      await expect(menu).toBeFocused();
    }
    await expect(page.getByRole('alert')).toContainText('Tạm gián đoạn');
    ctx.listError(false);
    await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
    await expect(supplier(page, 'Mỹ phẩm A')).toBeVisible();
    expect(await page.locator('html').evaluate(node => node.scrollWidth)).toBe(width);
    await page.getByRole('searchbox').fill('no-match');
    await expect(page.getByText('Không tìm thấy nhà cung cấp phù hợp.')).toBeVisible();
  });
}

test('keeps selection through pages and page sizes, resets it on filters, and downloads the proper scope', async ({ page }) => {
  const ctx = await setup(page);
  ctx.rows.push(...Array.from({ length: 22 }, (_, i) => ({ ...legacy, id: 'scope-' + i, name: 'NCC lựa chọn ' + i })));
  const exports: unknown[] = [];
  await page.route('**/api/v1/suppliers/export', route => {
    exports.push(route.request().postDataJSON());
    return route.fulfill({ status: 200, contentType: 'text/csv',
      headers: { 'content-disposition': 'attachment; filename="NhaCungCap_20261217-1655.csv"' }, body: '"Mã"\n"NCC000001"' });
  });
  await page.goto('/purchase/suppliers');
  await page.getByRole('checkbox', { name: 'Chọn Mỹ phẩm A', exact: true }).check();
  await page.getByRole('button', { name: 'Trang sau' }).click();
  await page.getByRole('checkbox', { name: 'Chọn NCC lựa chọn 21', exact: true }).check();
  await page.getByLabel('Số dòng mỗi trang').selectOption('50');
  await expect(page.getByText('Đã chọn 2 nhà cung cấp')).toBeVisible();
  const download = async () => {
    await page.getByRole('button', { name: 'Xuất file' }).click();
    const dialog = page.getByRole('dialog', { name: 'Xuất danh sách nhà cung cấp' });
    await dialog.getByLabel('Định dạng').selectOption('csv');
    const file = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Tải xuống' }).click();
    expect((await file).suggestedFilename()).toBe('NhaCungCap_20261217-1655.csv');
    await expect(dialog).toHaveCount(0);
  };
  await download();
  expect(exports[0]).toMatchObject({ format: 'csv', scope: 'selected', ids: ['new', 'scope-21'] });
  await page.getByRole('searchbox').fill('Mỹ phẩm');
  await expect(supplier(page, 'NCC lựa chọn 21')).toHaveCount(0);
  await expect(page.getByText('Đã chọn 2 nhà cung cấp')).toHaveCount(0);
  await download();
  expect(exports[1]).toEqual({ format: 'csv', scope: 'filtered', filters: { q: 'Mỹ phẩm' } });
});

test('saves column order, reloads it, and restores defaults', async ({ page }) => {
  await setup(page);
  await page.goto('/purchase/suppliers');
  const button = page.getByRole('button', { name: 'Cấu hình cột' });
  await button.click();
  const dialog = page.getByRole('dialog', { name: 'Cấu hình cột nhà cung cấp' });
  await dialog.getByRole('checkbox', { name: 'Tên nhà cung cấp', exact: true }).uncheck();
  await dialog.getByRole('checkbox', { name: 'Email', exact: true }).check();
  await dialog.getByRole('button', { name: 'Đổi thứ tự cột' }).click();
  await dialog.getByRole('button', { name: 'Đưa lên: Email' }).click();
  await dialog.getByRole('button', { name: 'Lưu cột' }).click();
  await expect(page.getByRole('columnheader').filter({ hasText: 'Email' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('columnheader').filter({ hasText: 'Email' })).toBeVisible();
  const headers = await page.getByRole('columnheader').allTextContents();
  expect(headers.slice(1)).toEqual(['Mã nhà cung cấp', 'Nhóm nhà cung cấp', 'Điện thoại', 'Email', 'Ngày tạo']);
  await supplier(page, 'Xem hồ sơ Mỹ phẩm A').click();
  await expect(page.getByRole('tabpanel')).toContainText('Mỹ phẩm A');
  await button.click();
  await dialog.getByRole('button', { name: 'Khôi phục mặc định' }).click();
  await expect(page.getByRole('columnheader', { name: 'Tên nhà cung cấp', exact: true })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Email', exact: true })).toHaveCount(0);
});


test('SUP debt confirmation and DEC-PND-002 reference refund; cancel never records money',async({page})=>{
 await setup(page);
 await page.route('**/api/v1/session',route=>route.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'s41',role:'ADMIN',permissions:[],displayName:'Kiểm thử',cashbookWorkspace:true}}));
 let balance='100';
 const writes:Record<string,unknown>[]=[];
 const fund='00000000-0000-4000-8000-000000000021';
 const ret='00000000-0000-4000-8000-000000000022';
 await page.route('**/api/v1/supplier-finance*',route=>route.fulfill({json:{items:[{id:sample.id,grossVnd:'100',netVnd:'100',debtVnd:balance}],totals:{grossVnd:'100',netVnd:'100',debtVnd:balance},openingVerified:false}}));
 await page.route('**/api/v1/suppliers/new/debt*',route=>{
  if(route.request().method()==='POST'){
   const body=route.request().postDataJSON();writes.push(body);
   balance=body.kind==='PAYMENT'?String(BigInt(balance)-BigInt(body.amountVnd)):String(BigInt(balance)+BigInt(body.amountVnd));
   return route.fulfill({json:{id:'op',code:'NCD1',balanceVnd:balance,cashEntryId:'cash'}});
  }
  return route.fulfill({json:{debtVnd:balance,grossVnd:'100',netVnd:'100',openingVerified:false,legacyUnverified:false,items:[],hasNext:false,
   funds:[{id:fund,name:'Ngân hàng thử',kind:'BANK'}],refundSources:[{id:ret,code:'THN1',remainingVnd:'100'}]}});
 });
 await page.goto('/purchase/suppliers');
 await supplier(page,'Mỹ phẩm A').click();
 await page.getByRole('tab',{name:'Nợ cần trả nhà cung cấp'}).click();
 await expect(page.getByRole('region',{name:'Sổ công nợ nhà cung cấp'})).toContainText('Nợ cần trả100');
 await page.getByRole('button',{name:'Thanh toán',exact:true}).click();
 let form=page.getByRole('dialog',{name:'Thanh toán'});
 await form.getByLabel('Số tiền (₫)').fill('101');await form.getByLabel('Quỹ thanh toán').selectOption(fund);
 await form.getByLabel('Lý do / ghi chú').fill('Kiểm thử');
 await expect(form.getByRole('button',{name:'Xác nhận'})).toBeDisabled();
 await form.getByLabel('Số tiền (₫)').fill('30');
 await expect(form.getByRole('button',{name:'Xác nhận'})).toBeEnabled();
 await form.getByRole('button',{name:'Bỏ qua'}).click();expect(writes).toHaveLength(0);
 await page.getByRole('button',{name:'Thanh toán',exact:true}).click();form=page.getByRole('dialog',{name:'Thanh toán'});
 await form.getByLabel('Số tiền (₫)').fill('30');await form.getByLabel('Quỹ thanh toán').selectOption(fund);await form.getByLabel('Lý do / ghi chú').fill('Kiểm thử');
 await form.getByRole('button',{name:'Xác nhận'}).click();await expect(form).toHaveCount(0);
 expect(writes).toMatchObject([{kind:'PAYMENT',accountId:fund,amountVnd:'30',expectedDebtVnd:'100',confirmed:true}]);
 balance='-25';
 await page.getByRole('tab',{name:'Thông tin'}).click();await page.getByRole('tab',{name:'Nợ cần trả nhà cung cấp'}).click();
 await expect(page.getByRole('region',{name:'Sổ công nợ nhà cung cấp'})).toContainText('-25');
 await page.getByRole('button',{name:'Nhận tiền NCC hoàn'}).click();form=page.getByRole('dialog',{name:'Nhận tiền NCC hoàn'});
 await form.getByLabel('Số tiền (₫)').fill('25');await form.getByLabel('Quỹ thanh toán').selectOption(fund);await form.getByLabel('Lý do / ghi chú').fill('NCC hoàn');
 await expect(form.getByRole('button',{name:'Xác nhận'})).toBeDisabled();await form.getByLabel('Phiếu trả tham chiếu').selectOption(ret);
 await form.getByRole('button',{name:'Xác nhận'}).click();await expect(form).toHaveCount(0);
 expect(writes[1]).toMatchObject({kind:'REFUND',purchaseReturnId:ret,accountId:fund,amountVnd:'25',expectedDebtVnd:'-25'});
});


test('151.4 supplier source repayment must be voided with reason and confirmation, legacy receipt payment is not voidable',async({page})=>{
 await setup(page);
 await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:'s41',role:'ADMIN',permissions:[],displayName:'Admin',cashbookWorkspace:true}}));
 await page.route('**/api/v1/supplier-finance*',r=>r.fulfill({json:{items:[],totals:{grossVnd:'100',netVnd:'100',debtVnd:'50'},openingVerified:false}}));
 const payments=[{id:'op1',kind:'PAYMENT',sourceId:'op1',sourceCode:'NCD1',cashEntryId:'PC1',amountVnd:'-30',balanceVnd:'50',postedAt:new Date().toISOString(),reason:'Thử',actorId:'Admin',voidable:true,cancelled:false},
  {id:'op2',kind:'PAYMENT',sourceId:'receipt2',sourceCode:'PN1',cashEntryId:'PC2',amountVnd:'-20',balanceVnd:'80',postedAt:new Date().toISOString(),reason:null,actorId:'Admin',voidable:false,cancelled:false}];
 const writes:Record<string,unknown>[]=[];
 await page.route('**/api/v1/suppliers/new/debt*',r=>r.fulfill({json:{debtVnd:payments[0]!.cancelled?'80':'50',grossVnd:'100',netVnd:'100',openingVerified:false,legacyUnverified:false,items:payments,hasNext:false,funds:[],refundSources:[]}}));
 await page.route('**/api/v1/suppliers/new/debt/op1/void',r=>{writes.push(r.request().postDataJSON());payments[0]!.cancelled=true;payments[0]!.voidable=false;return r.fulfill({json:{id:'reverse',code:'PT1',amountVnd:'30',accountId:'bank'}});});
 await page.goto('/purchase/suppliers');await supplier(page,'Mỹ phẩm A').click();await page.getByRole('tab',{name:'Nợ cần trả nhà cung cấp'}).click();
 const action=page.getByRole('button',{name:'Hủy thanh toán',exact:true});
 await expect(action).toHaveCount(1);await action.click();
 const dialog=page.getByRole('dialog',{name:'Hủy chứng từ trả nợ'});
 await expect(dialog.getByRole('button',{name:'Xác nhận hủy'})).toBeDisabled();
 await dialog.getByLabel('Lý do hủy').fill('Ghi nhầm');await dialog.getByRole('button',{name:'Xác nhận hủy'}).click();
 await expect(dialog).toHaveCount(0);await expect(page.getByText('Đã hủy',{exact:true})).toBeVisible();
 expect(writes).toMatchObject([{reason:'Ghi nhầm',confirmed:true}]);
});

test('filter panel toggles, advanced search closes with Escape, and the header row stays while rows scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const ctx = await setup(page);
  ctx.rows.push(...Array.from({ length: 18 }, (_, i) => ({ ...legacy, id: 'row-' + i, name: 'NCC cuộn ' + i })));
  await page.goto('/purchase/suppliers');
  const filter = page.getByRole('button', { name: /^(Ẩn|Hiện) bộ lọc$/u });
  await expect(filter).toHaveAttribute('aria-expanded', 'true');
  await filter.click();
  await expect(page.getByRole('combobox', { name: 'Nhóm nhà cung cấp' })).toBeHidden();
  const advanced = page.getByRole('button', { name: 'Tìm nâng cao' });
  await advanced.click();
  await expect(page.getByLabel('Theo mã, tên, số điện thoại')).toBeFocused();
  await expect(page.getByLabel('Theo ghi chú')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Theo ghi chú')).toHaveCount(0);
  await expect(advanced).toBeFocused();
  const last = supplier(page, 'NCC cuộn 17');
  await last.scrollIntoViewIfNeeded();
  await expect(page.getByRole('columnheader', { name: 'Tên nhà cung cấp' })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Trang sau' })).toBeInViewport();
});

test('SUP-AC04 applies identical signed ranges to list, finance and export at 390/768/1440; Staff has no money filters',async({page})=>{
  const ctx=await setup(page);
  const listQueries:URLSearchParams[]=[],financeQueries:URLSearchParams[]=[],exports:Record<string,unknown>[]=[];
  let role:'ADMIN'|'STAFF'='ADMIN';
  await page.route('**/api/v1/supplier-list-columns', r => r.fulfill({ json: { columns: role === 'ADMIN'
    ? ['code','name','groupName','phone','createdAt','grossVnd','netVnd','debtVnd']
    : ['code','name','groupName','createdAt'] } }));
  await page.route('**/api/v1/session',r=>r.fulfill({json:{enabledModules:['goods','stocktake','sales','reports'],id:role==='ADMIN'?'s167-admin':'s167-staff',role,permissions:['supplier.view'],displayName:'Kiểm thử',cashbookWorkspace:role==='ADMIN'}}));
  const money=[{id:sample.id,grossVnd:'100',netVnd:'80',debtVnd:'-20'},{id:legacy.id,grossVnd:'50',netVnd:'50',debtVnd:'50'}];
  function matches(params:URLSearchParams){
    return money.filter(x=>[['grossMinVnd','grossVnd',1],['grossMaxVnd','grossVnd',-1],['debtMinVnd','debtVnd',1],['debtMaxVnd','debtVnd',-1]].every(([filter,key,sign])=>{
      const value=params.get(String(filter));return value===null||Number(sign)*(Number(x[key as 'grossVnd'|'debtVnd'])-Number(value))>=0;
    }));
  }
  await page.route(/\/api\/v1\/suppliers\?/u,r=>{
    const params=new URL(r.request().url()).searchParams;listQueries.push(params);
    const ids=matches(params).map(x=>x.id),items=ctx.rows.filter(x=>ids.includes(x.id));
    return r.fulfill({json:{items,total:items.length,page:Number(params.get('page')??1),pageSize:Number(params.get('pageSize')??20)}});
  });
  await page.route('**/api/v1/supplier-finance*',r=>{
    const params=new URL(r.request().url()).searchParams;financeQueries.push(params);
    const items=matches(params);return r.fulfill({json:{items,totals:Object.fromEntries((['grossVnd','netVnd','debtVnd'] as const).map(k=>[k,String(items.reduce((acc,x)=>acc+Number(x[k]),0))])),openingVerified:false}});
  });
  await page.route('**/api/v1/suppliers/export',r=>{exports.push(r.request().postDataJSON());return r.fulfill({body:'NCC\nMỹ phẩm A',headers:{'content-type':'text/csv','content-disposition':'attachment; filename=NCC.csv'}});});
  for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:900});await page.goto('/purchase/suppliers');
    await expect(supplier(page,'Mỹ phẩm A')).toBeVisible();
    if(width<1200)await page.getByRole('button',{name:/^Bộ lọc/u}).click();
    await page.getByLabel('Tổng mua từ (₫)').fill('1.000.000');
    await expect(page.getByLabel('Tổng mua từ (₫)')).toHaveValue('1.000.000');
    await page.getByLabel('Nợ hiện tại từ (₫)').pressSequentially('-1500000');
    await expect(page.getByLabel('Nợ hiện tại từ (₫)')).toHaveValue('-1.500.000');
    await page.getByLabel('Nợ hiện tại từ (₫)').press('Enter');
    await expect.poll(()=>Object.fromEntries(listQueries.at(-1)??[])).toEqual(expect.objectContaining({grossMinVnd:'1000000',debtMinVnd:'-1500000'}));
    await page.getByLabel('Tổng mua từ (₫)').fill('100');
    await page.getByLabel('Tổng mua tới (₫)').fill('99');
    await page.getByLabel('Tổng mua tới (₫)').press('Enter');
    await expect(page.getByText(/Từ không lớn hơn Tới/u)).toBeVisible();
    await page.getByLabel('Tổng mua tới (₫)').fill('100');
    await page.getByLabel('Nợ hiện tại từ (₫)').fill('-20');
    await page.getByLabel('Nợ hiện tại tới (₫)').fill('-20');
    await page.getByLabel('Nợ hiện tại tới (₫)').press('Enter');
    await expect(supplier(page,'Mỹ phẩm B')).toHaveCount(0);
    await expect(supplier(page,'Mỹ phẩm A')).toBeVisible();
    await expect(page.locator('tr.work-total')).toContainText('-20');
    await expect.poll(()=>Object.fromEntries(listQueries.at(-1)??[])).toEqual(expect.objectContaining({grossMinVnd:'100',grossMaxVnd:'100',debtMinVnd:'-20',debtMaxVnd:'-20',page:'1'}));
    await expect.poll(()=>Object.fromEntries(financeQueries.at(-1)??[])).toEqual(Object.fromEntries(listQueries.at(-1)!));
    await page.getByRole('button',{name:'Xuất file',exact:true}).click();
    const dialog=page.getByRole('dialog',{name:'Xuất danh sách nhà cung cấp'});
    const n=exports.length;await dialog.getByLabel('Định dạng').selectOption('csv');
    await dialog.getByRole('button',{name:'Tải xuống'}).click();
    await expect.poll(()=>exports.length).toBe(n+1);await expect(dialog).toHaveCount(0);
    expect(exports.at(-1)).toMatchObject({scope:'filtered',filters:{grossMinVnd:'100',grossMaxVnd:'100',debtMinVnd:'-20',debtMaxVnd:'-20'}});
    await page.getByLabel('Chọn Mỹ phẩm A').check();
    await pickDateRange(page,'Thời gian','2026-06-01','');
    await expect(page.getByText(/Đã chọn 1 nhà cung cấp/u)).toHaveCount(0);
    await expect.poll(()=>Object.fromEntries(listQueries.at(-1)??[])).toEqual(expect.objectContaining({from:'2026-06-01',page:'1'}));
    await expect.poll(()=>Object.fromEntries(financeQueries.at(-1)??[])).toEqual(Object.fromEntries(listQueries.at(-1)!));
    await page.getByRole('button',{name:'Xóa bộ lọc'}).click();
    await expect(supplier(page,'Mỹ phẩm B')).toBeVisible();
  }
  role='STAFF';await page.reload();
  await expect(supplier(page,'Mỹ phẩm A')).toBeVisible();
  expect(await page.getByLabel('Tổng mua từ (₫)').count()).toBe(0);
  expect(await page.getByLabel('Nợ hiện tại tới (₫)').count()).toBe(0);
});

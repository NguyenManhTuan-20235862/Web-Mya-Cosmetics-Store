import { expect, test, type Page } from '@playwright/test';

const id = (n: number) => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = '2026-12-17T09:10:00Z';
const supplier = 'Công ty TNHH Thương mại và Xuất nhập khẩu Bình Minh Sài Gòn';
const productName = 'Sữa rửa mặt dịu nhẹ chiết xuất trà xanh cho da nhạy cảm 150ml';
const receipt = { id: id(1), code: 'PN000424', status: 'COMPLETED', supplier, supplierId: null, supplierCode: null, note: '', createdAt: at,
  completedAt: at, createdByName: 'Quản trị', receiverName: 'Nhân viên kho', receiverId: null, documentId: null, documentStatus: null,
  totalMinor: '12500000', canComplete: false, canEdit: false, canCancel: false, starred: false, itemCount: 5, version: 1, workspace: true };
const purchaseReturn = { ...receipt, id: id(2), code: 'THN000123', status: 'RETURNED', receiptId: id(1), receiptCode: receipt.code, creatorId: id(9) };
const stocktake = { id: id(3), code: 'KK000042', status: 'BALANCED', note: '', creator: 'Quản trị', creatorId: id(9), createdAt: at, updatedAt: at,
  finalizedAt: at, finalizedBy: id(9), finalizedByName: 'Quản trị', version: 2, cancelReason: null, valueVnd: '-242000', lineCount: 5, countedCount: 5,
  differenceCount: 1, totalActual: 48, netDelta: -1, totalIncrease: 0, totalDecrease: 1, increaseValueVnd: '0', decreaseValueVnd: '242000',
  canEdit: false, canEditNote: false, canUpdateNote: false, canCopy: false, canBalance: false, canCancel: false };

async function mock(page: Page) {
  const replies: Record<string, unknown> = {
    session: { enabledModules: ['goods', 'stocktake', 'sales', 'reports'], id: id(9), role: 'ADMIN', displayName: 'Quản trị', permissions: [], cashbookWorkspace: true, stocktakeWorkspace: true },
    'supplier-list-columns':{columns:['code','name','groupName','phone','createdAt']},
    'supplier-groups':[],
    suppliers:{items:[{id:id(80),name:supplier,code:'NCC000001',version:1,groupId:null,groupName:null,createdAt:at,phone:'0900000123'}],page:1,pageSize:20,total:1},
    'receipt-workspace-receivers':[],
    'settings/print-templates':[{kind:'POS_INVOICE',label:'Hóa đơn bán hàng',formats:['A4','K80']}],
    users:{items:[{id:id(81),role:'STAFF',displayName:'Nhân viên mẫu',isSelf:false,active:true,employee:null,username:'fixture',phone:null,email:null}],page:1,pageSize:20,total:1,hasMore:false},
    'receipt-list-columns': { columns: ['code', 'createdAt', 'supplier', 'completedAt', 'totalMinor', 'status'] },
    'purchase-receipts/directory': { items: [receipt], total: 1, page: 1, pageSize: 20, completedTotalMinor: '12500000' },
    'purchase-return-list-columns': { columns: ['code', 'receiptCode', 'supplier', 'createdAt', 'totalMinor', 'status'] },
    'purchase-returns': { items: [purchaseReturn], total: 1, page: 1, pageSize: 20, completedTotalMinor: '0' },
    'purchase-return-sources': { items: [receipt], total: 1, page: 1, pageSize: 20 },
    stocktakes: { items: [stocktake], total: 1, page: 1, pageSize: 20, hasMore: false, people: { creators: [] }, categories: [] },
    'stocktake-favorites': { ids: [] },
    'stocktake-list-columns': { columns: ['code', 'createdAt', 'totalActual', 'valueVnd', 'status'] },
    'price-list-matrix/columns': { columns: ['sku', 'name', 'unit'] },
    'price-list-matrix': { page: 1, pageSize: 20, total: 1, items: [{ productId: id(7), sku: 'SP000121', name: productName, active: true, unitId: id(8), unitName: 'Hộp', commonPriceVnd: 185000, stock: 4, prices: [] }] },
    'price-lists': [{ id: id(4), name: 'Khuyến mãi cuối năm', active: true, startsAt: '2020-01-01T00:00:00Z', endsAt: '2090-01-01T00:00:00Z', formula: null }],
    'product-list-columns': { columns: ['sku', 'name', 'salePrice', 'stock', 'reserved', 'createdAt', 'status'] },
    'product-catalog': { items: [{ id: id(7), name: productName, isGroup: false, skus: [{ id: id(7), sku: 'SP000121', name: productName, salePrice: 185000,
      onHand: 4, minStock: 10, bookedQuantity: '2', baseUnit: { id: id(8), name: 'Hộp' }, createdOn: at, active: true, starred: false }] }],
    page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1 },
    'settings/delivery': { defaultDelivery: false, version: 1 },
    'pos/options': { warehouses: [{ id: id(10), name: 'Kho chính' }], priceLists: [], banks: [] },
    'pos/items': { items: [{ productId: id(7), unitId: id(8), sku: 'SP000121', name: productName, unitName: 'Hộp', factor: 1, onHand: 4, unitPriceVnd: '185000' }] },
    'pos/customers': { items: [] },
    sellers: [],
    'cashbook/accounts': { accounts: [], banks: ['VCB'], warehouses: [] },
    invoices: { items: [{ id: id(11), code: 'HD001286', status: 'COMPLETED', completedAt: at, totalVnd: '965000', customerCode: 'KH000031',
      customerName: supplier, sellerName: 'Lan', bookingCode: null }], total: 1, page: 1, pageSize: 20 },
    'sales-returns': { items: [{ id: id(12), code: 'TH000058', invoiceCode: 'HD001286', completedAt: at, customerCode: 'KH000031', customerName: supplier,
      sellerName: 'Lan', returnValueVnd: '156000', paidRefundVnd: '0' }], total: 1, page: 1, pageSize: 20 },
    bookings: { items: [{ id: id(18), code: 'DH000208', status: 'OPEN', createdAt: at, note: '', creator: 'Quản trị', version: 1, canEdit: true, canOpen: false,
      canCancel: true, hasDeposit: false, canConvert: true, canConvertDelivery: true, customer: { id: id(14), code: 'KH000031', name: supplier, primaryPhone: '0900000110' },
      sellerId: id(9), sellerName: 'Lan', lines: [{ productId: id(7), unitId: id(8), sku: 'SP000121', name: productName, unit: 'Hộp', quantity: 2, quantityBase: 2,
        unitPriceVnd: '185000', netVnd: '370000' }] }], hasNext: false, cashWarehouses: [{ id: id(10), name: 'Kho chính' }] },
    ['bookings/' + id(18) + '/deposits']: { version: 1, canPost: true, availableVnd: '0', receipts: [], funds: [] },
    shipments: { items: [{ id: id(13), code: 'VD000340', invoiceId: id(11), invoiceCode: 'HD001286', state: 'IN_TRANSIT', createdAt: at, sellerId: id(9), sellerName: 'Lan',
      assigneeName: null }], total: 1, page: 1, pageSize: 20 },
    'delivery/overview': { from: '2026-12-11', to: '2026-12-17', asOf: at, alerts: { failed: 3, returnPending: 2, late: 1 },
      rows: [{ state: 'IN_TRANSIT', count: 14, codVnd: '5320000', shippingVnd: '420000' }] },
    'dashboard/sales': { receivedVnd: '12850000', refundedVnd: '0', netVnd: '12850000', invoiceCount: 37, versusYesterday: '12.4', versusPreviousMonth: null },
    'dashboard/revenue': { totalVnd: '12850000', points: Array.from({ length: 31 }, (_, i) => ({ key: '2026-12-' + String(i + 1).padStart(2, '0'), vnd: String(i * 100000) })) },
    'dashboard/ranking': { available: true, items: [{ key: 'a', name: productName, value: '12850000' }] },
    'dashboard/activity': { items: [{ id: 'a', kind: 'INVOICE', actor: 'Lan', employeeId: null, shipmentId: null, code: 'HD001286', at }] },
    'dashboard/inventory': { quantity: '4218', inStock: 128, lowStock: 9, zeroStock: 4, negative: 1, valueVnd: '386500000', canSeeValue: true, asOf: at },
    'delivery/cod': { accounts: [], shipments: [{ id: id(13), version: 1, code: 'VD000340', invoiceCode: 'HD001286', remainingVnd: '420000', carrierDebtVnd: '0' }] },
    'customers/search': { items: [{ id: id(14), code: 'KH000031', name: supplier, active: true, createdAt: at, primaryPhone: '0900000110' }], total: 1, page: 1, pageSize: 20, hasMore: false },
    'employee-list-columns': { columns: ['code', 'displayName', 'phone', 'username', 'role', 'status'] },
    employees: { items: [{ id: id(15), code: 'NV000001', displayName: 'Nguyễn Lan', phone: '0900000210', status: 'ACTIVE', version: 1, createdAt: at, account: null }],
      total: 1, page: 1, pageSize: 20, hasMore: false },
    'cashbook/categories': { items: [] },
    'cashbook/vouchers': { items: [{ id: id(16), code: 'PT000430', accountId: id(10), accountName: 'Quỹ tiền mặt', postedAt: at, amountVnd: '462000', sourceKind: 'MANUAL',
      sourceCode: null, categoryId: id(17), categoryName: 'Thu bán hàng' }], total: 1, page: 1, pageSize: 20, funds: [],
      totals: { openingVnd: '0', receivedVnd: '462000', paidVnd: '0', balanceVnd: '462000' } },
    'reports/filter-options': { truncated: false, customers: [], sellers: [], creators: [], categories: [] },
    'settings/audit/columns': { columns: ['actor', 'feature', 'time', 'detail', 'action'] },
    'settings/audit': { items: [{ id: id(5), actorId: id(9), actor: 'Quản trị', actorSnapshot: true, feature: 'product', action: 'product.update',
      at, entityId: id(6), details: {} }], total: 1, actors: [], actions: [] },
  };
  await page.route('**/api/v1/**', route => {
    const reply = replies[new URL(route.request().url()).pathname.replace('/api/v1/', '')];
    return reply ? route.fulfill({ json: reply }) : route.fulfill({ status: 404, json: { detail: 'Không có dữ liệu thử' } });
  });
}

for (const [name, path, ready] of [
  ['Hàng hóa', '/products', 'SP000121'],
  ['Bán hàng', '/orders/pos', 'Chưa có hàng.'],
  ['Nhập hàng', '/warehouse/receipts', 'PN000424'],
  ['Trả hàng nhập', '/warehouse/purchase-returns', 'THN000123'],
  ['Trả hàng nhập', '/warehouse/purchase-returns/new', 'PN000424'],
  ['Phiếu kiểm kho', '/inventory/stocktakes', 'KK000042'],
  ['Kiểm kho', '/inventory/stocktakes?new=1', 'Thêm hàng hóa từ file Excel'],
  ['Bảng giá chung', '/settings/goods/price-lists', 'SP000121'],
  ['Lịch sử thao tác', '/settings/audit', 'Sửa hàng hóa'],
  ['Hóa đơn', '/orders/invoices', 'HD001286'],
  ['Trả hàng', '/orders/sales-returns', 'TH000058'],
  ['Xác nhận COD thực nhận', '/orders/delivery/cod', 'VD000340'],
  ['Đặt hàng', '/orders/bookings', 'DH000208'],
  ['Vận đơn', '/orders/shipments', 'VD000340'],
  ['Quản lý giao hàng', '/orders/delivery', 'Số liệu tổng hợp'],
  ['Tổng quan', '/', 'HD001286'],
  ['Khách hàng', '/customers', 'KH000031'],
  ['Nhân viên', '/employees', 'NV000001'],
  ['Tổng quỹ', '/cashbook', 'PT000430'],
  ['Báo cáo cuối ngày', '/reports', 'Không có dữ liệu thử'],
  ['Thiết lập Đơn hàng', '/settings/orders', 'Đặt hàng và tồn kho'],
  ['Thiết lập Giao hàng', '/settings/delivery', 'Chế độ bán mặc định'],
  ['Thiết lập Sổ quỹ', '/settings/cashbook', 'Chưa thêm tài khoản ngân hàng'],
] as const) {
  test(name + ' ' + path + ' giữ bảng rộng trong khung cuộn, không kéo cả trang tràn ngang', async ({ page }) => {
    await mock(page);
    await page.setViewportSize({ width: 1440, height: 800 });
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
    await expect(page.getByText(ready, { exact: true }).first()).toBeVisible();
    for (const width of [1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), 'bề rộng ' + width).toBe(width);
    }
  });
}

test('màn bán hàng mở danh mục khi Bán thường và giữ giỏ khi đổi chế độ', async ({ page }) => {
  await mock(page);
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto('/orders/pos');
  const results = page.getByRole('region', { name: 'Hàng có thể chọn' });
  const search = page.getByLabel('Hàng hóa (F3)');
  await expect(results).toHaveCount(0);
  await search.fill('SP');
  await expect(results.getByRole('button', { name: /^SP000121/ })).toBeVisible();
  await search.press('Escape');
  await expect(results).toHaveCount(0);
  await search.press('F3');
  await results.getByRole('button', { name: /^SP000121/ }).click();
  await expect(results).toHaveCount(0);
  await expect(search).toBeFocused();
  await page.getByRole('button', { name: 'Thêm 1 SP000121' }).click();
  await expect(page.getByLabel('Số lượng')).toHaveValue('2');
  await expect(page.locator('.pos-row').filter({ hasText: 'Tổng tiền hàng' })).toContainText('370.000');

  await page.getByRole('button', { name: 'Bán thường', exact: true }).click();
  await expect(page.getByLabel('Số lượng')).toHaveValue('2');
  for (const width of [1440, 1280, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(results).toBeVisible();
    await expect(page.getByRole('button', { name: 'Thanh toán', exact: true })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), 'bề rộng ' + width).toBe(width);
  }
});

test('lập phiếu đặt tách khỏi danh sách và giữ hàng đang nhập khi quay lại', async ({ page }) => {
  await mock(page);
  // Người có quyền đặt hàng mà không bán tại quầy thì lập phiếu ngay trong trang Đặt hàng.
  await page.route('**/api/v1/session', route => route.fulfill({ json: { enabledModules: ['goods', 'stocktake', 'sales', 'reports'], id: id(9), role: 'STAFF', displayName: 'Nhân viên',
    permissions: ['booking.view', 'booking.create', 'product.view', 'product.saleprice.view', 'customer.view'], cashbookWorkspace: false } }));
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto('/orders/bookings');
  const create = page.getByRole('button', { name: 'Đặt hàng', exact: true });
  await create.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Đặt hàng' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lưu phiếu tạm' })).toBeDisabled();
  await page.getByLabel('Tìm theo SKU hoặc tên').fill('SP');
  await page.getByRole('button', { name: 'Tìm hàng' }).click();
  await page.getByRole('button', { name: /^Thêm SP000121/ }).click();
  await page.getByLabel('Số lượng SP000121 (đơn vị cơ bản)').fill('3');
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), 'bề rộng ' + width).toBe(width);
  }
  await page.getByRole('button', { name: 'Quay lại danh sách' }).click();
  await expect(page.getByRole('button', { name: 'DH000208', exact: true })).toBeVisible();
  await create.click();
  await expect(page.getByLabel('Số lượng SP000121 (đơn vị cơ bản)')).toHaveValue('3');
  await expect(page.getByRole('button', { name: 'Lưu phiếu tạm' })).toBeEnabled();
});

test('Tổng quan bản rộng đặt chỉ số trước biểu đồ và hoạt động ở cột phải', async ({ page }) => {
  await mock(page);
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto('/');
  const box = async (name: string) => (await page.getByRole('region', { name, exact: true }).boundingBox())!;
  await expect(page.getByRole('link', { name: 'HD001286' })).toBeVisible();
  await expect(page.getByText('Tổng trong kỳ:')).toBeVisible();
  const [today, stock, revenue, ranking, activity] = await Promise.all(['Kết quả bán hàng hôm nay', 'Tổng quan tồn kho', 'Doanh thu thuần theo kỳ',
    'Top 10 SKU bán chạy', 'Hoạt động bán hàng gần đây'].map(box));
  expect(stock!.y).toBeGreaterThan(today!.y);
  expect(revenue!.y).toBeGreaterThan(stock!.y);
  expect(ranking!.y).toBeGreaterThanOrEqual(revenue!.y + revenue!.height);
  expect(activity!.x).toBeGreaterThanOrEqual(revenue!.x + revenue!.width);
  expect(Math.abs(activity!.y - revenue!.y)).toBeLessThanOrEqual(1);
});

test('Nhân viên ở 768: mở bộ lọc, chuyển trạng thái rồi mở hồ sơ đang khóa', async ({ page }) => {
  await mock(page);
  const row = { id: id(30), code: 'NV000001', displayName: 'Đỗ Hội', phone: '0900550122', status: 'INACTIVE', version: 1,
    account: { id: id(31), username: 'do.hoi', role: 'STAFF', active: false, disablePending: false } };
  await page.route('**/api/v1/employees?**', route => {
    const inactive = new URL(route.request().url()).searchParams.get('status') === 'inactive';
    return route.fulfill({ json: { items: inactive ? [row] : [], total: inactive ? 1 : 0, page: 1, pageSize: 20 } });
  });
  await page.route('**/api/v1/employees/' + row.id, route => route.fulfill({ json: row }));
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto('/employees');
  await expect(page.getByText('Không có nhân viên phù hợp.', { exact: true })).toBeVisible();
  const status = page.getByRole('group', { name: 'Trạng thái', exact: true });
  await expect(status).toBeHidden();
  await page.getByRole('button', { name: /^Bộ lọc/ }).click();
  await status.getByRole('button', { name: 'Ngừng hoạt động' }).click();
  await page.getByRole('button', { name: /Xem hồ sơ Đỗ Hội/ }).click();
  const profile = page.getByRole('region', { name: 'Hồ sơ Đỗ Hội', exact: true });
  await expect(profile.getByRole('button', { name: 'Kích hoạt lại', exact: true })).toBeVisible();
  await profile.getByRole('tab', { name: 'Tài khoản đăng nhập' }).click();
  await expect(profile.getByRole('tabpanel', { name: 'Tài khoản đăng nhập' }).getByText('Đang khóa', { exact: true })).toBeVisible();
  await status.getByRole('button', { name: 'Đang hoạt động' }).click();
  await expect(page.getByText('Không có nhân viên phù hợp.', { exact: true })).toBeVisible();
});

for (const [name, path, target] of [
  ['Bán hàng', '/orders/pos', '.pos'],
  ['Phiếu đặt', '/orders/bookings', '.work-page'],
  ['Hàng hóa', '/products', '.work-page'],
] as const) {
  test('bản dùng thử: dòng báo hiện ở ' + name + ' và không đẩy đáy màn ra ngoài', async ({ page }) => {
    await mock(page);
    await page.route('**/api/v1/session', route => route.fulfill({ json: { enabledModules: ['goods', 'stocktake', 'sales', 'reports'],
      trialMode: true, id: id(9), role: 'ADMIN', displayName: 'Quản trị', permissions: [] } }));
    await page.setViewportSize({ width: 1440, height: 800 });
    await page.goto(path);
    await expect(page.getByText('Bản dùng thử, dữ liệu mẫu', { exact: true })).toBeInViewport();
    const box = await page.locator(target).first().boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(800);
    expect(box!.width).toBeGreaterThan(1300);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(800);
  });
}

// FE-39: Chromium's native accessibility tree checks computed names (including
// SVG and icon-only buttons), not merely the presence of aria-label attributes.
// The DOM scan supplements it with ID/label references, text contrast, and focus.
// This does not claim full WCAG conformance or replace a screen-reader/manual test.
async function accessibilityScan(page:Page){
  const cdp=await page.context().newCDPSession(page);
  const unnamed:string[]=[];
  try{
    await cdp.send('Accessibility.enable');
    const {nodes}=await cdp.send('Accessibility.getFullAXTree');
    const interactive=new Set(['button','link','checkbox','radio','searchbox','textbox','combobox','spinbutton','slider','switch','tab','menuitem','menuitemcheckbox','menuitemradio']);
    for(const node of nodes){
      if(node.ignored||!interactive.has(String(node.role?.value))||String(node.name?.value??'').trim()||node.properties?.some(p=>p.name==='disabled'&&p.value.value===true))continue;
      const element=node.backendDOMNodeId?await cdp.send('DOM.describeNode',{backendNodeId:node.backendDOMNodeId}):null;
      const tag=element?.node.nodeName??'';
      const attrs=element?.node.attributes??[];
      unnamed.push(String(node.role?.value)+' '+tag+' '+attrs.join(' ').slice(0,180));
    }
  }finally{await cdp.detach();}
  const dom=await page.evaluate(()=>{
    const severe:string[]=[],contrast:string[]=[];
    const visible=(e:HTMLElement)=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getBoundingClientRect().width>1&&e.getBoundingClientRect().height>1;
    const label=(e:Element)=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'?'.'+e.className.split(/\s+/u)[0]:'');
    const seen=new Set<string>();
    for(const e of document.querySelectorAll('[id]')){
      if(seen.has(e.id))severe.push('duplicate id '+e.id);seen.add(e.id);
    }
    for(const e of document.querySelectorAll<HTMLElement>('button,a,input,select,textarea,[role],[aria-labelledby],[aria-describedby],img,iframe')){
      if(!visible(e))continue;
      if(e.matches('img:not([alt])'))severe.push('missing alt '+label(e));
      if(e.matches('iframe:not([title])')||e.matches('iframe[title="]'))severe.push('missing frame title '+label(e));
      if(e.tabIndex>=0&&e.closest('[aria-hidden="true"]')&&!e.closest('[inert]')&&!e.matches(':disabled'))severe.push('focusable in aria-hidden '+label(e));
      for(const attr of ['aria-labelledby','aria-describedby']){
        const ids=e.getAttribute(attr)?.trim().split(/\s+/u).filter(Boolean)??[];
        if(ids.length&&!ids.some(id=>document.getElementById(id)))severe.push('unresolved '+attr+' '+label(e)+' '+ids.join(','));
      }
    }
    const parse=(value:string):number[]|null=>{
      if(!/^rgba?\(/u.test(value))return null;
      const numbers=value.match(/\d+(?:\.\d+)?/gu)?.map(Number);
      return numbers&&numbers.length>=3?[numbers[0]!,numbers[1]!,numbers[2]!,numbers[3]??1]:null;
    };
    const luminance=(rgb:number[])=>rgb.slice(0,3).reduce((sum,value,index)=>{const n=value/255;return sum+([.2126,.7152,.0722][index]??0)*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4);},0);
    const composite=(fg:number[],bg:number[])=>[0,1,2].map(i=>fg[i]!*fg[3]!+bg[i]!*(1-fg[3]!)).concat(1);
    for(const e of document.querySelectorAll<HTMLElement>('body *')){
      if(!visible(e)||e.closest('svg,script,style,option,optgroup,[aria-hidden="true"],:disabled,[aria-disabled="true"]'))continue;
      const text=[...e.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join(' ').trim();
      if(!text)continue;
      const style=getComputedStyle(e),fg=parse(style.color);
      if(!fg||style.clipPath!=='none'||style.clip!=='auto')continue;
      const layers:number[][]=[];let known=true;
      for(let el:HTMLElement|null=e;el;el=el.parentElement){
        const s=getComputedStyle(el),bg=parse(s.backgroundColor);
        if(s.backgroundImage!=='none'||!bg||Number(s.opacity)!==1){known=false;break;}
        layers.unshift(bg);
        if(bg[3]===1)break;
      }
      if(!known)continue;
      const bg=layers.reduce((current,next)=>composite(next,current),[255,255,255,1]);
      const f=luminance(composite(fg,bg)),b=luminance(bg);
      const ratio=(Math.max(f,b)+.05)/(Math.min(f,b)+.05);
      const size=parseFloat(style.fontSize),large=size>=24||(size>=18.67&&parseFloat(style.fontWeight)>=700);
      if(ratio<(large?3:4.5)){
        const problem='contrast '+ratio.toFixed(2)+':1 '+label(e)+' '+text.slice(0,55);
        contrast.push(problem);
        if(ratio<3)severe.push(problem);
      }
    }
    if(!document.documentElement.lang)severe.push('missing document language');
    if(!document.title.trim())severe.push('missing document title');
    return {severe:[...new Set(severe)],contrast:[...new Set(contrast)]};
  });
  return {blocking:[...new Set([...unnamed,...dom.severe])],contrast:dom.contrast};
}

const a11yScreens=[
  ['/','HD001286'],['/products','SP000121'],['/orders/pos','Chưa có hàng.'],
  ['/purchase/suppliers','NCC000001'],['/warehouse/receipts','PN000424'],['/warehouse/receipts/new','Thêm sản phẩm từ file Excel'],['/warehouse/purchase-returns','THN000123'],
  ['/warehouse/purchase-returns/new','PN000424'],['/inventory/stocktakes','KK000042'],
  ['/inventory/stocktakes?new=1','Thêm hàng hóa từ file Excel'],['/settings/goods/price-lists','SP000121'],
  ['/orders/bookings','DH000208'],['/orders/invoices','HD001286'],['/orders/sales-returns','TH000058'],
  ['/orders/shipments','VD000340'],['/orders/delivery','Số liệu tổng hợp'],['/orders/delivery/cod','VD000340'],
  ['/customers','KH000031'],['/employees','NV000001'],['/cashbook','PT000430'],
  ['/reports','HD000001'],['/settings/orders','Đặt hàng và tồn kho'],['/settings/delivery','Chế độ bán mặc định'],
  ['/settings/cashbook','Chưa thêm tài khoản ngân hàng'],['/settings/audit','Sửa hàng hóa'],['/settings/print','In thử (mở PDF)'],['/settings/users','fixture'],
] as const;
for(const [path,ready] of a11yScreens)test('171.6 FE-39 scan '+path+' at 390 and 1440',async({page},testInfo)=>{
  await mock(page);
  if(path==='/reports'){
    const report={id:id(20),count:1,matched:1,page:1,pageSize:20,totalVnd:'1250000',asOf:at,storeName:'Mya',series:[],top10:[],filters:{report:'DAILY_SALES',from:'2026-12-17',to:'2026-12-17'},
      projection:{money:true,notes:[],stats:[],columns:[{label:'Khách hàng',money:false},{label:'Khách đã trả',money:true}]},
      rows:[{id:id(21),code:'HD000001',label:productName,at,amountVnd:'1250000',values:['Khách lẻ','1250000'],source:null}]};
    await page.route('**/api/v1/reports/snapshots',r=>r.fulfill({json:report}));
    await page.route('**/api/v1/reports/snapshots/'+id(20)+'*',r=>r.fulfill({json:report}));
  }
  if(path==='/settings/print')await page.route('**/api/v1/settings/print-templates/*/*/pdf',r=>r.fulfill({contentType:'text/plain',body:'Bản in thử'}));
  const scans=[];
  for(const width of [390,1440]){
    await page.setViewportSize({width,height:900});
    await page.goto(path);
    await expect(page.getByText(ready,{exact:true}).first()).toBeVisible();
    const scan=await accessibilityScan(page);
    await page.keyboard.press('Tab');
    const visibleFocus=await page.evaluate(()=>{
      const e=document.activeElement;
      return !!e&&e!==document.body&&e!==document.documentElement&&!e.closest('[aria-hidden="true"],[inert]')&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    });
    if(!visibleFocus)scan.blocking.push('Keyboard Tab did not focus a rendered control');
    scans.push({width,...scan});
  }
  await testInfo.attach('accessibility.json',{body:JSON.stringify(scans,null,2),contentType:'application/json'});
  const blockers=scans.flatMap(scan=>scan.blocking.map(issue=>scan.width+' '+issue));
  expect(blockers,JSON.stringify(scans,null,2)).toEqual([]);
});

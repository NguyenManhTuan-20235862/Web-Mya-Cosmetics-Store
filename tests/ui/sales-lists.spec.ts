import { expect, test, type Page } from '@playwright/test';
import { lineMenu } from './pos-cart.js';
import { pickDatePreset } from './filter-date.js';
import { reportScreen } from './report-panel.js';

const id = (n: number) => '20000000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = '2026-12-20T08:00:00Z';
const session = (role: 'ADMIN' | 'STAFF', permissions: string[] = []) => ({ id: id(99), role, displayName: 'Kiểm thử', permissions,
  enabledModules: ['goods', 'stocktake', 'sales', 'reports'], cashbookWorkspace: role === 'ADMIN' });
const invoice = (n: number, extra: object = {}) => ({ id: id(n), code: 'HD00000' + n, status: 'COMPLETED', completedAt: at, totalVnd: '20000', bookingCode: null,
  customerCode: 'KH0001', customerName: 'Khách thử', sellerId: null, sellerName: null, sourceKind: 'POS', createdByName: 'Người lập', starred: false, note: null,
  goodsVnd: '20000', shippingVnd: '0', grossVnd: '25000', discountVnd: '5000', paidVnd: '20000', receivableVnd: '0', hasReturn: false, returnCodes: [], shipmentId: null,
  shipmentCode: null, shipmentState: null, provinceCode: null, wardCode: null, paymentMethods: ['CASH'], priceListId: null, priceListName: null, metadataVersion: 1, ...extra });

async function open(page: Page, replies: Record<string, unknown>, role: 'ADMIN' | 'STAFF' = 'ADMIN', permissions: string[] = []) {
  const all: Record<string, unknown> = { session: session(role, permissions), sellers: [], 'customer-administrative-areas': { items: [] }, ...replies };
  await page.route('**/api/v1/**', route => {
    const reply = all[new URL(route.request().url()).pathname.replace('/api/v1/', '')];
    return reply ? route.fulfill({ json: reply }) : route.fulfill({ status: 404, json: { detail: 'Không có dữ liệu thử' } });
  });
}

const invoiceReplies = () => ({
  'invoices/filter-options': { creators: [{ id: id(80), name: 'Lan', active: false }], priceLists: [{ id: 'COMMON', name: 'Bảng giá chung', active: true }] },
  'sales-list-preferences/INVOICE': { columns: ['code', 'customerName', 'totalVnd', 'wardCode'],
    availableColumns: ['code', 'customerName', 'totalVnd', 'paidVnd', 'wardCode'], defaultColumns: ['code', 'totalVnd'] },
});

test('Hóa đơn: cột đã lưu, dòng tổng, đánh dấu và xuất đúng dòng đã chọn', async ({ page }) => {
  await open(page, invoiceReplies());
  let starred = false;
  const saves: unknown[] = [], stars: unknown[] = [], exports: { scope: string; ids?: string[]; filters: Record<string, unknown> }[] = [];
  await page.route('**/api/v1/invoices?*', route => route.fulfill({ json: { items: [invoice(1, { starred }), invoice(2, { sourceKind: 'DELIVERY' })], total: 2, page: 1, pageSize: 20,
    totals: { totalVnd: '40000', goodsVnd: '40000', shippingVnd: '0', grossVnd: '50000', discountVnd: '10000', paidVnd: '40000' } } }));
  await page.route('**/api/v1/sales-list-preferences/INVOICE', route => {
    if (route.request().method() !== 'PUT') return route.fallback();
    saves.push(route.request().postDataJSON());
    return route.fulfill({ json: { ...invoiceReplies()['sales-list-preferences/INVOICE'], columns: ['code', 'totalVnd', 'paidVnd'] } });
  });
  await page.route('**/api/v1/sales-list-preferences/INVOICE/stars/*', route => {
    stars.push(route.request().postDataJSON()); starred = true;
    return route.fulfill({ json: { starred } });
  });
  await page.route('**/api/v1/invoices/export', route => {
    exports.push(route.request().postDataJSON());
    return route.fulfill({ body: 'x', contentType: 'text/csv' });
  });
  await page.goto('/orders/invoices');
  await expect(page.getByRole('columnheader', { name: 'Khách cần trả' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'wardCode' })).toHaveCount(0);
  await expect(page.locator('.work-total')).toContainText('40.000');

  await page.getByRole('button', { name: 'Đánh dấu HD000001' }).click();
  await expect(page.getByRole('button', { name: 'Bỏ đánh dấu HD000001' })).toBeVisible();
  expect(stars).toEqual([{ starred: true }]);

  await page.getByRole('checkbox', { name: 'Chọn HD000002' }).check();
  await expect(page.getByText('Đã chọn 1 hóa đơn', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Xuất/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Xuất 1 hóa đơn đã chọn.');
  await dialog.getByRole('button', { name: 'Tải xuống' }).click();
  await expect.poll(() => exports.length).toBe(1);
  expect(exports[0]).toMatchObject({ scope: 'selected', ids: [id(2)] });

  await page.getByRole('button', { name: 'Cấu hình cột' }).click();
  await dialog.getByRole('checkbox', { name: 'Khách hàng' }).uncheck();
  await dialog.getByRole('checkbox', { name: 'Khách đã trả' }).check();
  await dialog.getByRole('button', { name: 'Lưu cột' }).click();
  await expect(dialog).toHaveCount(0);
  expect(saves).toEqual([{ columns: ['code', 'totalVnd', 'paidVnd'] }]);
  await expect(page.getByRole('columnheader', { name: 'Khách đã trả' })).toBeVisible();
});

test('Hóa đơn: bộ lọc mới gửi đúng tham số và đổi lọc thì bỏ dòng đang chọn', async ({ page }) => {
  await open(page, { ...invoiceReplies(), invoices: { items: [invoice(1)], total: 1, page: 1, pageSize: 20 } });
  let last = new URLSearchParams();
  await page.route('**/api/v1/invoices?*', route => { last = new URL(route.request().url()).searchParams; return route.fallback(); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/orders/invoices');
  await page.getByRole('checkbox', { name: 'Chọn HD000001' }).check();
  const source = page.getByRole('group', { name: 'Loại hóa đơn' });
  if (!await source.isVisible()) await page.getByRole('button', { name: 'Hiện bộ lọc' }).click();
  await source.getByRole('checkbox', { name: 'Không giao hàng' }).uncheck();
  await expect(page.getByText(/^Đã chọn/)).toHaveCount(0);
  await page.getByRole('button', { name: /^Người tạo / }).click();
  const people = page.getByRole('dialog', { name: 'Người tạo' });
  await people.getByRole('checkbox', { name: 'Lan (đã ngừng)' }).check();
  await people.getByRole('button', { name: 'Áp dụng' }).click();
  await page.getByRole('button', { name: 'Chỉ dòng đánh dấu' }).click();
  await expect.poll(() => last.get('starred')).toBe('true');
  expect(last.get('sourceKind')).toBe('DELIVERY');
  expect(last.getAll('creatorIds')).toEqual([id(80)]);
});

test('Hóa đơn: Staff thiếu quyền không thấy xuất file, chọn dòng và lọc chỉ dành cho Admin', async ({ page }) => {
  await open(page, { ...invoiceReplies(), invoices: { items: [invoice(1)], total: 1, page: 1, pageSize: 20 } }, 'STAFF',
    ['invoice.view', 'product.view', 'product.saleprice.view', 'customer.view', 'finance.revenue.view']);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/orders/invoices');
  await expect(page.getByRole('button', { name: 'HD000001', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Xuất/ })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Chọn HD000001' })).toHaveCount(0);
  if (!await page.getByText('Người tạo', { exact: true }).isVisible()) await page.getByRole('button', { name: /^Bộ lọc/ }).click();
  await expect(page.getByText('Người tạo', { exact: true })).toBeVisible();
  for (const name of ['Nguồn bán', 'Trả hàng', 'Tỉnh/Thành phố']) await expect(page.getByRole('combobox', { name })).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Ghi chú' })).toHaveCount(0);
});

test('Trả hàng bán: phiếu của đơn giao hàng ghi hoàn tiền theo nguồn giao hàng và tìm đúng bản in', async ({ page }) => {
  const row = { id: id(20), code: 'TH000020', invoiceId: id(1), invoiceCode: 'HD000001', completedAt: at, status: 'COMPLETED', customerCode: null, customerName: null, returnValueVnd: '20000',
    paidRefundVnd: '0', sellerId: null, sellerName: null, sourceKind: 'DELIVERY', createdByName: 'Lan', starred: false, note: null, metadataVersion: 1, createdBy: id(80), customerId: null,
    shipmentId: id(21), returnKind: 'CUSTOMER_RETURN', pendingRefund: true };
  await open(page, { 'sales-returns': { items: [row], total: 1, page: 1, pageSize: 20, totals: { returnValueVnd: '20000', paidRefundVnd: '0' } },
    ['sales-returns/' + row.id]: { ...row, reason: 'Khách đổi ý', hasPosting: true, lines: [], payments: [] },
    ['delivery-sales-returns/' + row.id + '/refund-options']: { paidRefundVnd: '0', remainingVnd: '20000', receipts: [{ receiptId: id(23), receiptCode: 'PT000023', kind: 'COD', maxVnd: '20000' }], funds: [{ id: id(24), name: 'Quỹ quầy' }] },
    ['print-documents/source/DELIVERY_SALES_RETURN/' + row.id]: [{ id: id(22), format: 'A4', status: 'READY' }] });
  await page.goto('/orders/sales-returns');
  await page.getByRole('button', { name: 'TH000020', exact: true }).click();
  const detail = page.getByRole('region', { name: 'Chi tiết phiếu trả' });
  await expect(detail.getByRole('link', { name: 'Mở PDF A4' })).toBeVisible();
  await detail.getByRole('button', { name: 'Hoàn tiền', exact: true }).click();
  await expect(detail.getByText(/Còn phải hoàn 20\.000/)).toBeVisible();
  await expect(detail.getByLabel('Nguồn hoàn')).toContainText('PT000023');
  await expect(detail.getByRole('button', { name: 'Ghi phiếu chi' })).toBeDisabled();
});

test('Khách hàng: lọc khoảng nợ và người tạo, nợ chưa đối chiếu không hiện 0', async ({ page }) => {
  await open(page, { 'sales-list-preferences/CUSTOMER': { columns: ['code', 'name', 'debtVnd'], availableColumns: ['code', 'name', 'debtVnd'], defaultColumns: ['code', 'name'] } });
  const bodies: Record<string, unknown>[] = [];
  await page.route('**/api/v1/customers/search', route => {
    bodies.push(route.request().postDataJSON());
    return route.fulfill({ json: { items: [{ id: id(3), code: 'KH000003', name: 'Khách nợ', active: true, createdAt: at, creatorName: 'Lan', starred: false, debtVnd: null }],
      total: 1, page: 1, pageSize: 20, creators: [{ id: id(80), name: 'Lan', active: true }] } });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/customers');
  await expect(page.getByRole('cell', { name: 'Chưa đối chiếu' })).toBeVisible();
  const low = page.getByLabel('Nợ hiện tại từ (₫)');
  if (!await low.isVisible()) await page.getByRole('button', { name: 'Hiện bộ lọc' }).click();
  await low.fill('-500000');
  await low.blur();
  await expect(low).toHaveValue('-500.000');
  await low.fill('500.000');
  await page.getByLabel('Nợ hiện tại tới (₫)').fill('100000');
  await page.getByLabel('Nợ hiện tại tới (₫)').press('Enter');
  await expect(page.getByRole('alert')).toContainText('Từ không lớn hơn Tới');
  const before = bodies.length;
  await page.getByLabel('Nợ hiện tại tới (₫)').fill('900000');
  await page.getByLabel('Nợ hiện tại tới (₫)').press('Enter');
  await page.getByRole('button', { name: /^Người tạo / }).click();
  const creators = page.getByRole('dialog', { name: 'Người tạo' });
  await creators.getByRole('checkbox', { name: 'Lan' }).check();
  await creators.getByRole('button', { name: 'Áp dụng' }).click();
  await expect.poll(() => bodies.length).toBeGreaterThan(before);
  await expect.poll(() => bodies.at(-1)?.creatorIds).toEqual([id(80)]);
  expect(bodies.at(-1)).toMatchObject({ debtMinVnd: '500000', debtMaxVnd: '900000', creatorIds: [id(80)], page: 1 });
  await expect(page).toHaveURL(/\/customers$/);
});

test('Nhà cung cấp trên điện thoại thấy đủ ba cột tiền trong thẻ, không phải vuốt ngang', async ({ page }) => {
  const money = { grossVnd: '18500000', netVnd: '17900000', debtVnd: '4200000' };
  await open(page, { 'supplier-list-columns': { columns: ['code', 'name', 'phone', 'grossVnd', 'netVnd', 'debtVnd'] }, 'supplier-groups': [],
    suppliers: { items: [{ id: id(4), name: 'Mỹ phẩm Bình Minh', code: 'NCC000004', version: 1, groupId: null, groupName: null, createdAt: at, phone: '0900000004' }], total: 1, page: 1, pageSize: 20 },
    'supplier-finance': { items: [{ id: id(4), ...money }], totals: money, openingVerified: false } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/purchase/suppliers');
  const card = page.getByRole('row').filter({ has: page.getByRole('button', { name: /Mỹ phẩm Bình Minh/ }) });
  for (const amount of [/18\.500\.000/, /17\.900\.000/, /4\.200\.000/]) await expect(card.getByText(amount)).toBeInViewport({ ratio: 1 });
  expect(await page.locator('.work-scroll').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
});

test('Hóa đơn trên điện thoại: thẻ có tiền, nút đủ lớn để chạm và mở được chi tiết', async ({ page }) => {
  await open(page, { ...invoiceReplies(), invoices: { items: [invoice(1)], total: 1, page: 1, pageSize: 20 }, ['invoices/' + id(1)]: { ...invoice(1),
    lines: [{ id: 'line', sku: 'M1', name: 'Son đã bán', unitName: 'thỏi', quantity: 2, unitPriceVnd: '10000', netVnd: '20000', note: 'Gói quà' }] } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/orders/invoices');
  const card = page.getByRole('row').filter({ has: page.getByRole('button', { name: 'HD000001', exact: true }) });
  await expect(card.getByText(/20\.000/)).toBeInViewport({ ratio: 1 });
  expect(await page.locator('.work-scroll').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  const star = card.getByRole('button', { name: 'Đánh dấu HD000001' }), opener = card.getByRole('button', { name: 'HD000001', exact: true });
  for (const button of [star, opener]) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(40);
  await opener.click();
  await expect(page.getByRole('region', { name: 'Chi tiết hóa đơn' })).toContainText('Ghi chú: Gói quà');
});

const cartReplies = {
  'settings/delivery': { defaultDelivery: false, version: 1 },
  'pos/options': { warehouses: [{ id: id(50), name: 'Kho chính' }], priceLists: [], banks: [] },
  'pos/customers': { items: [] },
  'catalog-settings/categories': [{ kind: 'categories', id: id(60), name: 'Chăm sóc da', parentId: null, skuCount: 1 }],
};

test('POS: lọc nhóm, chuyển trang, thấy lượng khách đặt và gửi ghi chú dòng', async ({ page }) => {
  await open(page, cartReplies);
  const queries: URLSearchParams[] = [], sales: { lines: { note?: string }[] }[] = [];
  await page.route('**/api/v1/pos/items?*', route => {
    queries.push(new URL(route.request().url()).searchParams);
    return route.fulfill({ json: { items: [
      { productId: id(51), unitId: id(52), sku: 'M1', name: 'Son dưỡng', unitName: 'thỏi', factor: 1, onHand: 12, unitPriceVnd: '10000', primaryImageId: null, bookedQuantity: '3' },
      { productId: id(53), unitId: id(52), sku: 'M2', name: 'Kem nền', unitName: 'tuýp', factor: 1, onHand: 5, unitPriceVnd: '20000', primaryImageId: null, bookedQuantity: null },
    ], total: 45, page: 1, pageSize: 30 } });
  });
  await page.route('**/api/v1/pos/checkout', route => {
    sales.push(route.request().postDataJSON());
    return route.fulfill({ json: { id: id(1), code: 'HD000001', amount: '10000', changeVnd: '0' } });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/orders/pos');
  await page.getByRole('button', { name: 'Bán thường', exact: true }).click();
  const catalog = page.getByRole('region', { name: 'Hàng có thể chọn' });
  await expect(catalog.getByRole('button', { name: /^M1/ })).toContainText('Tồn 12 · Khách đặt 3');
  await expect(catalog.getByRole('button', { name: /^M2/ })).not.toContainText('Khách đặt');
  await catalog.getByRole('button', { name: 'Trang sau' }).click();
  await expect.poll(() => queries.at(-1)!.get('page')).toBe('2');
  await catalog.getByText('Nhóm hàng', { exact: true }).click();
  await catalog.getByRole('checkbox', { name: 'Chăm sóc da' }).check();
  await expect.poll(() => queries.at(-1)!.getAll('categoryId')).toEqual([id(60)]);
  expect(queries.at(-1)!.get('page')).toBe('1');
  await catalog.getByRole('button', { name: /^M1/ }).click();
  await catalog.getByRole('button', { name: /^M2/ }).click();
  await lineMenu(page, 'M1', 'Ghi chú');
  await page.getByLabel('Ghi chú dòng M1').fill('  Gói quà ');
  await page.getByRole('button', { name: 'Thanh toán', exact: true }).click();
  await page.getByLabel('Tiền mặt khách đưa').fill('30000');
  await page.getByLabel(/Xác nhận khoản/).check();
  await page.getByRole('button', { name: 'Thanh toán', exact: true }).click();
  await expect(page.getByText(/Đã lưu HD000001/)).toBeVisible();
  // 170.2 AC-INV2-26: the newest distinct unit is at the top; notes still belong to their original SKU.
  expect(sales[0]!.lines).toHaveLength(2);
  expect(sales[0]!.lines[0]).toMatchObject({ productId: id(53), unitId: id(52) });
  expect(sales[0]!.lines[0]).not.toHaveProperty('note');
  expect(sales[0]!.lines[1]).toMatchObject({ productId: id(51), unitId: id(52), note: 'Gói quà' });
});

test('Báo cáo: mở lên có số liệu ngay, đổi mục và kỳ thì tự lập lại', async ({ page }) => {
  await open(page, { 'reports/filter-options': { truncated: false, customers: [], sellers: [{ id: id(81), label: 'Lan' }, { id: id(82), label: 'Mai' }], creators: [], categories: [] } });
  const inputs: { report: string; from: string; to: string }[] = [];
  const snapshot = (filters: object) => ({ id: id(70), filters, asOf: at, expiresAt: at, coverage: 'POSTED_TEST', storeName: 'Mya Cosmetics', page: 1, pageSize: 20, count: 1, matched: 1, totalVnd: '30000',
    projection: { money: true, notes: [], columns: [] }, rows: [{ id: 'r', code: 'HD000001', label: 'Khách lẻ', at, amountVnd: '30000' }], series: [], top10: [] });
  await page.route('**/api/v1/reports/snapshots', route => {
    inputs.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: snapshot(inputs.at(-1)!) });
  });
  await page.route('**/api/v1/reports/snapshots/*', route => route.fulfill({ json: snapshot(inputs.at(-1)!) }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/reports');
  await expect(page.getByRole('rowheader', { name: 'HD000001' })).toBeVisible();
  expect(inputs).toHaveLength(1);
  expect(inputs[0]!.report).toBe('DAILY_SALES');
  expect(inputs[0]!.from).toBe(inputs[0]!.to);
  const report = reportScreen(page), people = await report.open('Nhân viên');
  await expect(people.getByRole('checkbox', { name: 'Lan', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');

  await report.section('Hàng hóa');
  await expect(page.getByRole('heading', { level: 1, name: 'Báo cáo hàng hóa' })).toBeVisible();
  await expect.poll(() => inputs.at(-1)!.report).toBe('GOODS_SALES');
  await expect(page).toHaveURL(/\/reports\/goods/);
  const before = inputs.length;
  await pickDatePreset(page, 'Thời gian', 'Tháng trước');
  await expect.poll(() => inputs.length).toBe(before + 1);
  expect(inputs.at(-1)!.from.slice(-2)).toBe('01');
});

test('Hóa đơn: bật cột Còn phải thu mới xin tổng, hiện ở dòng tổng và báo khi chưa đối chiếu', async ({ page }) => {
  let columns = ['code', 'totalVnd'], total: string | null = '822000';
  const asked: (string | null)[] = [];
  const prefs = { availableColumns: ['code', 'totalVnd', 'receivableVnd'], defaultColumns: ['code', 'totalVnd'] };
  await open(page, invoiceReplies());
  await page.route('**/api/v1/sales-list-preferences/INVOICE', route => {
    if (route.request().method() === 'PUT') columns = (route.request().postDataJSON() as { columns: string[] }).columns;
    return route.fulfill({ json: { ...prefs, columns } });
  });
  await page.route('**/api/v1/invoices?*', route => {
    const want = new URL(route.request().url()).searchParams.get('receivableTotal'); asked.push(want);
    return route.fulfill({ json: { items: [invoice(1)], total: 1, page: 1, pageSize: 20, totals: { totalVnd: '40000', goodsVnd: '40000', shippingVnd: '0',
      grossVnd: '50000', discountVnd: '10000', paidVnd: '40000', ...(want && { receivableVnd: total }) } } });
  });
  await page.goto('/orders/invoices');
  await expect(page.getByRole('row', { name: /Tổng theo bộ lọc/ })).toBeVisible();
  expect(new Set(asked)).toEqual(new Set([null]));
  await page.getByRole('button', { name: 'Cấu hình cột' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('checkbox', { name: 'Còn phải thu' }).check();
  await dialog.getByRole('button', { name: 'Lưu cột' }).click();
  await expect(page.getByRole('row', { name: /Tổng theo bộ lọc/ })).toContainText('822.000');
  expect(asked.at(-1)).toBe('true');
  total = null;
  await page.reload();
  await expect(page.getByRole('row', { name: /Tổng theo bộ lọc/ })).toContainText('Chưa đối chiếu');
});

test('171.8 AC-EMP-34: report seller filter distinguishes duplicate names sharing an ID prefix', async ({ page }) => {
  const a='aabb1111-1111-4111-8111-111111111111',b='aabb2222-2222-4222-8222-222222222222';
  let renamed=false;
  await open(page,{});
  await page.route('**/api/v1/reports/filter-options',route=>route.fulfill({json:{truncated:false,customers:[],
    sellers:[{id:a,label:renamed?'Alpha đổi tên':'Zeta trùng tên'},{id:b,label:'Zeta trùng tên'}],creators:[],categories:[]}}));
  const inputs:{report:string;sellerIds?:string[]}[]=[];
  const snapshot=(filters:object)=>({id:id(71),filters,asOf:at,expiresAt:at,coverage:'POSTED_TEST',storeName:'Mya Cosmetics',page:1,pageSize:20,count:1,matched:1,totalVnd:'10000',
    projection:{money:true,notes:[],columns:[]},rows:[{id:'r',code:'HD000001',label:'Khách lẻ',at,amountVnd:'10000'}],series:[],top10:[]});
  await page.route('**/api/v1/reports/snapshots',route=>{
    inputs.push(route.request().postDataJSON());
    return route.fulfill({status:201,json:snapshot(inputs.at(-1)!)});
  });
  await page.route('**/api/v1/reports/snapshots/*',route=>route.fulfill({json:snapshot(inputs.at(-1)!)}));
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/reports');
  await expect(page.getByRole('rowheader',{name:'HD000001'})).toBeVisible();
  const report=reportScreen(page);
  const list=await report.open('Nhân viên');
  await expect(list.getByRole('checkbox',{name:'Zeta trùng tên (aabb1)',exact:true})).toHaveCount(1);await expect(list.getByRole('checkbox',{name:'Zeta trùng tên (aabb2)',exact:true})).toHaveCount(1);
  await page.keyboard.press('Escape');
  await report.pick('Nhân viên','Zeta trùng tên (aabb1)');
  await expect.poll(()=>inputs.at(-1)?.sellerIds).toEqual([a]);
  await report.pick('Nhân viên','Zeta trùng tên (aabb2)');
  await expect.poll(()=>inputs.at(-1)?.sellerIds).toEqual([b]);
  renamed=true;
  await page.reload();await expect(page.getByRole('rowheader',{name:'HD000001'})).toBeVisible();
  await report.open('Nhân viên');
  await expect(list.getByRole('checkbox',{name:'Alpha đổi tên',exact:true})).toHaveCount(1);
  await expect(list.getByRole('checkbox',{name:'Zeta trùng tên',exact:true})).toHaveCount(1);
  await page.keyboard.press('Escape');
  await report.pick('Nhân viên','Alpha đổi tên');
  await expect.poll(()=>inputs.at(-1)?.sellerIds).toEqual([a]);
});

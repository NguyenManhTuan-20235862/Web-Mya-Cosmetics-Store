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
    'receipt-list-columns': { columns: ['code', 'createdAt', 'supplier', 'completedAt', 'totalMinor', 'status'] },
    'purchase-receipts/directory': { items: [receipt], total: 1, page: 1, pageSize: 20, completedTotalMinor: '12500000' },
    'purchase-return-list-columns': { columns: ['code', 'receiptCode', 'supplier', 'createdAt', 'totalMinor', 'status'] },
    'purchase-returns': { items: [purchaseReturn], total: 1, page: 1, pageSize: 20, completedTotalMinor: '0' },
    'purchase-return-sources': { items: [receipt], total: 1, page: 1, pageSize: 20 },
    stocktakes: { items: [stocktake], total: 1, page: 1, pageSize: 20, hasMore: false, people: { creators: [] }, categories: [] },
    'stocktake-favorites': { ids: [] },
    'stocktake-list-columns': { columns: ['code', 'createdAt', 'totalActual', 'valueVnd', 'status'] },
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
  ['Bán hàng POS', '/orders/pos', 'Chưa có hàng.'],
  ['Nhập hàng', '/warehouse/receipts', 'PN000424'],
  ['Trả hàng nhập', '/warehouse/purchase-returns', 'THN000123'],
  ['Lập phiếu trả hàng nhập', '/warehouse/purchase-returns/new', 'PN000424'],
  ['Kiểm kho', '/inventory/stocktakes', 'KK000042'],
  ['Lập phiếu kiểm kho', '/inventory/stocktakes?new=1', 'Chưa có hàng'],
  ['Thiết lập giá', '/settings/goods/price-lists', 'Khuyến mãi cuối năm'],
  ['Lịch sử thao tác', '/settings/audit', 'Sửa hàng hóa'],
  ['Hóa đơn', '/orders/invoices', 'HD001286'],
  ['Trả hàng bán', '/orders/sales-returns', 'TH000058'],
  ['Xác nhận COD thực nhận', '/orders/delivery/cod', 'VD000340'],
  ['Phiếu đặt', '/orders/bookings', 'DH000208'],
  ['Vận đơn', '/orders/shipments', 'VD000340'],
  ['Quản lý giao hàng', '/orders/delivery', 'Số liệu theo trạng thái'],
  ['Tổng quan', '/', 'HD001286'],
  ['Khách hàng', '/customers', 'KH000031'],
  ['Nhân viên', '/employees', 'NV000001'],
  ['Sổ quỹ', '/cashbook', 'PT000430'],
  ['Báo cáo cuối ngày', '/reports', 'Chọn kỳ và lập báo cáo để bắt đầu.'],
  ['Thiết lập Đơn hàng', '/settings/orders', 'Phiếu đặt và tồn kho'],
  ['Thiết lập Giao hàng', '/settings/delivery', 'Chế độ bán mặc định'],
  ['Thiết lập Sổ quỹ', '/settings/cashbook', 'Chưa có quỹ.'],
] as const) {
  test(name + ' giữ bảng rộng trong khung cuộn, không kéo cả trang tràn ngang', async ({ page }) => {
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
  await expect(page.getByText('Tổng tiền hàng:')).toContainText('370.000');

  await page.getByRole('button', { name: 'Bán thường', exact: true }).click();
  await expect(page.getByLabel('Số lượng')).toHaveValue('2');
  for (const width of [1440, 1280, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(results).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ghi nhận hóa đơn' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), 'bề rộng ' + width).toBe(width);
  }
});

test('lập phiếu đặt tách khỏi danh sách và giữ hàng đang nhập khi quay lại', async ({ page }) => {
  await mock(page);
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto('/orders/bookings');
  const create = page.getByRole('button', { name: 'Lập phiếu đặt' });
  await create.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Lập phiếu đặt' })).toBeVisible();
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
  await expect(page.getByText('Tổng trong kỳ đã đối soát:')).toBeVisible();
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
  await expect(page.getByText('Không có nhân viên khớp bộ lọc.', { exact: true })).toBeVisible();
  const status = page.getByRole('combobox', { name: 'Trạng thái', exact: true });
  await expect(status).toHaveCount(0);
  await page.getByRole('button', { name: /^Bộ lọc/ }).click();
  await status.selectOption('inactive');
  await page.getByRole('button', { name: /Xem hồ sơ Đỗ Hội/ }).click();
  const profile = page.getByRole('region', { name: 'Hồ sơ Đỗ Hội', exact: true });
  await expect(profile.getByText('Đang khóa', { exact: true })).toBeVisible();
  await expect(profile.getByRole('button', { name: 'Kích hoạt lại', exact: true })).toBeVisible();
  await status.selectOption('active');
  await expect(page.getByText('Không có nhân viên khớp bộ lọc.', { exact: true })).toBeVisible();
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

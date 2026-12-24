import { expect, test, type Locator, type Page } from '@playwright/test';

const id = (n: number) => '30000000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = '2026-12-22T08:00:00Z';
const unit = { id: id(50), name: 'Chai' };
const longName = 'Serum dưỡng ẩm phục hồi da ban đêm dung tích lớn 50ml';
const sku = (n: number, extra: object = {}) => ({ id: id(n), sku: 'SP00000' + n, name: longName, onHand: 12, minStock: 5, maxStock: 40, salePrice: 1250000, costPrice: 800000,
  baseUnit: unit, active: true, starred: false, primaryImageId: null, barcode: '893000000000' + n, category: 'Chăm sóc da', brand: 'Mya', ...extra });

async function open(page: Page, path: string, replies: Record<string, unknown>) {
  const all: Record<string, unknown> = { units: [unit], 'product-attributes': [], ...replies,
    session: { id: id(99), role: 'ADMIN', displayName: 'Kiểm thử', permissions: [], enabledModules: ['goods', 'stocktake', 'sales', 'reports'], cashbookWorkspace: true } };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/v1/**', route => {
    const reply = all[new URL(route.request().url()).pathname.replace('/api/v1/', '')];
    return reply ? route.fulfill({ json: reply }) : route.fulfill({ status: 404, json: { detail: 'Không có dữ liệu thử' } });
  });
  await page.goto(path);
}

/** Bảng nằm gọn trong màn 390 px: vùng cuộn và trang đều không tràn ngang. */
async function fits(page: Page, region: Locator) {
  await expect(region.locator('tbody tr').first()).toBeVisible();
  expect(await region.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(390);
}
const label = (cell: Locator) => cell.evaluate(element => getComputedStyle(element, '::before').content);

test('Hàng hóa: thẻ có nhãn, chọn cả trang, đánh dấu sao và mở chi tiết', async ({ page }) => {
  await open(page, '/products', {
    'product-list-columns': { columns: ['image', 'sku', 'name', 'salePrice', 'costPrice', 'stock', 'reserved', 'status'] },
    'product-catalog': { items: [{ id: id(1), name: longName, isGroup: false, skus: [sku(1)] },
      { id: id(70), name: 'Son dưỡng', isGroup: true, skus: [sku(2, { name: 'Son dưỡng đỏ', onHand: 0 }), sku(3, { name: 'Son dưỡng hồng' })] }],
    page: 1, pageSize: 20, totalGroups: 2, totalSkus: 3 },
  });
  const table = page.getByRole('region', { name: 'Bảng hàng hóa có thể cuộn' });
  await fits(page, table);
  const price = table.locator('td[data-label="Giá bán"]').first();
  await expect(price).toContainText('1.250.000');
  expect(await label(price)).toBe('"Giá bán"');
  await table.getByRole('checkbox', { name: 'Chọn tất cả SKU trên trang' }).check();
  await expect(table.getByRole('checkbox', { name: 'Bỏ chọn SP000001' })).toBeChecked();
  await expect(table.getByRole('button', { name: 'Đánh dấu sao SP000001' })).toBeVisible();
  await table.getByRole('button', { name: 'Son dưỡng', exact: false }).first().click();
  await expect(table.getByRole('button', { name: 'Son dưỡng đỏ' })).toBeVisible();
  await fits(page, table);
  await table.getByRole('button', { name: longName }).click();
  await expect(table.getByRole('button', { name: longName })).toHaveAttribute('aria-expanded', 'true');
  await fits(page, table);
});

test('Xác nhận COD: nhập tiền và bỏ dòng ngay trong thẻ', async ({ page }) => {
  await open(page, '/orders/delivery/cod', { 'delivery/cod': { accounts: [], shipments: [{ id: id(13), version: 1, code: 'VD000340', invoiceCode: 'HD001286', remainingVnd: '420000', carrierDebtVnd: '0' }] } });
  await page.getByRole('button', { name: /^VD000340/ }).click();
  const table = page.getByRole('region', { name: 'Khoản COD ghi nhận' });
  await fits(page, table);
  await table.getByRole('textbox', { name: 'Tiền thực vào quỹ VD000340' }).fill('400000');
  expect(await label(table.locator('td[data-label="COD còn lại"]'))).toBe('"COD còn lại"');
  await table.getByRole('button', { name: 'Bỏ VD000340' }).click();
  await expect(table.getByText('Chọn vận đơn ở trên')).toBeVisible();
});

test('Báo cáo: mỗi chứng từ là một thẻ', async ({ page }) => {
  const report = { id: id(20), count: 1, matched: 1, page: 1, pageSize: 20, totalVnd: '1250000', asOf: at,
    filters: { report: 'DAILY_SALES', from: '2026-12-22', to: '2026-12-22' },
    projection: { money: true, notes: [], stats: [], columns: [{ label: 'Khách hàng', money: false }, { label: 'Khách đã trả', money: true }] },
    rows: [{ id: id(21), code: 'HD000001', label: longName, at, amountVnd: '1250000', values: ['Khách lẻ', '1250000'], source: null }] };
  await open(page, '/reports', { 'reports/snapshots': report, ['reports/snapshots/' + id(20)]: report });
  const table = page.getByRole('region', { name: 'Bảng báo cáo' });
  await fits(page, table);
  expect(await label(table.locator('td[data-label="Khách đã trả"]'))).toBe('"Khách đã trả"');
});

test('Thiết lập giá, Lịch sử thao tác và Người dùng không phải vuốt ngang', async ({ page }) => {
  const actor = { items: [{ id: id(31), actorId: id(99), actor: 'Admin', actorSnapshot: true, feature: 'product', action: 'product.update', at, entityId: id(1),
    details: { before: { price: '1000' }, after: { price: '2000' } } }], total: 1, page: 1, pageSize: 20, actors: [], actions: [] };
  const account = { id: id(40), role: 'STAFF', displayName: 'Nhân viên bán hàng thử', isSelf: false, active: true, employee: null, username: 'nhan-vien-ban-hang', phone: null, email: null };
  await open(page, '/settings/goods/price-lists', {
    'price-lists': [{ id: id(30), name: 'Ưu đãi cuối năm', active: true, startsAt: '2020-01-01T00:00:00Z', endsAt: '2090-01-01T00:00:00Z' }],
    ['price-lists/' + id(30) + '/items']: { page: 1, hasNext: false, items: [{ productId: id(1), sku: 'SP000001', name: longName, active: true, unitId: unit.id, unitName: 'Chai', commonPriceVnd: 1250000, specialPriceVnd: 1100000 }] },
    'settings/audit/columns': { columns: ['actor', 'feature', 'time', 'detail', 'action', 'ip'] }, 'settings/audit': actor,
    users: { items: [account], page: 1, pageSize: 20, total: 1, hasMore: false },
  });
  await fits(page, page.getByRole('region', { name: 'Danh sách bảng giá phụ' }));
  await page.getByRole('button', { name: 'Xem mặt hàng' }).click();
  const prices = page.getByRole('region', { name: 'Danh sách giá', exact: true });
  await fits(page, prices);
  await expect(prices.getByRole('button', { name: 'Công thức' })).toBeVisible();

  await page.goto('/settings/audit');
  const history = page.getByRole('region', { name: 'Bảng lịch sử thao tác' });
  await fits(page, history);
  await history.getByRole('button', { name: 'Admin' }).click();
  await expect(history.getByText('1000 → 2000')).toBeVisible();
  await fits(page, history);

  await page.goto('/settings/users');
  await fits(page, page.getByRole('region', { name: 'Bảng tài khoản' }));
});

test('Danh mục hàng hóa và Đơn vị tính vừa màn điện thoại', async ({ page }) => {
  await open(page, '/settings/goods/units', { units: [{ ...unit, name: 'Hộp quà tặng cỡ lớn', skuCount: 1234 }],
    'catalog-settings/categories': [{ id: id(60), kind: 'categories', name: 'Chăm sóc da mặt', skuCount: 0, parentId: null, sortOrder: 0 },
      { id: id(61), kind: 'categories', name: 'Dưỡng ẩm ban đêm', skuCount: 1234, parentId: id(60), sortOrder: 0 }] });
  await fits(page, page.getByRole('region', { name: 'Danh mục đơn vị tính' }));
  await page.goto('/settings/goods/categories');
  await fits(page, page.getByRole('region', { name: /^Danh mục/ }));
});

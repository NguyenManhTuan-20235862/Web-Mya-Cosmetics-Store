import { expect, test, type Page } from '@playwright/test';

const id = (n: number) => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = '2026-12-17T09:10:00Z';
const supplier = 'Công ty TNHH Thương mại và Xuất nhập khẩu Bình Minh Sài Gòn';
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
    session: {enabledModules:['goods','stocktake'], id: id(9), role: 'ADMIN', displayName: 'Quản trị', permissions: [], stocktakeWorkspace: true },
    'receipt-list-columns': { columns: ['code', 'createdAt', 'supplier', 'completedAt', 'totalMinor', 'status'] },
    'purchase-receipts/directory': { items: [receipt], total: 1, page: 1, pageSize: 20, completedTotalMinor: '12500000' },
    'purchase-return-list-columns': { columns: ['code', 'receiptCode', 'supplier', 'createdAt', 'totalMinor', 'status'] },
    'purchase-returns': { items: [purchaseReturn], total: 1, page: 1, pageSize: 20, completedTotalMinor: '0' },
    'purchase-return-sources': { items: [receipt], total: 1, page: 1, pageSize: 20 },
    stocktakes: { items: [stocktake], total: 1, page: 1, pageSize: 20, hasMore: false, people: { creators: [] }, categories: [] },
    'stocktake-favorites': { ids: [] },
    'stocktake-list-columns': { columns: ['code', 'createdAt', 'totalActual', 'valueVnd', 'status'] },
    'price-lists': [{ id: id(4), name: 'Khuyến mãi cuối năm', active: true, startsAt: '2020-01-01T00:00:00Z', endsAt: '2090-01-01T00:00:00Z', formula: null }],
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
  ['Nhập hàng', '/warehouse/receipts', 'PN000424'],
  ['Trả hàng nhập', '/warehouse/purchase-returns', 'THN000123'],
  ['Lập phiếu trả hàng nhập', '/warehouse/purchase-returns/new', 'PN000424'],
  ['Kiểm kho', '/inventory/stocktakes', 'KK000042'],
  ['Lập phiếu kiểm kho', '/inventory/stocktakes?new=1', 'Chưa có hàng'],
  ['Thiết lập giá', '/settings/goods/price-lists', 'Khuyến mãi cuối năm'],
  ['Lịch sử thao tác', '/settings/audit', 'Sửa hàng hóa'],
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

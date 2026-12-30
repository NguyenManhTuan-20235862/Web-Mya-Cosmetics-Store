import { expect, test } from '@playwright/test';

const id = '10000000-0000-4000-8000-000000000001';
const account = '10000000-0000-4000-8000-000000000002';
const other = '10000000-0000-4000-8000-000000000003';
const time = '2026-12-17T11:00:00.000Z';
const draft = { id, code: 'KK000042', status: 'BALANCED', note: '', creator: 'Kho thử', creatorId: account,
  createdAt: time, updatedAt: time, finalizedAt: time, finalizedBy: account, finalizedByName: 'Kho thử', version: 2,
  cancelReason: null, valueVnd: null, lineCount: 1, countedCount: 1, differenceCount: 1, totalActual: 1, netDelta: -1,
  totalIncrease: 0, totalDecrease: 1, increaseValueVnd: null, decreaseValueVnd: null,
  canEdit: false, canEditNote: false, canUpdateNote: false, canCopy: false, canBalance: false, canCancel: false };

test('production frontend hides the route if the connected API has disabled stocktake', async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods'], id: account, displayName: 'Admin thử',
    role: 'ADMIN', permissions: [], stocktakeWorkspace: false } }));
  await page.route('**/api/v1/product-catalog**', route => route.fulfill({ json: { groups: [], totalSkus: 0 } }));
  await page.goto('/inventory/stocktakes');
  await expect(page.getByRole('navigation', { name: 'Quản lý' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Quản lý' }).getByRole('link', { name: 'Kiểm kho', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Phiếu kiểm kho', exact: true })).toHaveCount(0);
});

test('production frontend displays a scoped mobile list, persists a favorite and hides staff-only unavailable controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'], id: account, displayName: 'Kho thử',
    role: 'STAFF', permissions: ['stocktake.view'], stocktakeWorkspace: true } }));
  await page.route('**/api/v1/stocktakes?**', route => route.fulfill({ json: {
    items: [draft], total: 1, page: 1, pageSize: 20, hasMore: false, people: { creators: [] }, categories: [],
  } }));
  let starred = false;
  await page.route('**/api/v1/stocktake-favorites', route => route.fulfill({ json: { ids: starred ? [id] : [] } }));
  await page.route('**/api/v1/stocktakes/*/favorite', async route => {
    starred = route.request().postDataJSON().starred === true;
    await route.fulfill({ json: { id, starred } });
  });
  let columns = ['code', 'createdAt', 'status'];
  await page.route('**/api/v1/stocktake-list-columns', async route => {
    if (route.request().method() === 'PUT') columns = route.request().postDataJSON().columns;
    await route.fulfill({ json: { columns } });
  });
  await page.route('**/api/v1/stocktakes/' + id, route => route.fulfill({ json: { ...draft, lines: [{
    id, productId: id, sku: 'SON42', name: 'Son đỏ', unit: 'Thỏi', unitId: id, active: true, onHand: 2,
    version: 7, actual: 1, currentSku: null, difference: -1,
  }, {
    id: other, productId: other, sku: 'SON43', name: 'Son hồng', unit: 'Thỏi', unitId: id, active: true, onHand: 3,
    version: 7, actual: 3, currentSku: null, difference: 0,
  }] } }));

  await page.goto('/inventory/stocktakes');
  await expect(page.getByRole('heading', { name: 'Phiếu kiểm kho', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Kiểm kho', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Xuất file' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Đánh dấu ' + draft.code, exact: true }).click();
  await expect(page.getByRole('button', { name: 'Bỏ đánh dấu ' + draft.code, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: draft.code, exact: true }).click();
  await expect(page.locator('.work-detail-head').filter({ hasText: draft.code }).getByText('Đã cân bằng')).toBeVisible();
  await expect(page.getByRole('button', { name: 'In', exact: true })).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Tìm tên hàng trong phiếu' }).fill('không tồn tại');
  await expect(page.getByText('Không tìm thấy hàng phù hợp.')).toBeVisible();
  await expect(page.getByText('Số lượng chênh lệch', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cấu hình cột' }).click();
  await expect(page.getByRole('checkbox', { name: 'Giá trị lệch', exact: true })).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'SL thực tế', exact: true }).check();
  await page.getByRole('button', { name: 'Lưu cột', exact: true }).click();
  await expect(page.locator('td[data-label="SL thực tế"]').first()).toBeVisible();
  expect(await page.locator('html').evaluate(node => node.scrollWidth)).toBe(390);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Bỏ đánh dấu ' + draft.code })).toBeVisible();
  await expect(page.locator('td[data-label="SL thực tế"]').first()).toBeVisible();
});

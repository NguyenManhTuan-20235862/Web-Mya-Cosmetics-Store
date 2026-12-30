import { expect, test, type Page } from '@playwright/test';

const id = (n: number) => '40000000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = '2026-12-24T03:00:00Z';
const supplier = { id: id(1), name: 'Nhà cung cấp thử', code: 'NCC000001', phone: '0900000001', email: null, address: null, province: null, ward: null,
  groupId: null, groupName: null, notes: null, companyName: null, taxCode: null, identityNumber: null, createdByName: 'Quản trị', createdAt: at, version: 1 };

async function mock(page: Page) {
  const replies: Record<string, unknown> = {
    session: { enabledModules: ['goods', 'stocktake', 'sales', 'reports'], id: id(99), role: 'ADMIN', displayName: 'Quản trị', permissions: [],
      stocktakeWorkspace: true, cashbookWorkspace: true, supplierDebtWorkspace: true, trialMode: true },
    'price-lists': [], 'price-list-matrix/columns': { columns: ['sku', 'name', 'unit'] }, 'price-list-matrix': { items: [], total: 0, page: 1, pageSize: 20 },
    'catalog-settings/categories': [], 'supplier-groups': [], 'supplier-list-columns': { columns: ['code', 'name', 'phone', 'grossVnd', 'debtVnd'] },
    suppliers: { items: [supplier], total: 1, page: 1, pageSize: 20 }, ['suppliers/' + supplier.id]: supplier,
    'supplier-finance': { items: [{ id: supplier.id, grossVnd: '1000', netVnd: '1000', debtVnd: '1000' }], totals: { grossVnd: '1000', netVnd: '1000', debtVnd: '1000' }, openingVerified: false },
    'settings/customers': { required: [], version: 1 },
  };
  await page.route('**/api/v1/**', route => {
    const path = new URL(route.request().url()).pathname.replace('/api/v1/', '');
    return route.fulfill(path in replies ? { json: replies[path] } : { status: 404, json: { detail: 'Không có dữ liệu thử.' } });
  });
}

test('tạo bảng giá: đóng khi còn nội dung thì hỏi, đóng xong trả focus về nút mở', async ({ page }) => {
  await mock(page);
  const sent: unknown[] = [];
  await page.route('**/api/v1/price-lists', route => {
    if (route.request().method() !== 'POST') return route.fallback();
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: { id: id(5), name: 'Giá sỉ', active: false, startsAt: at, endsAt: at, formula: null } });
  });
  await page.goto('/settings/goods/price-lists');
  await expect(page.getByLabel('Tên bảng giá')).toHaveCount(0);
  const open = page.getByRole('button', { name: 'Bảng giá', exact: true });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Tạo bảng giá' });
  await dialog.getByLabel('Tên bảng giá').fill('Giá sỉ');
  await page.keyboard.press('Escape');
  await dialog.getByRole('button', { name: 'Tiếp tục chỉnh' }).click();
  await expect(dialog.getByLabel('Tên bảng giá')).toHaveValue('Giá sỉ');
  await page.keyboard.press('Escape');
  await dialog.getByRole('button', { name: 'Bỏ thay đổi' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
  await open.click();
  await dialog.getByLabel('Tên bảng giá').fill('Giá sỉ');
  await dialog.getByRole('radio', { name: 'Chưa áp dụng' }).check();
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('Đã tạo bảng giá Giá sỉ.')).toBeVisible();
  expect(sent).toEqual([{ name: 'Giá sỉ', active: false }]);
});

test('nhà cung cấp trên điện thoại: dòng tổng gọn, ô lọc đủ rộng, mục trống gom một dòng', async ({ page }) => {
  await mock(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/purchase/suppliers');
  const total = page.locator('tr.work-total');
  await expect(total).toContainText('Tổng theo bộ lọc');
  await expect(total).not.toContainText('∑');
  await expect(total.locator('td[data-label="Mã nhà cung cấp"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Bộ lọc', exact: true }).click();
  const from = (await page.getByLabel('Tổng mua từ (₫)').boundingBox())!, to = (await page.getByLabel('Tổng mua tới (₫)').boundingBox())!;
  for (const box of [from, to]) expect(box.x + box.width).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: /^Bộ lọc/ }).click();
  await page.getByRole('button', { name: 'Nhà cung cấp thử' }).click();
  const profile = page.getByRole('region', { name: 'Chi tiết nhà cung cấp' });
  await expect(profile.getByText('Chưa có ghi chú')).toBeVisible();
  await expect(profile.getByRole('button', { name: 'Thêm thông tin xuất hóa đơn' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('lập phiếu kiểm trên điện thoại: ô tìm hàng rộng hết hàng', async ({ page }) => {
  await mock(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/inventory/stocktakes?new=1');
  const search = page.getByRole('searchbox', { name: 'Tìm theo mã, tên hoặc mã vạch' });
  expect((await search.boundingBox())!.width).toBeGreaterThan(300);
});

test('menu Thiết lập chia nhóm, đủ các nhóm, và nói rõ khi tích là lưu', async ({ page }) => {
  await mock(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/settings/customers');
  const menu = page.getByRole('navigation', { name: 'Thiết lập', exact: true });
  for (const [group, link] of [['Quản lý', 'Hàng hóa'], ['Tiện ích', 'Giao hàng'], ['Cửa hàng', 'Quản lý người dùng'], ['Dữ liệu', 'Lịch sử thao tác']])
    await expect(menu.getByRole('group', { name: group! }).getByRole('link', { name: link!, exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByText(/Tự lưu ngay khi bật hoặc tắt/)).toBeVisible();
  const banner = (await page.getByText('Bản dùng thử, dữ liệu mẫu').boundingBox())!, body = (await page.locator('.goods-settings-layout').boundingBox())!;
  expect(body.y - banner.y - banner.height).toBeGreaterThanOrEqual(12);
});

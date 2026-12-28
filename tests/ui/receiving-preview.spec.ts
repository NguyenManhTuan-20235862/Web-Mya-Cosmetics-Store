import {uiPreviewUrl} from './ui-preview-url.js';
import { expect, test } from '@playwright/test';

test('opens Mua hàng, filters, pages and expands mock receipts', async ({ page }) => {
  const apiRequests: string[] = [];
  await page.route('**/api/**', route => {
    apiRequests.push(route.request().method());
    return route.abort();
  });
  await page.setViewportSize({ width: 1440, height: 650 });
  await page.goto(uiPreviewUrl + '/products');
  await page.getByRole('link', { name: 'Mua hàng', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nhập hàng', exact: true })).toBeVisible();
  await expect(page.getByText('Dữ liệu mẫu', { exact: true })).toBeVisible();
  const pager = page.getByRole('navigation', { name: 'Phân trang phiếu nhập' });
  await expect(pager).toContainText('1 – 15 trong 17 phiếu nhập');
  await expect(page.getByRole('columnheader', { name: 'Người tạo' })).toHaveCount(0);
  await expect(page.getByRole('columnheader', { name: 'Mã NCC' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Cần trả NCC' })).toBeVisible();
  const summary = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Tổng cần trả nhà cung cấp' }) });
  await expect(summary.getByRole('cell', { name: '16.681.000 ₫' })).toBeVisible();
  await expect(page.getByText('Tổng theo bộ lọc', { exact: true })).toHaveCount(0);
  await pager.getByRole('button', { name: 'Trang cuối' }).click();
  await expect(pager).toContainText('16 – 17 trong 17 phiếu nhập');
  const filters = page.getByRole('complementary', { name: 'Bộ lọc phiếu nhập' });
  await expect(filters.getByRole('checkbox', { name: 'Phiếu tạm' })).toBeChecked();
  await expect(filters.getByRole('checkbox', { name: 'Đã nhập hàng' })).toBeChecked();
  await expect(filters.getByRole('checkbox', { name: 'Đã hủy' })).not.toBeChecked();
  const posted = filters.getByRole('checkbox', { name: 'Đã nhập hàng' });
  await posted.click();
  await expect(posted).not.toBeChecked();
  const customPeriod = filters.getByRole('radio', { name: 'Tùy chỉnh' });
  await customPeriod.click();
  await expect(customPeriod).toBeChecked();
  await filters.getByLabel('Từ ngày').fill('2026-11-23');
  await expect(page).not.toHaveURL(/page=/);
  await expect(page.getByRole('cell', { name: 'Đã nhập hàng' })).toHaveCount(0);
  const search = page.getByRole('searchbox', { name: 'Tìm phiếu nhập' });
  await search.fill('PN000019');
  await expect(summary.getByRole('cell', { name: '2.340.000 ₫' })).toBeVisible();
  const row = page.getByRole('button', { name: 'PN000019', exact: true });
  await row.press('Enter');
  await expect(row).toHaveAttribute('aria-expanded', 'true');
  const detail = page.getByRole('region', { name: 'Chi tiết PN000019' });
  await expect(detail.getByRole('heading', { name: 'Hàng trên phiếu' })).toBeVisible();
  await expect(detail.getByText('Người tạo', { exact: true })).toBeVisible();
  await expect(detail.getByRole('columnheader', { name: 'Giá nhập' })).toBeVisible();
  await detail.getByRole('searchbox', { name: 'Tìm mã hàng trong phiếu' }).fill('MYA-001');
  await expect(detail.getByRole('cell', { name: 'MYA-002', exact: true })).toHaveCount(0);
  await detail.getByRole('button', { name: 'Lịch sử thanh toán' }).click();
  await expect(detail.getByText('Còn phải trả')).toBeVisible();
  await detail.getByRole('button', { name: 'Lịch sử trả hàng' }).click();
  await expect(detail.getByText('Chưa có phiếu trả hàng.')).toBeVisible();
  await detail.getByRole('button', { name: 'Lịch sử chiết khấu' }).click();
  await expect(detail.getByText('Chưa có chiết khấu.')).toBeVisible();
  await search.fill('PN-khong-ton-tai');
  await expect(page.getByText('Không có phiếu nhập phù hợp.')).toBeVisible();
  await filters.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(pager).toContainText('1 – 15 trong 17 phiếu nhập');

  const table = page.getByRole('region', { name: 'Bảng phiếu nhập có thể cuộn' });
  const controls = [
    [
      table.getByRole('columnheader', { name: 'Đánh dấu sao' }).locator('svg'),
      table.getByRole('button', { name: 'Đánh dấu sao PN000019', exact: true }).locator('svg'),
    ],
    [
      table.getByRole('checkbox', { name: 'Chọn tất cả phiếu trên trang' }),
      table.getByRole('checkbox', { name: 'Chọn PN000019', exact: true }),
    ],
  ];
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 640 });
    await expect(pager).toBeInViewport();
    for (const [header, row] of controls) {
      const headBox = await header.boundingBox();
      const rowBox = await row.boundingBox();
      if (!headBox || !rowBox) throw new Error('Expected both table controls to be visible.');
      expect(Math.abs(headBox.x + headBox.width / 2 - rowBox.x - rowBox.width / 2)).toBeLessThan(1);
    }
    expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]))
      .toEqual([width, 640]);
  }
  expect(apiRequests).toEqual([]);
});

test('shares toolbar and filter space and supports advanced search, selection and stars locally', async ({ page }) => {
  await page.route('**/api/**', route => route.abort());
  await page.setViewportSize({ width: 1440, height: 780 });
  await page.goto(uiPreviewUrl + '/products');
  const productFilters = page.getByRole('complementary', { name: 'Bộ lọc', exact: true });
  await expect(productFilters).toBeVisible();
  const productBounds = await productFilters.boundingBox();
  await page.getByRole('link', { name: 'Mua hàng', exact: true }).click();
  const filters = page.getByRole('complementary', { name: 'Bộ lọc phiếu nhập' });
  await expect(filters).toBeVisible();
  expect((await filters.boundingBox())?.width).toBe(productBounds?.width);
  expect((await filters.boundingBox())?.x).toBe(productBounds?.x);

  const actions = page.getByRole('group', { name: 'Thao tác phiếu nhập' });
  for (const label of ['Xuất file', 'Hiển thị cột', 'Cài đặt', 'Trợ giúp']) {
    await expect(actions.getByRole('button', { name: label, exact: true })).toBeVisible();
  }
  const search = page.getByRole('button', { name: 'Tìm kiếm nâng cao' });
  await search.press('Enter');
  const panel = page.getByRole('form', { name: 'Tìm kiếm nâng cao phiếu nhập' });
  await expect(panel.getByLabel('Theo mã phiếu nhập')).toBeFocused();
  await panel.getByRole('button', { name: 'Mở rộng' }).click();
  await expect(panel.getByLabel('Theo số hóa đơn đầu vào')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(search).toBeFocused();
  await search.click();
  await panel.getByLabel('Theo mã, tên hàng').fill('MYA-001');
  await panel.getByLabel('Theo mã, tên NCC').fill('NCC0001');
  await panel.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect(page).toHaveURL(/item=MYA-001/);
  await expect(page.getByRole('button', { name: 'PN000018', exact: true })).toHaveCount(0);

  const checkbox = page.getByRole('checkbox', { name: 'Chọn PN000019', exact: true });
  const checkAll = page.getByRole('checkbox', { name: 'Chọn tất cả phiếu trên trang' });
  const star = page.getByRole('button', { name: 'Đánh dấu sao PN000019' });
  await checkbox.check();
  await expect(checkAll).toHaveJSProperty('indeterminate', true);
  await checkAll.check();
  await expect(checkbox).toBeChecked();
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'Chi tiết PN000019' })).toBeHidden();
  await filters.hover();
  await page.getByRole('button', { name: 'Ẩn bộ lọc' }).click();
  await expect(filters).toBeHidden();
  await page.getByRole('button', { name: 'Hiện bộ lọc' }).click();
  await expect(filters).toBeVisible();
});

test('opens a standalone sample receipt form and updates line totals locally', async ({ page }) => {
  const apiRequests: string[] = [];
  await page.route('**/api/**', route => {
    apiRequests.push(route.request().method());
    return route.abort();
  });
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto(uiPreviewUrl + '/warehouse/receipts');
  await page.getByRole('link', { name: 'Tạo phiếu nhập' }).click();
  await expect(page.getByRole('heading', { name: 'Lập phiếu nhập', exact: true })).toBeVisible();
  await page.getByLabel('Nhà cung cấp', { exact: true }).selectOption('Lotus Distribution');
  await page.getByRole('searchbox', { name: 'Tìm hàng để nhập' }).fill('MYA-001');
  await page.getByRole('button', { name: /MYA-001/ }).click();
  await page.getByLabel('Số lượng MYA-001').fill('2');
  await expect(page.getByLabel('Tổng tiền hàng')).toHaveText('208.000 ₫');
  await page.getByLabel('Giảm giá MYA-001').fill('8000');
  await expect(page.getByLabel('Tổng tiền hàng')).toHaveText('200.000 ₫');
  await page.getByLabel('Giảm giá toàn phiếu').fill('12000');
  await expect(page.getByLabel('Cần trả nhà cung cấp')).toHaveText('188.000 ₫');
  await expect(page.getByRole('button', { name: 'Lưu tạm' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Hoàn thành' })).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('link', { name: 'Về danh sách' }).click();
  await expect(page.getByRole('heading', { name: 'Nhập hàng', exact: true })).toBeVisible();
  expect(apiRequests).toEqual([]);
});

test('fills the desktop with a receipt workspace and an independently collapsible summary', async ({ page }) => {
  await page.route('**/api/**', route => route.abort());
  await page.setViewportSize({ width: 1440, height: 720 });
  await page.goto(uiPreviewUrl + '/warehouse/receipts/new');
  const lines = page.getByRole('region', { name: 'Dòng nhập có thể cuộn' });
  const summary = page.getByRole('region', { name: 'Thông tin phiếu' });
  await expect(lines.getByRole('columnheader', { name: 'ĐVT' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Thêm sản phẩm từ tệp Excel' })).toBeVisible();
  await page.locator('input[type=file]').setInputFiles({
    name: 'phieu-nhap-mau.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.alloc(0),
  });
  await expect(page.getByText('Đã chọn phieu-nhap-mau.xlsx')).toBeVisible();
  await page.keyboard.press('F3');
  await expect(page.getByRole('searchbox', { name: 'Tìm hàng để nhập' })).toBeFocused();
  const listBounds = await lines.boundingBox();
  const summaryBounds = await summary.boundingBox();
  if (!listBounds || !summaryBounds) throw new Error('Expected both receipt panes to be visible.');
  expect(listBounds.x + listBounds.width).toBeLessThanOrEqual(summaryBounds.x);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(720);
  await expect(page.getByRole('button', { name: 'Hoàn thành' })).toBeInViewport();

  const invoice = summary.getByLabel('Số hóa đơn đầu vào');
  await invoice.fill('HD123');
  await page.getByRole('button', { name: 'Thu gọn thông tin phiếu' }).click();
  await expect(summary).toBeHidden();
  expect((await lines.boundingBox())?.width).toBeGreaterThan(listBounds.width);
  await page.getByRole('button', { name: 'Mở thông tin phiếu' }).click();
  await expect(summary).toBeVisible();
  await expect(invoice).toHaveValue('HD123');
});

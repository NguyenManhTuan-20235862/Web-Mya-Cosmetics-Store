import {uiPreviewUrl} from './ui-preview-url.js';
import { expect, test } from '@playwright/test';

test('opens Đơn hàng → Hóa đơn and filters and pages the local list', async ({ page }) => {
  const apiCalls: string[] = [];
  await page.route('**/api/**', route => {
    apiCalls.push(route.request().method());
    return route.abort();
  });
  await page.setViewportSize({ width: 1440, height: 720 });
  await page.goto(uiPreviewUrl + '/products');
  await page.getByRole('link', { name: 'Đơn hàng', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hóa đơn', exact: true })).toBeVisible();
  const table = page.getByRole('region', { name: 'Bảng hóa đơn có thể cuộn' });
  for (const label of ['Mã hóa đơn', 'Thời gian', 'Mã trả hàng', 'Mã KH', 'Khách hàng', 'Tổng tiền hàng']) {
    await expect(table.getByRole('columnheader', { name: label, exact: true })).toBeAttached();
  }
  await expect(table.getByText('Tổng theo bộ lọc', { exact: true })).toHaveCount(0);
  const pager = page.getByRole('navigation', { name: 'Phân trang hóa đơn' });
  await expect(pager).toContainText('1 – 15 trong 20 hóa đơn');
  await pager.getByRole('button', { name: 'Trang cuối' }).click();
  await expect(pager).toContainText('16 – 20 trong 20 hóa đơn');

  const filters = page.getByRole('complementary', { name: 'Bộ lọc hóa đơn' });
  for (const label of ['Trạng thái giao hàng', 'Đối tác giao hàng', 'Khu vực giao hàng', 'Phương thức thanh toán',
    'Người tạo', 'Người bán', 'Bảng giá', 'Kênh bán']) {
    await expect(filters.getByRole('combobox', { name: label, exact: true })).toBeAttached();
  }
  const period = filters.getByRole('group', { name: 'Thời gian', exact: true });
  await period.getByRole('radio', { name: 'Tùy chỉnh' }).click();
  await period.getByLabel('Từ ngày').fill('2026-11-24');
  await expect(pager).toContainText('1 – 1 trong 1 hóa đơn');
  await filters.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(pager).toContainText('1 – 15 trong 20 hóa đơn');

  const shipped = filters.getByRole('checkbox', { name: 'Giao hàng', exact: true });
  await shipped.click();
  await expect(shipped).not.toBeChecked();
  await expect(pager).toContainText('1 – 9 trong 9 hóa đơn');
  await filters.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(pager).toContainText('1 – 15 trong 20 hóa đơn');

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 720 });
    await expect(pager).toBeInViewport();
    expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]))
      .toEqual([width, 720]);
  }
  expect(apiCalls).toEqual([]);
});

test('searches by line item and customer, selects and stars independently, and expands invoice details', async ({ page }) => {
  await page.route('**/api/**', route => route.abort());
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(uiPreviewUrl + '/orders/invoices');

  const actions = page.getByRole('group', { name: 'Thao tác hóa đơn' });
  for (const label of ['Tạo mới', 'Import file', 'Xuất file', 'Thao tác khác', 'Hiển thị cột', 'Cài đặt', 'Trợ giúp']) {
    await expect(actions.getByRole('button', { name: label, exact: true })).toBeVisible();
  }
  await actions.getByRole('button', { name: 'Tạo mới', exact: true }).click();
  await expect(actions.getByRole('link', { name: 'Tạo hóa đơn bán' })).toHaveAttribute('href', '/orders/invoices/new');
  await page.keyboard.press('Escape');
  await expect(actions.getByRole('link', { name: 'Tạo hóa đơn bán' })).toBeHidden();

  const search = page.getByRole('button', { name: 'Tìm kiếm nâng cao' });
  await search.press('Enter');
  const panel = page.getByRole('form', { name: 'Tìm kiếm nâng cao hóa đơn' });
  await expect(panel.getByLabel('Theo mã hóa đơn')).toBeFocused();
  await panel.getByRole('button', { name: 'Mở rộng' }).click();
  await expect(panel.getByLabel('Theo mã trả hàng')).toBeVisible();
  await panel.getByLabel('Theo mã hóa đơn').fill('HD000024');
  await panel.getByLabel('Theo mã, tên hàng').fill('MYA-001');
  await panel.getByLabel('Theo mã, tên, số điện thoại khách hàng').fill('000-000-0101');
  await panel.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(search).toBeFocused();
  await expect(page.getByRole('navigation', { name: 'Phân trang hóa đơn' })).toContainText('1 – 1 trong 1 hóa đơn');

  const checkbox = page.getByRole('checkbox', { name: 'Chọn HD000024', exact: true });
  const star = page.getByRole('button', { name: 'Đánh dấu sao HD000024', exact: true });
  const headerStar = page.getByRole('columnheader', { name: 'Đánh dấu sao', exact: true }).locator('svg');
  const head = await headerStar.boundingBox();
  const row = await star.locator('svg').boundingBox();
  if (!head || !row) throw new Error('Expected both stars to be visible');
  expect(Math.abs(head.x + head.width / 2 - row.x - row.width / 2)).toBeLessThan(1);
  await page.getByRole('checkbox', { name: 'Chọn tất cả hóa đơn trên trang' }).check();
  await expect(checkbox).toBeChecked();
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  const detail = page.getByRole('region', { name: 'Chi tiết HD000024' });
  await expect(detail).toBeHidden();
  await page.getByRole('button', { name: 'HD000024', exact: true }).press('Enter');
  await expect(detail.getByRole('cell', { name: 'MYA-001', exact: true })).toBeVisible();
  await detail.getByRole('button', { name: 'Thanh toán' }).click();
  await expect(detail.getByText('Còn phải thu')).toBeVisible();
  await expect(checkbox).toBeChecked();
});

test('opens the existing sales form from the header and keeps the action visible when navigation is collapsed', async ({ page }) => {
  const base = uiPreviewUrl;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base + '/orders/invoices?q=HD000024');
  const sale = page.getByRole('banner').getByRole('link', { name: 'Bán hàng', exact: true });
  await expect(sale).toHaveAttribute('href', '/orders/invoices/new?q=HD000024');
  await sale.click();
  await expect(page).toHaveURL(base + '/orders/invoices/new?q=HD000024');
  await expect(page.getByRole('heading', { name: 'Lập hóa đơn bán', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Về danh sách hóa đơn' }).click();
  await expect(page).toHaveURL(base + '/orders/invoices?q=HD000024');

  await page.setViewportSize({ width: 390, height: 720 });
  await page.goto(base + '/reports?orientation=landscape');
  const banner = page.getByRole('banner');
  const menu = banner.getByRole('button', { name: 'Menu' });
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(sale).toBeInViewport();
  await expect(sale).toHaveAttribute('href', '/orders/invoices/new');
  await sale.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Lập hóa đơn bán', exact: true })).toBeVisible();
});


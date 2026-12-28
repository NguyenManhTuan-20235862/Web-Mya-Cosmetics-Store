import {uiPreviewUrl} from './ui-preview-url.js';
import { expect, test } from '@playwright/test';

const preview = uiPreviewUrl;

test('opens the customer list with the requested columns and filters, without a star column', async ({ page }) => {
  const apiCalls: string[] = [];
  await page.route('**/api/**', route => {
    apiCalls.push(route.request().method());
    return route.abort();
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(preview + '/orders/invoices');
  await page.getByRole('link', { name: 'Khách hàng', exact: true }).click();
  await expect(page).toHaveURL(preview + '/customers');
  await expect(page.getByRole('heading', { name: 'Khách hàng', exact: true })).toBeVisible();
  const table = page.getByRole('region', { name: 'Bảng khách hàng có thể cuộn' });
  await expect(table.getByRole('columnheader')).toHaveCount(7);
  for (const label of ['Mã khách hàng', 'Tên khách hàng', 'Điện thoại', 'Nợ hiện tại', 'Tổng bán', 'Tổng bán trừ trả hàng']) {
    await expect(table.getByRole('columnheader', { name: label, exact: true })).toBeVisible();
  }
  await expect(table.getByLabel(/đánh dấu sao/i)).toHaveCount(0);
  const pager = page.getByRole('navigation', { name: 'Phân trang khách hàng' });
  await expect(pager).toContainText('1 – 6 trong 6 khách hàng');
  const filters = page.getByRole('complementary', { name: 'Bộ lọc khách hàng' });
  for (const label of ['Ngày tạo', 'Loại khách hàng', 'Giới tính', 'Sinh nhật', 'Ngày giao dịch cuối', 'Tổng bán', 'Nợ hiện tại', 'Trạng thái']) {
    await expect(filters.getByText(label, { exact: true }).first()).toBeAttached();
  }
  await filters.getByRole('button', { name: 'Công ty', exact: true }).click();
  await expect(pager).toContainText('1 – 1 trong 1 khách hàng');
  await expect(table.getByRole('cell', { name: 'Công ty An Mộc' })).toBeVisible();
  await filters.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  const created = filters.getByRole('group', { name: 'Ngày tạo', exact: true });
  await created.getByRole('radio', { name: 'Tùy chỉnh' }).click();
  await created.getByLabel('Từ ngày').fill('2026-11-18');
  await expect(pager).toContainText('1 – 2 trong 2 khách hàng');
  await filters.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await filters.getByRole('spinbutton', { name: 'Nợ hiện tại từ' }).fill('50000');
  await expect(pager).toContainText('1 – 1 trong 1 khách hàng');
  await filters.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await filters.getByRole('group', { name: 'Trạng thái', exact: true }).getByRole('button', { name: 'Tất cả', exact: true }).click();
  await expect(pager).toContainText('1 – 7 trong 7 khách hàng');
  await filters.getByRole('button', { name: 'Xóa bộ lọc' }).click();

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 720 });
    expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]))
      .toEqual([width, 720]);
    await expect(pager).toBeInViewport();
  }
  await page.setViewportSize({ width: 390, height: 720 });
  await page.getByRole('button', { name: 'Bộ lọc', exact: true }).click();
  await expect(filters).toBeInViewport();
  expect(apiCalls).toEqual([]);
});

test('searches customer records, selects them and opens all four detail tabs', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(preview + '/customers');
  const search = page.getByRole('searchbox', { name: 'Tìm khách hàng' });
  await search.fill('000-000-0101');
  const pager = page.getByRole('navigation', { name: 'Phân trang khách hàng' });
  await expect(pager).toContainText('1 – 1 trong 1 khách hàng');
  await search.clear();
  const advanced = page.getByRole('button', { name: 'Tìm kiếm nâng cao' });
  await advanced.click();
  const form = page.getByRole('form', { name: 'Tìm kiếm nâng cao khách hàng' });
  for (const label of ['Theo mã, tên, số điện thoại', 'Theo email', 'Theo địa chỉ', 'Theo ghi chú', 'Theo mã hóa đơn']) {
    await expect(form.getByLabel(label, { exact: true })).toBeVisible();
  }
  await form.getByLabel('Theo email').fill('kh01@example.com');
  await form.getByLabel('Theo mã hóa đơn').fill('HD000024');
  await form.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect(pager).toContainText('1 – 1 trong 1 khách hàng');
  await expect(form).toBeHidden();

  const checkbox = page.getByRole('checkbox', { name: 'Chọn KH000001', exact: true });
  await checkbox.check();
  const detail = page.getByRole('region', { name: 'Chi tiết KH000001' });
  await expect(detail).toBeHidden();
  await page.getByRole('button', { name: 'KH000001', exact: true }).press('Enter');
  await expect(detail.getByRole('heading', { name: 'Mai An' })).toBeVisible();
  await expect(detail.getByText('kh01@example.com')).toBeVisible();
  await detail.getByRole('button', { name: 'Địa chỉ nhận hàng' }).click();
  await expect(detail.getByText('12 Đường Mẫu, Cầu Giấy, Hà Nội')).toBeVisible();
  await detail.getByRole('button', { name: 'Lịch sử bán/trả hàng' }).click();
  await expect(detail.getByRole('cell', { name: 'HD000024', exact: true })).toBeVisible();
  await detail.getByRole('button', { name: 'Nợ cần thu từ khách' }).click();
  await expect(detail.getByText('Nợ hiện tại', { exact: true })).toBeVisible();
  await expect(checkbox).toBeChecked();
});

test('adds a customer group and creates and edits a sample customer in the current preview', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(preview + '/customers');
  const filters = page.getByRole('complementary', { name: 'Bộ lọc khách hàng' });
  await filters.getByRole('button', { name: 'Tạo mới', exact: true }).click();
  const group = page.getByRole('dialog', { name: 'Tạo nhóm khách hàng' });
  await group.getByLabel('Tên nhóm').fill('Nhóm mẫu mới');
  await group.getByRole('button', { name: 'Lưu nhóm mẫu' }).click();
  await expect(group).toBeHidden();

  const toolbar = page.getByRole('group', { name: 'Thao tác khách hàng' });
  await expect(toolbar.getByRole('button', { name: 'Import file' })).toBeDisabled();
  await toolbar.getByRole('button', { name: 'Khách hàng', exact: true }).click();
  const create = page.getByRole('dialog', { name: 'Tạo khách hàng' });
  await create.getByLabel('Tên khách hàng').fill('Khách thử nghiệm Mya');
  await create.getByLabel('Nhóm khách hàng').selectOption('Nhóm mẫu mới');
  await create.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(create).toBeHidden();
  await filters.getByLabel('Nhóm khách hàng').selectOption('Nhóm mẫu mới');
  await page.getByRole('button', { name: 'KH000008', exact: true }).click();
  const detail = page.getByRole('region', { name: 'Chi tiết KH000008' });
  await expect(detail.getByRole('heading', { name: 'Khách thử nghiệm Mya' })).toBeVisible();
  await detail.getByRole('button', { name: 'Chỉnh sửa' }).click();
  const edit = page.getByRole('dialog', { name: 'Chỉnh sửa khách hàng' });
  await edit.getByLabel('Tên khách hàng').fill('Khách thử nghiệm đã sửa');
  await edit.getByRole('button', { name: 'Lưu mẫu' }).click();
  await expect(detail.getByRole('heading', { name: 'Khách thử nghiệm đã sửa' })).toBeVisible();
  await detail.getByRole('button', { name: 'Ngừng hoạt động', exact: true }).click();
  await expect(page.getByRole('button', { name: 'KH000008', exact: true })).toBeHidden();
  await filters.getByRole('group', { name: 'Trạng thái', exact: true }).getByRole('button', { name: 'Ngừng hoạt động' }).click();
  await expect(page.getByRole('button', { name: 'KH000008', exact: true })).toBeVisible();
});

test('lays out the full customer form, keeps actions in view, and retains additional sample fields', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(preview + '/customers');
  const trigger = page.getByRole('button', { name: 'Khách hàng', exact: true });
  await trigger.click();

  const dialog = page.getByRole('dialog', { name: 'Tạo khách hàng' });
  const name = dialog.getByLabel('Tên khách hàng', { exact: true });
  await expect(name).toBeFocused();
  expect((await dialog.boundingBox())!.width).toBeGreaterThan(1000);
  const save = dialog.getByRole('button', { name: 'Lưu', exact: true });
  await expect(save).toBeInViewport();
  await name.fill('Khách thử form đầy đủ');
  const code = dialog.getByLabel('Mã khách hàng', { exact: true });
  await code.fill('kh000001');
  await save.click();
  await expect(dialog.getByRole('alert')).toHaveText('Mã khách hàng đã được sử dụng.');
  await code.fill('KHMAU01');
  await dialog.getByLabel('Điện thoại 2', { exact: true }).fill('000 000 9999');
  const file = dialog.locator('input[type="file"]');
  await file.setInputFiles({ name: 'qua-lon.png', mimeType: 'image/png', buffer: Buffer.alloc(2 * 1024 * 1024 + 1) });
  await expect(dialog.getByRole('alert')).toHaveText('Ảnh không được vượt quá 2 MB.');
  await file.setInputFiles({
    name: 'anh-mau.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jJXcAAAAASUVORK5CYII=', 'base64'),
  });
  await expect(dialog.getByRole('img', { name: 'Ảnh khách hàng đã chọn' })).toBeVisible();

  const invoice = dialog.locator('details').filter({
    has: page.getByText('Thông tin xuất hóa đơn', { exact: true }),
  });
  const invoiceHeading = invoice.locator('summary');
  await invoiceHeading.click();
  await expect(invoice.getByLabel('Tên đơn vị', { exact: true })).toBeHidden();
  await invoiceHeading.press('Enter');
  await invoice.getByRole('radio', { name: 'Doanh nghiệp' }).check();
  await invoice.getByLabel('Tên đơn vị', { exact: true }).fill('Công ty mẫu');
  await invoice.getByLabel('Số tài khoản ngân hàng', { exact: true }).fill('000123');
  await expect(invoice.getByRole('button', { name: 'Tra cứu MST' })).toBeDisabled();
  await expect(save).toBeInViewport();

  await save.click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await page.getByRole('button', { name: 'KHMAU01' }).click();
  await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Chỉnh sửa khách hàng' });
  await expect(edit.getByLabel('Điện thoại 2', { exact: true })).toHaveValue('000 000 9999');
  await expect(edit.getByLabel('Tên đơn vị', { exact: true })).toHaveValue('Công ty mẫu');
  await expect(edit.getByRole('radio', { name: 'Doanh nghiệp' })).toBeChecked();
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 390, height: 720 });
  await trigger.click();
  await expect(dialog.getByLabel('Tên khách hàng', { exact: true })).toBeInViewport();
  await invoice.getByLabel('Số tài khoản ngân hàng', { exact: true }).scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport();
  expect(await dialog.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual((await dialog.boundingBox())!.width);
  await dialog.getByRole('button', { name: 'Bỏ qua', exact: true }).click();
  await expect(dialog).toBeHidden();
});

import {uiPreviewUrl} from './ui-preview-url.js';
import { expect, test } from '@playwright/test';

const preview = uiPreviewUrl;

test('opens the cashbook with balances, filters, search, and inline voucher detail', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(preview + '/employees');
  await page.getByRole('link', { name: 'Sổ quỹ', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sổ quỹ tiền mặt' })).toBeVisible();
  const totals = page.getByRole('region', { name: 'Tổng hợp sổ quỹ' });
  for (const label of ['Quỹ đầu kỳ', 'Tổng thu', 'Tổng chi', 'Tồn quỹ']) {
    await expect(totals.getByText(label, { exact: true })).toBeVisible();
  }
  const table = page.getByRole('table', { name: 'Danh sách phiếu thu chi' });
  const mark = table.getByRole('button', { name: 'Đánh dấu TTPN000046', exact: true });
  const headerStar = (await table.getByRole('columnheader', { name: 'Đánh dấu', exact: true }).locator('svg').boundingBox())!;
  const rowStar = (await mark.locator('svg').boundingBox())!;
  expect(Math.abs(headerStar.x + headerStar.width / 2 - rowStar.x - rowStar.width / 2)).toBeLessThanOrEqual(1);
  await mark.click();
  await expect(mark).toHaveAttribute('aria-pressed', 'true');
  const detail = table.getByRole('region', { name: 'Chi tiết TTPN000046' });
  await expect(detail).toBeHidden();
  await table.getByRole('button', { name: 'TTPN000046', exact: true }).press('Enter');
  await expect(detail.getByText('PN000046', { exact: true })).toBeVisible();
  await expect(detail.getByText('Không hạch toán', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Tìm kiếm nâng cao' }).click();
  const search = page.getByRole('form', { name: 'Tìm kiếm nâng cao sổ quỹ' });
  await search.getByLabel('Theo ghi chú').fill('tạm ứng');
  await search.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect(table.getByText('PC000021', { exact: true })).toBeVisible();
  await expect(mark).toBeHidden();
  const filters = page.getByRole('complementary', { name: 'Bộ lọc sổ quỹ' });
  await filters.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(mark).toBeVisible();
  const bank = filters.getByRole('radio', { name: 'Ngân hàng', exact: true });
  await bank.click();
  await expect(bank).toBeChecked();
  await expect(page.getByRole('heading', { name: 'Sổ quỹ ngân hàng' })).toBeVisible();
  await expect(table.getByText('PT000031', { exact: true })).toBeVisible();
  await expect(totals.getByText(/650\.000/)).toBeVisible();
  await expect(totals.getByText(/1\.900\.000/)).toBeVisible();
});

test('creates and cancels a sample receipt, then opens the expense form on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(preview + '/cashbook');
  const tools = page.getByRole('group', { name: 'Thao tác sổ quỹ' });
  await tools.getByRole('button', { name: 'Phiếu thu', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Tạo phiếu thu tiền mặt' });
  await expect(dialog.getByLabel('Mã phiếu', { exact: true })).toBeFocused();
  await dialog.getByLabel('Mã phiếu', { exact: true }).fill('PTMAU01');
  await dialog.getByLabel('Loại thu', { exact: true }).selectOption({ label: 'Thu khác' });
  await dialog.getByLabel('Tên người nộp', { exact: true }).fill('Đối tác thử Mya');
  await dialog.getByLabel('Số tiền', { exact: true }).fill('125000');
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'PTMAU01', exact: true }).click();
  const profile = page.getByRole('region', { name: 'Chi tiết PTMAU01' });
  await expect(profile.getByText('Đối tác thử Mya', { exact: true })).toBeVisible();
  await profile.getByRole('button', { name: 'Hủy phiếu', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Hủy phiếu mẫu' });
  await confirm.getByRole('button', { name: 'Xác nhận hủy' }).click();
  await expect(profile).toBeHidden();
  const canceledStatus = page.getByRole('checkbox', { name: 'Đã hủy', exact: true });
  await canceledStatus.click();
  await expect(canceledStatus).toBeChecked();
  await expect(page.getByRole('button', { name: 'PTMAU01', exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 720 });
  await tools.getByRole('button', { name: 'Phiếu chi', exact: true }).click();
  const expense = page.getByRole('dialog', { name: 'Tạo phiếu chi tiền mặt' });
  await expect(expense.getByLabel('Loại chi', { exact: true })).toBeVisible();
  await expect(expense.getByRole('button', { name: 'Lưu', exact: true })).toBeInViewport();
  expect(await expense.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual((await expense.boundingBox())!.width);
});


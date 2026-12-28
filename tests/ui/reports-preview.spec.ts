import {uiPreviewUrl} from './ui-preview-url.js';
import { expect, test } from '@playwright/test';

const preview = uiPreviewUrl;

test('opens the daily report from the workspace menu and filters completed sample sales', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(preview + '/cashbook');
  await page.getByRole('link', { name: 'Báo cáo', exact: true }).click();
  await expect(page).toHaveURL(preview + '/reports');
  await expect(page.getByRole('heading', { name: 'Báo cáo cuối ngày', exact: true })).toBeVisible();
  const paper = page.getByRole('article', { name: 'Báo cáo cuối ngày về bán hàng' });
  const filters = page.getByRole('complementary', { name: 'Bộ lọc báo cáo' });
  const table = paper.getByRole('table', { name: 'Giao dịch bán hàng' });
  await expect(table.getByRole('columnheader')).toHaveCount(9);
  await expect(table.getByText('Báo cáo không có dữ liệu')).toBeVisible();
  const reportDay = filters.getByLabel('Ngày báo cáo', { exact: true });
  await expect(reportDay).toHaveValue('2026-11-26');
  expect((await reportDay.boundingBox())!.width).toBeGreaterThan(150);
  await filters.getByLabel('Ngày báo cáo', { exact: true }).fill('2026-11-24');
  await expect(table.getByRole('cell', { name: 'HD000024', exact: true })).toBeVisible();
  await filters.getByLabel('Khách hàng', { exact: true }).fill('000-000-0101');
  await expect(table.getByRole('cell', { name: 'HD000024', exact: true })).toBeVisible();
  await filters.getByLabel('Phương thức thanh toán', { exact: true }).selectOption('Chuyển khoản');
  await expect(table.getByText('Báo cáo không có dữ liệu')).toBeVisible();
  await filters.getByLabel('Phương thức thanh toán', { exact: true }).selectOption('');
  await filters.getByLabel('Từ giờ', { exact: true }).fill('17:00');
  await expect(table.getByText('Báo cáo không có dữ liệu')).toBeVisible();
  await filters.getByLabel('Từ giờ', { exact: true }).clear();
  await filters.getByLabel('Hướng hiển thị', { exact: true }).selectOption('landscape');
  await expect(paper).toHaveAttribute('data-orientation', 'landscape');
});

test('pages a custom date range, adjusts zoom, and keeps filters separate on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(preview + '/reports');
  const filters = page.getByRole('complementary', { name: 'Bộ lọc báo cáo' });
  await filters.getByRole('radio', { name: 'Tùy chỉnh' }).click();
  await filters.getByLabel('Từ ngày', { exact: true }).fill('2026-11-01');
  const toolbar = page.getByRole('group', { name: 'Điều khiển báo cáo' });
  const next = toolbar.getByRole('button', { name: 'Trang sau' });
  const current = toolbar.getByLabel('Số trang báo cáo', { exact: true });
  await expect(next).toBeEnabled();
  await next.click();
  await expect(current).toHaveValue('2');
  await toolbar.getByRole('button', { name: 'Trang đầu' }).click();
  await expect(current).toHaveValue('1');

  const paper = page.getByRole('article', { name: 'Báo cáo cuối ngày về bán hàng' });
  const before = (await paper.boundingBox())!.width;
  await toolbar.getByRole('button', { name: 'Phóng to' }).click();
  await expect.poll(async () => (await paper.boundingBox())!.width).toBeGreaterThan(before);

  await page.setViewportSize({ width: 390, height: 720 });
  const open = page.getByRole('button', { name: 'Bộ lọc', exact: true });
  await expect(filters).toBeHidden();
  await open.click();
  await expect(filters).toBeInViewport();
  await open.click();
  await expect(filters).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});


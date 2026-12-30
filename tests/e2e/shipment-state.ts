import { expect, type Page } from '@playwright/test';

/** Mở hộp Cập nhật trạng thái của vận đơn đang xem, chuyển sang bước mới rồi chờ chi tiết đổi theo. */
export async function moveShipment(page: Page, code: string, next: string) {
  await page.getByRole('button', { name: 'Cập nhật trạng thái', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Cập nhật trạng thái giao hàng' });
  await dialog.getByRole('combobox').selectOption({ label: next });
  await dialog.getByLabel('Xác nhận cập nhật').check();
  await dialog.getByRole('button', { name: 'Lưu trạng thái' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.work-detail-head').filter({ hasText: code })).toContainText(next);
}

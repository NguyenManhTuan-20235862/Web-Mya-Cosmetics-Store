import { expect, test, type Page } from '@playwright/test';
import { addItem } from './pos-cart.js';

const id = (n: number) => '19000000-0000-4000-8000-' + String(n).padStart(12, '0');
const totals = { openingVnd: '0', receivedVnd: '0', paidVnd: '0', balanceVnd: '0' };

async function mock(page: Page) {
  const replies: Record<string, unknown> = {
    session: { id: id(99), role: 'ADMIN', displayName: 'Kiểm thử', permissions: [], enabledModules: ['goods', 'stocktake', 'sales', 'reports'], cashbookWorkspace: true },
    sellers: [], 'settings/delivery': { defaultDelivery: false, version: 1 },
    'pos/options': { warehouses: [{ id: id(1), name: 'Kho chính' }, { id: id(2), name: 'Kho phụ' }], priceLists: [], banks: [] },
    'pos/items': { items: [{ productId: id(3), unitId: id(4), sku: 'M1', name: 'Son mẫu', unitName: 'Hộp', factor: 1, onHand: 5, unitPriceVnd: '10000', primaryImageId: null, bookedQuantity: null }], total: 1, page: 1, pageSize: 30 },
    'cashbook/categories': { items: [{ id: id(5), name: 'Thu mẫu', direction: 'receipt', active: true, manual: true, accounted: true }] },
    'cashbook/vouchers': { items: [], total: 0, page: 1, pageSize: 20, funds: [{ id: id(6), name: 'Quỹ mẫu', kind: 'CASH', active: true }], defaultCashAccountId: id(6), totals, creators: [] },
  };
  await page.route('**/api/v1/**', route => {
    const key = new URL(route.request().url()).pathname.replace('/api/v1/', '');
    return Object.hasOwn(replies, key) ? route.fulfill({ json: replies[key] }) : route.fulfill({ status: 404, json: { detail: 'Không có dữ liệu mẫu' } });
  });
}

test('Hộp xác nhận: Escape và Bỏ qua giữ nguyên nội dung, trả con trỏ về chỗ đã mở', async ({ page }) => {
  await mock(page);
  await page.goto('/orders/pos');
  await addItem(page, 'M1', /^M1/);
  const close = page.getByRole('button', { name: 'Đóng hóa đơn 1' }), ask = page.getByRole('alertdialog', { name: 'Bỏ nội dung tab này?' });
  for (const leave of [() => page.keyboard.press('Escape'), () => ask.getByRole('button', { name: 'Bỏ qua' }).click()]) {
    await close.focus();
    await page.keyboard.press('Enter');
    await expect(ask).toHaveAccessibleDescription('Hàng, khách và khoản thanh toán chưa ghi sẽ mất.');
    // Nút an toàn được chọn sẵn, bấm Enter nhầm không mất nội dung.
    await expect(ask.getByRole('button', { name: 'Bỏ qua' })).toBeFocused();
    await leave();
    await expect(ask).toHaveCount(0);
    await expect(close).toBeFocused();
    await expect(page.getByLabel('Số lượng')).toHaveValue('1');
  }
  await close.click();
  await ask.getByRole('button', { name: 'Bỏ nội dung' }).click();
  await expect(page.getByLabel('Số lượng')).toHaveCount(0);
});

test('Hộp xác nhận: đổi kho chỉ xóa giỏ khi đồng ý', async ({ page }) => {
  await mock(page);
  await page.goto('/orders/pos');
  await addItem(page, 'M1', /^M1/);
  const warehouse = page.getByRole('combobox', { name: 'Kho', exact: true }), ask = page.getByRole('alertdialog', { name: 'Đổi kho?' });
  await warehouse.selectOption(id(2));
  await ask.getByRole('button', { name: 'Bỏ qua' }).click();
  await expect(warehouse).toHaveValue(id(1));
  await expect(page.getByLabel('Số lượng')).toHaveValue('1');
  await warehouse.selectOption(id(2));
  await ask.getByRole('button', { name: 'Đổi kho' }).click();
  await expect(warehouse).toHaveValue(id(2));
  await expect(page.getByLabel('Số lượng')).toHaveCount(0);
});

for (const width of [390, 1440]) test(`Hộp nhập liệu: đóng bằng Escape thì con trỏ về nút đã mở ở ${width}px`, async ({ page }) => {
  await mock(page);
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/cashbook');
  const opener = page.getByRole('button', { name: 'Phiếu thu', exact: true }), dialog = page.getByRole('dialog', { name: /^Tạo phiếu thu/ });
  await expect(opener).toBeEnabled();
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate(node => node.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

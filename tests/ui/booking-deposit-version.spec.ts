import { expect, test } from '@playwright/test';

test('Tải lại phiếu và cọc khác phiên bản trước khi thu phần còn lại', async ({ page }) => {
  const id = 'd238489b-8088-4fd7-b7ae-5fb168c71de7';
  const warehouseId = 'b238489b-8088-4fd7-b7ae-5fb168c71de7';
  let version = 7;
  let depositReads = 0;
  let confirmations = 0;
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake','sales','reports'],
    id: 'maker', displayName: 'Admin', role: 'ADMIN', cashbookWorkspace: true, permissions: ['booking.view'],
  } }));
  await page.route('**/api/v1/settings/delivery', route => route.fulfill({ json: { defaultDelivery: false, version: 1 } }));
  await page.route(/\/api\/v1\/bookings(?:\?.*)?$/, route => route.fulfill({ json: {
    cashWarehouses: [{ id: warehouseId, name: 'Kho' }],
    items: [{ id, code: 'DH000123', status: 'OPEN', version, canConvert: true, hasDeposit: true,
      customer: { id: 'a238489b-8088-4fd7-b7ae-5fb168c71de7', name: 'An', code: 'KH001' },
      lines: [{ productId: 'c238489b-8088-4fd7-b7ae-5fb168c71de7', sku: 'M1', name: 'Son',
        quantity: version === 7 ? 2 : 3, quantityBase: version === 7 ? 2 : 3, unitPriceVnd: '10000' }] }],
  } }));
  await page.route('**/api/v1/bookings/' + id + '/deposits', route => {
    depositReads++;
    return route.fulfill({ json: { version: 8, canPost: true, availableVnd: '5000', receipts: [], funds: [] } });
  });
  const path = '**/api/v1/bookings/' + id + '/confirm-local-pos';
  await page.route(path, route => { confirmations++; return route.fulfill({ json: { code: 'HD000123' } }); });
  await page.route('**/api/v1/sellers', route => route.fulfill({json:[]}));
  await page.route('**/api/v1/print-documents/source/BOOKING/**', route => route.fulfill({json:[]}));
  await page.goto('/orders/bookings');
  await page.getByRole('button', { name: 'DH000123', exact: true }).click();
  await page.getByRole('button', { name: 'Đặt cọc', exact: true }).click();
  await expect(page.getByText(/Phiếu đặt và tiền cọc khác phiên bản/)).toBeVisible();
  await expect(page.getByLabel('Quỹ nhận tiền cọc')).toHaveCount(0);
  // Lập hóa đơn khi hai bên khác phiên bản thì không được tạo.
  await page.goto('/orders/pos?booking=' + id);
  const form = page.getByRole('complementary', { name: 'Xử lý phiếu đặt' });
  await expect(form.getByText(/Phiếu vừa thay đổi/)).toBeVisible();
  await expect(form.getByRole('button', { name: 'Tạo hóa đơn', exact: true })).toHaveCount(0);
  await page.goto('/orders/bookings?id=' + id);
  await page.getByRole('button', { name: 'Đặt cọc', exact: true }).click();
  version = 8;
  await page.getByRole('button', { name: 'Tải lại phiếu và tiền cọc' }).click();
  await expect(page.getByText(/Phiếu đặt và tiền cọc khác phiên bản/)).toHaveCount(0);
  expect(depositReads).toBeGreaterThan(1);
  await page.getByRole('button', { name: 'Thông tin', exact: true }).click();
  await page.getByRole('link', { name: 'Xử lý đơn hàng' }).click();
  const cash = form.getByLabel('Tiền mặt khách đưa');
  const confirm = form.getByRole('button', { name: 'Tạo hóa đơn', exact: true });
  await cash.fill('24000');
  await expect(form.getByText('Còn thiếu 1.000 ₫')).toBeVisible();
  await expect(confirm).toBeDisabled();
  await cash.fill('30000');
  await expect(form.getByText('Tiền thừa trả khách 5.000 ₫')).toBeVisible();
  await expect(confirm).toBeEnabled();
  expect(confirmations).toBe(0);
  await expect(form.locator('.pos-row').filter({ hasText: 'Khách đã trả' })).toContainText('5.000');
  await cash.fill('25000');
  const sale = page.waitForRequest(path);
  await confirm.click();
  expect((await sale).postDataJSON()).toMatchObject({ expectedVersion: 8, warehouseId, receivedCashVnd: '25000' });
});

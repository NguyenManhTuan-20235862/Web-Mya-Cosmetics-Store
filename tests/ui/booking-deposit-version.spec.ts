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
  await page.route(/\/api\/v1\/bookings(?:\?.*)?$/, route => route.fulfill({ json: {
    cashWarehouses: [{ id: warehouseId, name: 'Kho' }],
    items: [{ id, code: 'DH000123', status: 'OPEN', version, canConvert: true, hasDeposit: true,
      customer: { id: 'a238489b-8088-4fd7-b7ae-5fb168c71de7', name: 'An', code: 'KH001' },
      lines: [{ productId: 'c238489b-8088-4fd7-b7ae-5fb168c71de7', sku: 'M1', name: 'Son',
        quantity: version === 7 ? 2 : 3, unitPriceVnd: '10000' }] }],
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
  const invoice = page.getByRole('button', { name: 'Lập hóa đơn', exact: true });
  await expect(page.getByText(/Phiếu đặt và tiền cọc khác phiên bản/)).toBeVisible();
  await expect(invoice).toHaveCount(0);
  await expect(page.getByLabel('Xử lý cọc')).toHaveCount(0);
  version = 8;
  await page.getByRole('button', { name: 'Tải lại phiếu và tiền cọc' }).click();
  await invoice.click();
  expect(depositReads).toBeGreaterThan(1);
  const cash = page.getByRole('form',{name:'Hóa đơn DH000123'}).getByLabel('Tiền khách đưa');
  const confirm = page.getByRole('button', { name: 'Xác nhận hóa đơn', exact: true });
  await cash.fill('24000');
  await expect(page.getByText('Còn thiếu 1.000 ₫')).toBeVisible();
  await expect(confirm).toBeDisabled();
  await cash.fill('30000');
  await expect(page.getByText('Tiền thừa: 5.000 ₫')).toBeVisible();
  await expect(confirm).toBeEnabled();
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(invoice).toBeVisible();
  expect(confirmations).toBe(0);
  await invoice.click();
  await expect(page.getByText(/Cấn cọc/)).toBeVisible();
  await cash.fill('25000');
  const sale = page.waitForRequest(path);
  await confirm.click();
  expect((await sale).postDataJSON()).toMatchObject({ expectedVersion: 8, warehouseId, receivedCashVnd: '25000' });
});

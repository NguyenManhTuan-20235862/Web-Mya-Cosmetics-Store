import { expect, test } from '@playwright/test';

test('walk-in sale sends the displayed booking version', async ({ page }) => {
  const id = 'd238489b-8088-4fd7-b7ae-5fb168c71de7';
  const warehouseId = 'b238489b-8088-4fd7-b7ae-5fb168c71de7';
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake','sales','reports'],
    id: 'maker', displayName: 'Admin', role: 'ADMIN', cashbookWorkspace: true, permissions: ['booking.view'],
  } }));
  await page.route('**/api/v1/settings/delivery', route => route.fulfill({ json: { defaultDelivery: false, version: 1 } }));
  await page.route(/\/api\/v1\/bookings(?:\?.*)?$/, route => route.fulfill({ json: {
    cashWarehouses: [{ id: warehouseId, name: 'Kho' }],
    items: [{ id, code: 'DH000123', status: 'OPEN', version: 7, customer: null, canConvert: true, hasDeposit: false,
      lines: [{ productId: 'c238489b-8088-4fd7-b7ae-5fb168c71de7', sku: 'M1', name: 'Son', quantity: 2, quantityBase: 2, unitPriceVnd: '10000' }] }],
  } }));
  await page.route('**/api/v1/bookings/' + id + '/deposits', route => route.fulfill({ json: {
    version: 7, canPost: true, availableVnd: '0', receipts: [], funds: [],
  } }));
  const path = '**/api/v1/bookings/' + id + '/confirm-local-pos';
  await page.route(path, route => route.fulfill({ json: { code: 'HD000123' } }));
  await page.goto('/orders/bookings');
  await page.getByRole('button', { name: 'DH000123', exact: true }).click();
  await page.getByRole('link', { name: 'Xử lý đơn hàng' }).click();
  await page.getByLabel('Tiền mặt khách đưa').fill('20000');
  const sale = page.waitForRequest(path);
  await page.getByRole('button', { name: 'Tạo hóa đơn', exact: true }).click();
  expect((await sale).postDataJSON()).toMatchObject({ expectedVersion: 7, warehouseId, receivedCashVnd: '20000' });
});

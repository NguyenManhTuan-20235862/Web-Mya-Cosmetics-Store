import { expect, test } from '@playwright/test';

test('Hóa đơn hiển thị dòng đã lưu và đóng chi tiết khi đổi bộ lọc', async ({ page }) => {
  const invoice = {
    id: 'a238489b-8088-4fd7-b7ae-5fb168c71de7', code: 'HD001234', status: 'COMPLETED',
    completedAt: '2026-12-20T08:00:00Z', totalVnd: '20000', bookingCode: 'DH001234',
    customerCode: 'KH0001', customerName: 'An', paymentMethods: [], paidVnd: null, receivableVnd: null, sourceKind: 'POS', returnCodes: [], createdByName: 'Admin', starred: false, note: null, shippingVnd: '0', grossVnd: '20000', discountVnd: '0',
  };
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake','sales','reports'],
    id: 'admin', displayName: 'Admin', role: 'ADMIN', permissions: [], cashbookWorkspace: true,
  } }));
  await page.route('**/api/v1/invoices?*', route => {
    const code = new URL(route.request().url()).searchParams.get('code');
    const items = !code || code === invoice.code ? [invoice] : [];
    return route.fulfill({ json: { items, total: items.length, page: 1, pageSize: 20 } });
  });
  await page.route('**/api/v1/invoices/' + invoice.id, route => route.fulfill({ json: {
    ...invoice, lines: [{ id: 'line', sku: 'M1', name: 'Son đã bán', unitName: 'thỏi', quantity: 2, unitPriceVnd: '10000', netVnd: '20000' }],
  } }));
  await page.goto('/orders/invoices');
  await page.getByRole('button', { name: invoice.code, exact: true }).click();
  const detail = page.getByRole('region', { name: 'Chi tiết hóa đơn' });
  await expect(detail).toContainText('Son đã bán');
  await expect(detail).toContainText(invoice.bookingCode);
  await page.getByRole('searchbox',{name:'Mã hóa đơn'}).fill('HD999999');
  await expect(page.getByText('Không có hóa đơn khớp bộ lọc.')).toBeVisible();
  await expect(detail).toHaveCount(0);
});

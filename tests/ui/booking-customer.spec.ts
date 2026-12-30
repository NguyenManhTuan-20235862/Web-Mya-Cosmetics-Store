import { expect, test, type Page } from '@playwright/test';

const customer = { id: 'a238489b-8088-4fd7-b7ae-5fb168c71de7', name: 'An', code: 'KH001', primaryPhone: '0900000001', active: true };
const shipping = { id: 'b238489b-8088-4fd7-b7ae-5fb168c71de7', purpose: 'SHIPPING', active: true, isDefault: true,
  label: 'Nhà', recipient: 'An', phone: '0900000002', addressLine: '12 Phố Huế', province: 'Hà Nội', ward: 'Phường A' };
const product = { id: 'c238489b-8088-4fd7-b7ae-5fb168c71de7', sku: 'M1', name: 'Son' };
const booking = { id: 'd238489b-8088-4fd7-b7ae-5fb168c71de7', code: 'DH000123', status: 'DRAFT', lines: [],
  customer: { ...customer, name: 'An lúc đặt', shippingAddress: shipping } };

async function setup(page: Page, permissions: string[]) {
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake','sales','reports'],
    id: 'maker', displayName: 'Staff', role: 'STAFF',
    cashbookWorkspace: true, permissions: ['product.view', 'product.saleprice.view', 'booking.view', 'booking.create', ...permissions],
  } }));
  await page.route('**/api/v1/bookings/price-lists', route => route.fulfill({ json: { priceLists: [] } }));
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: { items: [{ skus: [product] }], totalSkus: 1 } }));
  await page.route('**/api/v1/customers/search', route => {
    expect(route.request().postDataJSON()).toMatchObject({ status: 'active', q: 'An' });
    return route.fulfill({ json: { items: [customer, { ...customer, id: 'other', active: false, code: 'KH002' }] } });
  });
}

test('mobile booking selects a customer and shipping address, retries safely and shows the stored snapshot', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page, ['customer.view', 'customer.sensitive.view']);
  const requests: Record<string, unknown>[] = [];
  await page.route('**/api/v1/customers/' + customer.id + '/addresses', route => route.fulfill({ json: { items: [
    shipping, { ...shipping, active: false, label: 'Cũ' }, { ...shipping, purpose: 'PROFILE', label: 'Hồ sơ' },
  ] } }));
  await page.route(/\/api\/v1\/bookings(?:\?.*)?$/, route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { items: requests.length >= 2 ? [booking] : [] } });
    requests.push(route.request().postDataJSON());
    if (requests.length === 1) return route.fulfill({ status: 503, json: { detail: 'Thử lại sau' } });
    return route.fulfill({ status: 201, json: booking });
  });
  await page.goto('/orders/bookings');
  await page.getByRole('button', { name: 'Đặt hàng', exact: true }).click();
  await page.getByRole('searchbox').fill('An');
  await page.getByRole('button', { name: 'Tìm khách' }).click();
  await expect(page.getByText(/KH002/)).toHaveCount(0);
  await page.getByRole('button', { name: /Chọn KH001/ }).click();
  const address = page.getByLabel('Địa chỉ nhận hàng');
  await expect(address.locator('option')).toHaveCount(2);
  await address.selectOption(shipping.id);
  await page.getByLabel('Tìm theo SKU hoặc tên').fill('M1');
  await page.getByRole('button', { name: 'Tìm hàng' }).click();
  await page.getByRole('button', { name: /Thêm M1/ }).click();
  const save = page.getByRole('button', { name: 'Lưu phiếu tạm' });
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Thử lại sau');
  await expect(address).toHaveValue(shipping.id);
  await save.click();
  await expect(page.getByRole('article')).toContainText('An lúc đặt');
  await expect(page.getByRole('article')).toContainText(shipping.addressLine);
  expect(requests[0]).toMatchObject({ customerId: customer.id, shippingAddressId: shipping.id });
  expect(requests[1]).toEqual(requests[0]);
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.getByRole('button', { name: 'Đặt hàng', exact: true }).click();
  await expect(page.getByText('Khách lẻ', { exact: true })).toBeVisible();
  await page.getByLabel('Tìm theo SKU hoặc tên').fill('M1');
  await page.getByRole('button', { name: 'Tìm hàng' }).click();
  await page.getByRole('button', { name: /Thêm M1/ }).click();
  await save.click();
  await expect.poll(() => requests.length).toBe(3);
  expect(requests[2]).not.toHaveProperty('customerId');
  expect(requests[2]).not.toHaveProperty('shippingAddressId');
  expect(requests[2]?.requestId).not.toBe(requests[0]?.requestId);
});

for (const view of [false, true]) {
  test('booking hides contact details and avoids address requests with customer.view=' + view, async ({ page }) => {
    await setup(page, view ? ['customer.view'] : []);
    const addresses: string[] = [];
    page.on('request', req => { if (req.url().endsWith('/addresses')) addresses.push(req.url()); });
    await page.route(/\/api\/v1\/bookings(?:\?.*)?$/, route => route.fulfill({ json: { items: [booking] } }));
    await page.goto('/orders/bookings');
    await page.getByRole('button', { name: 'DH000123', exact: true }).click();
    await expect(page.getByRole('article')).toContainText(view ? 'An lúc đặt' : 'Khách được ẩn');
    await page.getByRole('button', { name: 'Đặt hàng', exact: true }).click();
    if (view) {
      await page.getByRole('searchbox').fill('An');
      await page.getByRole('button', { name: 'Tìm khách' }).click();
      await page.getByRole('button', { name: /Chọn KH001/ }).click();
      await expect(page.getByRole('button', { name: 'Chuyển về khách lẻ' })).toBeVisible();
    } else {
      await expect(page.getByRole('button', { name: 'Tìm khách' })).toHaveCount(0);
      await expect(page.getByText(/KH001/)).toHaveCount(0);
    }
    await expect(page.getByText(/0900000001|0900000002|Phố Huế/)).toHaveCount(0);
    expect(addresses).toEqual([]);
  });
}

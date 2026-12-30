import { expect, test } from '@playwright/test';

const customer = { id: 'e236489b-8088-4fd7-b7ae-5fb168c71de7', code: 'KH001',
  name: 'Khách kiểm thử', active: true, createdAt: '2026-12-19T08:00:00Z' };

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'],
    id: 'customer-owner', role: 'ADMIN', displayName: 'Chủ cửa hàng', permissions: [],
  } }));
  await page.route('**/api/v1/customers/search', route => route.fulfill({ json: {
    page: 1, pageSize: 20, total: 1, items: [customer],
  } }));
  await page.route('**/api/v1/customer-administrative-areas*', route => route.fulfill({ json: { items: [] } }));
  await page.route('**/api/v1/customer-form-policy', route => route.fulfill({ json: { required: [], version: 1 } }));
});

test('an address draft retains its opening version across a reconnect', async ({ page }) => {
  let version = 1;
  await page.route('**/api/v1/customers/' + customer.id, route => route.fulfill({ json: {
    ...customer, creatorName: 'Chủ', version,
  } }));
  await page.route('**/api/v1/customers/' + customer.id + '/addresses', route => {
    if (route.request().method() === 'PUT') return route.fulfill({ status: 409, json: { detail: 'Hồ sơ đã đổi' } });
    return route.fulfill({ json: { version, items: [{
      id: 'abc', purpose: 'SHIPPING', label: 'Nhà ' + version, recipient: 'An', phone: '0900000001',
      addressLine: 'Địa chỉ ' + version, provinceCode: '01', wardCode: '00004', active: true, isDefault: false, createdAt: customer.createdAt,
    }] } });
  });
  await page.goto('/customers');
  await page.getByRole('button', { name: 'KH001', exact: true }).click();
  await page.getByRole('tab', { name: 'Địa chỉ nhận hàng' }).click();
  await page.getByRole('button', { name: 'Sửa địa chỉ Nhà 1' }).click();
  const line = page.getByRole('dialog').getByLabel('Địa chỉ', { exact: true });
  await line.fill('Bản nháp');
  version = 2;
  await page.evaluate(() => {
    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('online'));
  });
  await expect(page.getByRole('region', { name: 'Bảng địa chỉ nhận hàng', includeHidden: true })).toContainText('Nhà 2');
  const write = page.waitForRequest(req => req.method() === 'PUT' && req.url().endsWith('/addresses'));
  await page.getByRole('button', { name: 'Xong' }).click();
  expect((await write).postDataJSON()).toMatchObject({ expectedVersion: 1, addressLine: 'Bản nháp' });
  await expect(page.getByRole('alert')).toContainText('Hồ sơ đã đổi');
  await expect(line).toHaveValue('Bản nháp');
});

test('a lost response followed by a conflict never rotates the create request ID', async ({ page }) => {
  const ids: string[] = [];
  await page.route('**/api/v1/customers', route => {
    const body = route.request().postDataJSON();
    ids.push(body.requestId);
    if (ids.length === 1) return route.abort();
    if (body.name !== customer.name) return route.fulfill({ status: 409, json: { code: 'CUSTOMER_REQUEST_CONFLICT' } });
    return route.fulfill({ status: 201, json: customer });
  });
  await page.goto('/customers');
  await page.getByRole('button', { name: 'Khách hàng', exact: true }).click();
  const name = page.getByRole('dialog').getByLabel('Tên khách hàng');
  const save = page.getByRole('button', { name: 'Lưu', exact: true });
  await name.fill(customer.name);
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Mất kết nối');
  await name.fill('Đổi tên');
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Lượt lưu trước đã tạo hồ sơ');
  await name.fill(customer.name);
  await save.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(ids[0]).toBeTruthy();
  expect(ids).toEqual([ids[0], ids[0], ids[0]]);
});

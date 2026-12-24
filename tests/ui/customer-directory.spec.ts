import { expect, test } from '@playwright/test';

const customer = { id: 'e236489b-8088-4fd7-b7ae-5fb168c71de7', code: 'KH001',
  name: 'Khách kiểm thử', active: true, createdAt: '2026-12-19T08:00:00Z' };

test('authorized Staff can filter, recover from error, page and open a private profile inline', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  let failed = false;
  const statuses: string[] = [];
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'],
    id: 'customer-ui', role: 'STAFF', displayName: 'Nhân viên thử', permissions: ['customer.view'],
  } }));
  await page.route('**/api/v1/customers/search', route => {
    const body = route.request().postDataJSON();
    expect(route.request().method()).toBe('POST');
    statuses.push(body.status);
    if (body.q && !failed) { failed = true; return route.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } }); }
    const items = body.page === 1 ? [customer] : [];
    return route.fulfill({ json: { page: body.page, pageSize: body.pageSize, total: 21, items } });
  });
  await page.route('**/api/v1/customers/' + customer.id, route => route.fulfill({
    json: { ...customer, creatorName: 'Người tạo thử' },
  }));
  await page.goto('/customers');
  await expect(page.getByRole('heading', { name: 'Khách hàng', exact: true })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Điện thoại' })).toHaveCount(0);
  await expect.poll(() => statuses[0]).toBe('active');
  await page.getByRole('button', { name: /^Bộ lọc/u }).click();
  await expect(page.getByRole('combobox', { name: 'Trạng thái' })).toHaveValue('active');
  await page.getByRole('searchbox', { name: 'Tìm khách hàng' }).fill('KH001');
  await page.getByRole('combobox', { name: 'Trạng thái' }).selectOption('active');
  await page.getByRole('button', { name: 'Lọc', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Không tải được');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page).toHaveURL(/\/customers$/);
  const toggle = page.getByRole('button', { name: 'KH001', exact: true });
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('region', { name: 'Hồ sơ khách hàng' })).toContainText('Người tạo thử');
  await expect(page.getByText('Điện thoại phụ')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Thêm|Sửa|Xuất file/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Trang sau' }).click();
  await expect(page.getByRole('textbox', { name: 'Số trang' })).toHaveValue('2');
  await expect(page.getByText('Không có khách hàng phù hợp.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Hồ sơ khách hàng' })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Trạng thái' }).selectOption('all');
  await page.getByRole('button', { name: 'Lọc', exact: true }).click();
  await expect.poll(() => statuses.at(-1)).toBe('all');
  await page.getByRole('button', { name: 'Đặt lại' }).click();
  await expect.poll(() => statuses.at(-1)).toBe('active');
  await expect(page.getByRole('combobox', { name: 'Trạng thái' })).toHaveValue('active');
});

test('profile editors without address rights cannot fill a missing mandatory address', async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'],
    id: 'profile-editor', role: 'STAFF', displayName: 'Staff', permissions: ['customer.view', 'customer.sensitive.view', 'customer.edit'],
  } }));
  await page.route('**/api/v1/customers/search', route => route.fulfill({ json: {
    page: 1, pageSize: 20, total: 1, items: [customer],
  } }));
  await page.route('**/api/v1/customers/' + customer.id, route => route.fulfill({
    json: { ...customer, version: 1, creatorName: 'Admin', profileAddressReady: false },
  }));
  await page.route('**/api/v1/customers/*/addresses', route => route.fulfill({ json: { items: [], version: 1 } }));
  await page.route('**/api/v1/customer-form-policy', route => route.fulfill({ json: { required: ['profileAddress'], version: 1 } }));
  await page.goto('/customers');
  await page.getByRole('button', { name: 'KH001', exact: true }).click();
  await page.getByRole('button', { name: 'Sửa hồ sơ' }).click();
  const form = page.getByRole('dialog');
  await expect(form.getByRole('alert')).toContainText('quyền quản lý địa chỉ');
  await expect(form.locator('input[name="addressLine"]')).toHaveCount(0);
  await expect(form.getByRole('button', { name: 'Lưu hồ sơ' })).toBeDisabled();
});

test('ungranted Staff sees neither the route nor a customer request', async ({ page }) => {
  let called = false;
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'],
    id: 'customer-ui-denied', role: 'STAFF', displayName: 'Nhân viên thử', permissions: [],
  } }));
  await page.route('**/api/v1/customers/**', route => { called = true; return route.abort(); });
  await page.goto('/customers');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: 'Khách hàng' })).toHaveCount(0);
  expect(called).toBe(false);
});

test('the real Admin workspace fits phone, tablet and desktop and links to customer settings', async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'],
    id: 'customer-ui-admin', role: 'ADMIN', displayName: 'Chủ cửa hàng', permissions: [],
  } }));
  await page.route('**/api/v1/customers/search', route => route.fulfill({ json: {
    page: 1, pageSize: 20, total: 1, items: [{ ...customer, primaryPhone: '0900000001' }],
  } }));
  await page.route('**/api/v1/settings/customers', route => route.fulfill({ json: { required: [], version: 1 } }));
  await page.goto('/customers');
  await expect(page.getByRole('button', { name: 'KH001', exact: true })).toBeVisible();
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 840 });
    expect(await page.locator('html').evaluate(documentRoot => documentRoot.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.getByRole('link', { name: 'Thiết lập Khách hàng', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thiết lập Khách hàng' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Điện thoại chính' })).not.toBeChecked();
  await expect(page.getByText('Hạn mức công nợ')).toHaveCount(0);
});

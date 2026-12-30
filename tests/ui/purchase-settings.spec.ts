import { expect, test, type Page } from '@playwright/test';

const path = '/settings/purchase';
const linkName = 'Thiết lập Mua hàng';
const entries = [
  { url: '/purchase/suppliers', heading: 'Nhà cung cấp' },
  { url: '/warehouse/receipts', heading: 'Nhập hàng' },
  { url: '/warehouse/purchase-returns', heading: 'Trả hàng nhập' },
];

async function fixture(page: Page, role: 'ADMIN' | 'STAFF' | null) {
  await page.route('**/api/v1/**', route => route.fulfill({ status: 503, json: { detail: 'Không có dữ liệu thử cho API này' } }));
  await page.route('**/api/v1/session', route => route.fulfill(role
    ? { json: {enabledModules:['goods','stocktake'], id: 'purchase-settings-test', role, displayName: 'Mya', permissions: ['supplier.view', 'purchase.view', 'purchase.return.view'] } }
    : { status: 401, json: {} }));
}

test('Admin opens purchase settings from the sidebar and all three purchase lists', async ({ page }) => {
  await fixture(page, 'ADMIN');
  await page.goto('/settings/goods');
  await page.getByRole('navigation', { name: 'Thiết lập', exact: true }).getByRole('link', { name: 'Mua hàng', exact: true }).click();
  const heading = page.getByRole('heading', { name: linkName, exact: true });
  await expect(heading).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Thiết lập', exact: true }).getByRole('link', { name: 'Mua hàng', exact: true }))
    .toHaveAttribute('aria-current', 'page');
  for (const { url, heading: name } of entries) {
    await page.goto(url);
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    const link = page.getByRole('link', { name: linkName, exact: true });
    await link.focus();
    await expect(link).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/settings\/purchase$/);
    await expect(heading).toBeVisible();
  }
});

test('settings search finds enabled pages with and without accents and excludes deferred costs', async ({ page }) => {
  await fixture(page, 'ADMIN');
  await page.goto('/settings/goods');
  const results = page.getByRole('navigation', { name: 'Kết quả tìm kiếm' });
  const search = page.getByLabel('Tìm thiết lập');
  const purchase = results.getByRole('link', { name: 'Mua hàng', exact: true });
  for (const query of ['Mua hàng', '  MUA HANG  ']) {
    await search.fill(query);
    await expect(purchase).toHaveAttribute('href', path);
  }
  await search.press('Tab');
  await expect(purchase).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/settings\/purchase$/);
  await expect(page.getByRole('heading', { name: linkName, exact: true })).toBeVisible();
  const shared = page.getByLabel('Tìm thiết lập', { exact: true });
  for (const query of ['Chi phí nhập', 'chi phi nhap', 'Đặt hàng nhập', 'Mua dịch vụ']) {
    await shared.fill(query);
    await expect(results).toHaveText('Không có kết quả.');
  }
  await shared.fill('quan ly nguoi dung');
  await results.getByRole('link', { name: 'Quản lý người dùng' }).click();
  await expect(page).toHaveURL(/\/settings\/users$/);
});

test('Staff keeps purchase access but sees no settings links or direct page', async ({ page }) => {
  await fixture(page, 'STAFF');
  for (const { url, heading } of entries) {
    await page.goto(url);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: linkName, exact: true })).toHaveCount(0);
  }
  await page.goto(path);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: linkName, exact: true })).toHaveCount(0);
});

test('signed-out visitor must log in before seeing purchase settings', async ({ page }) => {
  await fixture(page, null);
  await page.goto(path);
  await expect(page.getByRole('link', { name: 'Đăng nhập', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: linkName, exact: true })).toHaveCount(0);
});

test('narrow purchase settings is read-only, does not call purchase APIs and omits deferred functions', async ({ page }) => {
  await fixture(page, 'ADMIN');
  await page.setViewportSize({ width: 390, height: 700 });
  const requests: string[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/api/') && url.pathname !== '/api/v1/session') {
      requests.push(request.method() + ' ' + url.pathname);
    }
  });
  await page.goto(path);
  const content = page.getByRole('article');
  await expect(content.getByRole('heading', { name: linkName, exact: true })).toBeVisible();
  await expect(content.getByText(/chỉ để xem/i)).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Tìm thiết lập' });
  await expect(search).toBeVisible();
  await expect(content.locator('form, button, input:not([type="search"]), select, textarea, [role="switch"]')).toHaveCount(0);
  await search.fill('mua hang');
  await expect(page.getByRole('navigation', { name: 'Kết quả tìm kiếm' }).getByRole('link', { name: 'Mua hàng', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Thiết lập', exact: true })).toBeVisible();
  await expect(content.getByText(/chi phí nhập|đặt hàng nhập|mua dịch vụ/i)).toHaveCount(0);
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(requests).toEqual([]);
});

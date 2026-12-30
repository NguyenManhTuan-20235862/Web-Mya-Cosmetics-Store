import { expect, test, type Page } from '@playwright/test';

const path = '/settings/currency';
const title = 'Quản lý tiền tệ';

async function fixture(page: Page, role: 'ADMIN' | 'STAFF' | null) {
  await page.route('**/api/v1/**', route => route.fulfill({ status: 503, json: {} }));
  await page.route('**/api/v1/session', route => route.fulfill(role
    ? { json: {enabledModules:['goods','stocktake'], id: 'currency-test', role, displayName: 'Mya', permissions: ['purchase.view'] } }
    : { status: 401, json: {} }));
}

test('Admin finds currency settings in the sidebar, including by keyboard and accent-free search', async ({ page }) => {
  await fixture(page, 'ADMIN');
  await page.goto('/settings/goods');
  await page.getByRole('navigation', { name: 'Thiết lập', exact: true }).getByRole('link', { name: title, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(path + '$'));
  await expect(page.getByRole('navigation', { name: 'Thiết lập', exact: true }).getByRole('link', { name: title })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('navigation', { name: 'Thiết lập', exact: true }).getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thiết lập Hàng hóa' })).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Tìm thiết lập' });
  const result = page.getByRole('navigation', { name: 'Kết quả tìm kiếm' }).getByRole('link', { name: title });
  for (const query of ['Tiền tệ', ' QUAN LY TIEN TE ']) {
    await search.fill(query);
    await expect(result).toHaveAttribute('href', path);
  }
  await search.press('Tab');
  await expect(result).toBeFocused();
  await result.press('Enter');
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
});

test('currency settings on mobile is read-only and does not request a configuration API', async ({ page }) => {
  await fixture(page, 'ADMIN');
  const requests: string[] = [];
  page.on('request', request => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/') && pathname !== '/api/v1/session') requests.push(pathname);
  });
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto(path);
  const content = page.getByRole('article');
  await expect(content.getByText('Đồng Việt Nam (VND)')).toBeVisible();
  await expect(content.getByText('Ví dụ: 1.234.567', { exact: true })).toBeVisible();
  await expect(content.getByText('Ví dụ: 1.234,56789 ₫', { exact: true })).toBeVisible();
  await expect(content.locator('form, button, input:not([type="search"]), select, textarea, [role="switch"]')).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Tìm thiết lập' }).fill('ty gia');
  await expect(page.getByText('Không có kết quả.')).toBeVisible();
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(requests).toEqual([]);
});

test('Staff has no settings link and cannot open the page directly', async ({ page }) => {
  await fixture(page, 'STAFF');
  await page.goto('/warehouse/receipts');
  await expect(page.getByRole('heading', { name: 'Nhập hàng', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: title, exact: true })).toHaveCount(0);
  await page.goto(path);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: title })).toHaveCount(0);
});

test('signed-out user sees login instead of currency settings', async ({ page }) => {
  await fixture(page, null);
  await page.goto(path);
  await expect(page.getByRole('link', { name: 'Đăng nhập', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: title })).toHaveCount(0);
});

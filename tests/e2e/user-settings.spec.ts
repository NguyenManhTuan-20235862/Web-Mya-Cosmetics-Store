import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, key: 'MYA_STAGE60_OWNER' | 'MYA_STAGE60_STAFF') {
  const credential = process.env[key];
  const origin = new URL(test.info().project.use.baseURL!);
  test.skip(!credential || origin.origin !== 'http://localhost:5197', 'Use the Stage 60 local fixture');
  await page.context().addCookies([{ name: 'mya_session', value: credential!, url: origin.origin }]);
}

test('owner opens settings, searches, preserves filters and reads linked details on mobile', async ({ page }) => {
  await signIn(page, 'MYA_STAGE60_OWNER');
  await page.goto('/');
  await page.getByRole('banner').getByRole('button', { name: 'Thiết lập', exact: true }).click();
  await page.getByRole('link', { name: 'Xem tất cả thiết lập', exact: true }).click();
  await page.getByRole('link', { name: 'Quản lý người dùng', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Quản lý người dùng' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'Chủ shop thử' }).getByText('Tôi', { exact: true })).toBeVisible();
  await expect(page.getByText('Tài khoản cũ', { exact: true })).toHaveCount(0);
  const filters = page.getByRole('group', { name: 'Bộ lọc tài khoản' });
  await filters.getByRole('group', { name: 'Vai trò' }).getByRole('button', { name: 'Staff', exact: true }).click();
  await expect(page).toHaveURL(/role=STAFF/);
  await filters.getByRole('group', { name: 'Trạng thái' }).getByRole('button', { name: 'Tất cả', exact: true }).click();
  await expect(page).toHaveURL(/role=STAFF.*status=all/);
  await expect(page.getByRole('link', { name: 'Tài khoản cũ', exact: true })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Tìm tài khoản' }).fill('do hai');
  await expect(page.getByRole('link', { name: 'ĐỖ HẢI', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Tài khoản cũ', exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 840 });
  await page.getByRole('button', { name: /^Bộ lọc/ }).click();
  await expect(filters).toBeHidden();
  await expect(page.getByRole('button', { name: /^Bộ lọc.*2/ })).toBeVisible();
  await page.getByRole('link', { name: 'ĐỖ HẢI', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Chi tiết tài khoản' });
  await expect(dialog.getByText('Hồ sơ Hồng')).toBeVisible();
  await expect(dialog.getByText('—', { exact: true })).toHaveCount(3);
  const deepLink = page.url();
  await page.reload();
  await expect(dialog.getByText('Hồ sơ Hồng')).toBeVisible();
  expect(page.url()).toBe(deepLink);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'ĐỖ HẢI', exact: true })).toBeFocused();
  await page.getByRole('button', { name: /^Bộ lọc/ }).click();
  await filters.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(filters.getByRole('button', { name: 'Đang hoạt động' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Quản lý vai trò' }).click();
  await expect(page.getByRole('heading', { name: 'Vai trò hệ thống' })).toBeVisible();
  await expect(page.getByRole('button', { name: /tạo tài khoản|cấp quyền|khung giờ/i })).toHaveCount(0);
  expect(await page.locator('html').evaluate(node => node.scrollWidth)).toBe(390);
});

test('Back and Forward restore both the search text and results', async ({ page }) => {
  await signIn(page, 'MYA_STAGE60_OWNER');
  await page.goto('/settings/users?role=STAFF&status=all');
  const search = page.getByRole('searchbox', { name: 'Tìm tài khoản' });
  const former = page.getByRole('link', { name: 'Tài khoản cũ', exact: true });
  await expect(former).toBeVisible();
  await search.fill('do hai');
  await search.press('Enter');
  await expect(page).toHaveURL(/q=do\+hai/);
  await expect(former).toHaveCount(0);
  await page.goBack();
  await expect(search).toHaveValue('');
  await expect(former).toBeVisible();
  await page.goForward();
  await expect(search).toHaveValue('do hai');
  await expect(page.getByRole('link', { name: 'ĐỖ HẢI', exact: true })).toBeVisible();
  await expect(former).toHaveCount(0);
});

test('closing details restores the list once and a direct link stays in user settings', async ({ page }) => {
  await signIn(page, 'MYA_STAGE60_OWNER');
  await page.goto('/settings/goods');
  await page.getByRole('link', { name: 'Quản lý người dùng', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/users$/);
  const list = page.url();
  const account = page.getByRole('link', { name: 'ĐỖ HẢI', exact: true });
  await account.click();
  const close = page.getByRole('button', { name: 'Đóng chi tiết' });
  await expect(close).toBeVisible();
  const detail = page.url();
  await close.click();
  await expect(page).toHaveURL(list);
  await expect(account).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL(/\/settings\/goods$/);
  await page.goto(detail);
  await close.click();
  await expect(page).toHaveURL(list);
  await expect(account).toBeVisible();
});

test('staff cannot navigate to management or load its data directly', async ({ page }) => {
  await signIn(page, 'MYA_STAGE60_STAFF');
  await page.goto('/settings/users');
  await expect(page).toHaveURL('http://localhost:5197/');
  await expect(page.getByRole('heading', { name: 'Quản lý người dùng' })).toHaveCount(0);
  await expect(page.getByRole('banner').getByRole('button', { name: 'Thiết lập', exact: true })).toHaveCount(0);
  expect((await page.request.get('/api/v1/users')).status()).toBe(403);
});

import { expect, test } from '@playwright/test';

for (const [width, height] of [[390, 844], [768, 1024], [1440, 900], [740, 360]] as const) {
  test(`màn chào đăng nhập vừa khung ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route('**/api/v1/session', route => route.fulfill({ status: 401 }));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Vào làm việc', level: 1 })).toBeVisible();
    const login = page.getByRole('link', { name: 'Đăng nhập', exact: true });
    await expect(login).toHaveAttribute('href', '/auth/login');
    await expect(login).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Tab');
    await expect(login).toBeFocused();
    const overflow = await page.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight,
    ]);
    expect(overflow).toEqual([0, 0]);
  });
}

for (const [code, message] of [
  ['LOGIN_EXPIRED', 'Lần đăng nhập trước đã hết hạn. Hãy bấm Đăng nhập để vào lại.'],
  ['USER_NOT_PROVISIONED', 'Tài khoản này chưa được cấp quyền vào cửa hàng. Hãy liên hệ chủ cửa hàng.'],
  ['<b>lạ</b>', 'Chưa đăng nhập được. Hãy bấm Đăng nhập để thử lại.'],
] as const) {
  test(`đăng nhập hỏng (${code}) quay về màn chào kèm lời nhắc`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/api/v1/session', route => route.fulfill({ status: 401 }));
    await page.goto('/?login_error=' + encodeURIComponent(code));
    await expect(page.getByRole('alert')).toHaveText(message);
    await expect(page.getByRole('link', { name: 'Đăng nhập', exact: true })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('màn chào bình thường không có lời nhắc', async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({ status: 401 }));
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Đăng nhập', exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

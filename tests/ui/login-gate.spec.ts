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

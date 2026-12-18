import { expect, test } from '@playwright/test';
import { testPng } from '../product-image-fixture.js';

const profile = '/api/v1/settings/store-profile';
const logo = profile + '/logo';

test('uploads and removes the real logo through the Store API and MinIO', async ({ page, baseURL }) => {
  test.skip(!process.env.CI, 'Needs the CI Compose stack and disposable MinIO bucket.');
  if (baseURL !== 'http://localhost:5173') throw new Error('Requires local Store');
  await page.goto('/');
  await page.getByRole('link', { name: 'Đăng nhập', exact: true }).click();
  await page.locator('#username').fill('admin');
  await page.locator('#password').fill('MyaLocalTest123!');
  await page.locator('#kc-login').click();
  await expect(page.getByRole('button', { name: 'Mua hàng', exact: true })).toBeVisible();
  const before = await (await page.request.get(profile)).json();
  if (before.logo !== null) throw new Error('Use a fresh CI profile when testing logo upload');
  const png = testPng();
  let uploadedId: string | undefined;
  try {
    await page.goto('/settings/store-profile');
    const panel = page.getByRole('region', { name: 'Logo cửa hàng' });
    await panel.getByLabel('Tệp logo cửa hàng').setInputFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: png });
    await expect(panel.getByRole('img', { name: 'Logo xem trước' })).toBeVisible();
    const request = page.waitForResponse(r => r.request().method() === 'PUT' && new URL(r.url()).pathname === logo);
    await panel.getByRole('button', { name: 'Lưu logo', exact: true }).click();
    const saved = await request;
    expect(saved.ok(), await saved.text()).toBe(true);
    uploadedId = (await saved.json()).logo.id;
    const storedImage = await page.request.get(logo);
    expect(storedImage.status()).toBe(200);
    expect((await storedImage.body()).equals(png)).toBe(true);
    await panel.getByRole('button', { name: 'Gỡ logo', exact: true }).click();
    await panel.getByRole('button', { name: 'Xác nhận gỡ logo' }).click();
    await expect(panel.getByText('Mya', { exact: true })).toBeVisible();
    expect((await page.request.get(logo)).status()).toBe(404);
  } finally {
    const current = await (await page.request.get(profile)).json();
    if (uploadedId && current.logo?.id === uploadedId) {
      const removal = await page.request.delete(logo + '?expectedVersion=' + current.version, { headers: { origin: baseURL } });
      expect(removal.ok(), await removal.text()).toBe(true);
    }
  }
});

import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const path = '/api/v1/settings/store-profile';

test('Admin edits the real store profile, survives reload, and rejects a stale version', async ({ page, baseURL }) => {
  if (baseURL !== 'http://localhost:5173') throw new Error('Requires local Store');
  const token = process.env.MYA_STORE_PROFILE_E2E_SESSION;
  if (token) {
    const db = new URL(process.env.DATABASE_URL ?? '');
    if (db.hostname !== '127.0.0.1' || !db.pathname.endsWith('_test')) throw new Error('Requires the isolated local E2E fixture');
    await page.context().addCookies([{ name: 'mya_session', value: token, url: baseURL }]);
  } else {
    await page.goto('/');
    await page.getByRole('link', { name: 'Đăng nhập', exact: true }).click();
    await page.locator('#username').fill('admin');
    await page.locator('#password').fill('MyaLocalTest123!');
    await page.locator('#kc-login').click();
    await expect(page.getByRole('button', { name: 'Mua hàng', exact: true })).toBeVisible();
  }
  const before = await page.request.get(path);
  expect(before.ok(), await before.text()).toBe(true);
  const old = await before.json();
  const custom = 'Mya E2E ' + randomUUID().slice(0, 8);
  try {
    await page.goto('/settings/store-profile');
    await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Tên cửa hàng', { exact: true }).fill(custom);
    await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page.getByText('Đã lưu thông tin cửa hàng.')).toBeVisible();
    await page.reload();
    await expect(page.getByText(custom, { exact: true })).toBeVisible();
    const stale = await page.request.patch(path, {
      headers: { origin: baseURL }, data: { name: 'Bản cũ không được lưu', expectedVersion: old.version },
    });
    expect(stale.status()).toBe(409);
    expect(await stale.json()).toMatchObject({ code: 'STORE_PROFILE_VERSION_CONFLICT' });
    expect(await (await page.request.get(path)).json()).toMatchObject({ name: custom, version: old.version + 1 });
  } finally {
    const now = await (await page.request.get(path)).json();
    if (now.name === custom && now.version === old.version + 1) {
      const restore = await page.request.patch(path, {
        headers: { origin: baseURL }, data: { name: old.name, expectedVersion: now.version },
      });
      expect(restore.ok(), await restore.text()).toBe(true);
    }
  }
});

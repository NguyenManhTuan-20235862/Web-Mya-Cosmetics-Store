import { expect, test } from '@playwright/test';

test('previews the logo, keeps it on upload error, then supports explicit replacement and removal', async ({ page }) => {
  const api = '/api/v1/settings/store-profile';
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aKvwAAAAASUVORK5CYII=', 'base64');
  const patch = { name: 'Mya Cosmetics', phone: null, addressLine: null, provinceCode: null, wardCode: null,
    countryCode: 'VN', accessUrl: 'http://localhost:5173', logo: null as null | { id: string }, version: 1, updatedAt: '2026-12-18T10:00:00Z' };
  let uploads = 0;
  await page.route('**/api/v1/session', r => r.fulfill({ json: {enabledModules:['goods','stocktake'], id: 'test', role: 'ADMIN', displayName: 'Mya' } }));
  await page.route('**' + api, r => r.fulfill({ json: patch }));
  await page.route('**' + api + '/administrative-areas', r => r.fulfill({ json: { catalogVersion: 'test', items: [] } }));
  await page.route('**' + api + '/logo?*', r => {
    if (r.request().method() === 'GET') return r.fulfill({ body: png, contentType: 'image/png' });
    if (r.request().method() === 'PUT') {
      const expected = new URL(r.request().url()).searchParams.get('expectedVersion');
      expect(expected).toBe(String(patch.version));
      if (++uploads === 1) return r.fulfill({ status: 503, json: { detail: 'Kho ảnh tạm lỗi' } });
      patch.logo = { id: 'logo-test-' + uploads }; patch.version++;
    } else { patch.logo = null; patch.version++; }
    return r.fulfill({ json: patch });
  });
  await page.goto('/settings/store-profile');
  const logo = page.getByRole('region', { name: 'Logo cửa hàng' });
  const file = logo.getByLabel('Tệp logo cửa hàng');
  await expect(logo.getByText('Mya', { exact: true })).toBeVisible();
  await file.setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png });
  await expect(logo.getByRole('img', { name: 'Logo xem trước' })).toBeVisible();
  await logo.getByRole('button', { name: 'Lưu logo' }).click();
  await expect(logo.getByRole('alert')).toHaveText('Kho ảnh tạm lỗi');
  await expect(logo.getByRole('img', { name: 'Logo xem trước' })).toBeVisible();
  await logo.getByRole('button', { name: 'Lưu logo' }).click();
  await expect(logo.getByRole('img', { name: 'Logo hiện tại' })).toBeVisible();
  await file.setInputFiles({ name: 'logo.webp', mimeType: 'image/webp', buffer: Buffer.alloc(2_097_153) });
  await expect(logo.getByRole('alert')).toContainText('2 MB');
  expect(uploads).toBe(2);
  await logo.getByRole('button', { name: 'Gỡ logo', exact: true }).click();
  await logo.getByRole('button', { name: 'Giữ logo', exact: true }).click();
  await expect(logo.getByRole('img', { name: 'Logo hiện tại' })).toBeVisible();
  await logo.getByRole('button', { name: 'Gỡ logo', exact: true }).click();
  await logo.getByRole('button', { name: 'Xác nhận gỡ logo' }).click();
  await expect(logo.getByText('Mya', { exact: true })).toBeVisible();
});

test('a local profile save keeps the chosen logo valid and a remote conflict requires review', async ({ page }) => {
  const api = '/api/v1/settings/store-profile';
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aKvwAAAAASUVORK5CYII=', 'base64');
  const profile = { name: 'Mya', logo: null as null | { id: string }, version: 1, phone: null, addressLine: null, provinceCode: null, wardCode: null };
  const sent: number[] = [];
  await page.route('**/api/v1/session', r => r.fulfill({ json: {enabledModules:['goods','stocktake'], id: 'test', role: 'ADMIN', displayName: 'Mya' } }));
  await page.route('**' + api + '/administrative-areas', r => r.fulfill({ json: { items: [] } }));
  await page.route('**' + api, r => {
    if (r.request().method() === 'PATCH') { profile.name = 'Mya mới'; profile.version++; }
    return r.fulfill({ json: profile });
  });
  await page.route('**' + api + '/logo?*', r => {
    if (r.request().method() === 'GET') return r.fulfill({ body: png, contentType: 'image/png' });
    sent.push(Number(new URL(r.request().url()).searchParams.get('expectedVersion')));
    if (sent.length === 1) {
      profile.version++; profile.logo = { id: 'remote' };
      return r.fulfill({ status: 409, json: { detail: 'Hồ sơ đã đổi' } });
    }
    return r.fulfill({ json: { ...profile, version: 4, logo: { id: 'new' } } });
  });
  await page.goto('/settings/store-profile');
  await page.getByLabel('Tệp logo cửa hàng').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('button', { name: 'Chỉnh sửa' }).click();
  await page.getByLabel('Tên cửa hàng', { exact: true }).fill('Mya mới');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  const save = page.getByRole('button', { name: 'Lưu logo' });
  await save.click();
  await expect(page.getByRole('alert')).toHaveText('Hồ sơ đã đổi');
  await expect(save).toBeDisabled();
  await page.getByRole('button', { name: /Tải bản mới và giữ/ }).click();
  await expect(page.getByAltText('Logo hiện tại')).toHaveAttribute('src', /remote$/);
  await expect(page.getByAltText('Logo xem trước')).toBeVisible();
  expect(sent).toEqual([2]);
  await save.click();
  await expect(page.getByAltText('Logo hiện tại')).toHaveAttribute('src', /new$/);
  expect(sent).toEqual([2, 3]);
});

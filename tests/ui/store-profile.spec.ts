import { expect, test, type Page } from '@playwright/test';

const ui = '/settings/store-profile';
const api = '/api/v1/settings/store-profile';

async function fixture(page: Page, role: 'ADMIN' | 'STAFF' = 'ADMIN') {
  const initial = { name: 'Mya Cosmetics', phone: null, addressLine: null, provinceCode: '01', wardCode: '00004',
    countryCode: 'VN', accessUrl: 'http://localhost:5173', logo: null, version: 1, updatedAt: '2026-12-18T10:00:00Z' };
  const calls: unknown[] = [];
  let mode: 'pass' | 'conflict' | 'fail' = 'pass';
  await page.route('**/api/v1/session', route => route.fulfill({ json: {enabledModules:['goods','stocktake'],
    id: 'store-admin-test', role, displayName: 'Mya', permissions: ['purchase.view'],
  } }));
  await page.route('**' + api + '/administrative-areas*', route => {
    const parent = new URL(route.request().url()).searchParams.get('provinceCode');
    const items = parent === '01' ? [{ code: '00004', name: 'Phường Ba Đình' }]
      : parent === '79' ? [{ code: '26740', name: 'Phường Sài Gòn' }]
      : [{ code: '01', name: 'Thành phố Hà Nội' }, { code: '79', name: 'Thành phố Hồ Chí Minh' }];
    return route.fulfill({ json: { catalogVersion: 'fixture', items } });
  });
  await page.route('**' + api, route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: initial });
    const updated = route.request().postDataJSON();
    calls.push(updated);
    if (mode === 'fail') return route.fulfill({ status: 503, json: { detail: 'Không lưu được' } });
    if (mode === 'conflict') {
      initial.name = 'Phiên khác'; initial.version = 2;
      return route.fulfill({ status: 409, json: { detail: 'Hồ sơ đã đổi ở phiên khác' } });
    }
    return route.fulfill({ json: { ...initial, ...updated, version: 2 } });
  });
  return { calls, setMode: (next: typeof mode) => { mode = next; } };
}

test('Admin can find the page, filter province without accents and save a normalized address', async ({ page }) => {
  const { calls } = await fixture(page);
  await page.goto('/settings/goods');
  await page.getByRole('searchbox', { name: 'Tìm thiết lập hàng hóa' }).fill('thong tin cua hang');
  await page.getByRole('navigation', { name: 'Kết quả tìm kiếm' }).getByRole('link', { name: 'Thông tin cửa hàng' }).click();
  await page.getByRole('button', { name: 'Chỉnh sửa' }).click();
  const dialog = page.getByRole('dialog', { name: 'Chỉnh sửa thông tin cửa hàng' });
  const save = dialog.getByRole('button', { name: 'Lưu', exact: true });
  await expect(save).toBeDisabled();
  await dialog.getByLabel('Tên cửa hàng', { exact: true }).fill('  Mya mới ');
  await dialog.getByLabel('Số điện thoại', { exact: false }).fill('+84 901 234 567');
  await dialog.getByRole('searchbox', { name: 'Tìm tỉnh/thành phố' }).fill('ho chi minh');
  await dialog.getByRole('combobox', { name: 'Tỉnh/Thành phố' }).selectOption('79');
  await expect(dialog.getByRole('combobox', { name: 'Phường/Xã' })).toHaveValue('');
  await dialog.getByRole('searchbox', { name: 'Tìm phường/xã' }).fill('sai gon');
  await dialog.getByRole('combobox', { name: 'Phường/Xã' }).selectOption('26740');
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('Mya mới', { exact: true })).toBeVisible();
  await expect(page.getByText('Đã lưu thông tin cửa hàng.')).toBeVisible();
  expect(calls).toEqual([{ expectedVersion: 1, name: 'Mya mới', phone: '0901234567', addressLine: null, provinceCode: '79', wardCode: '26740' }]);
});

test('browser Back requires confirmation and preserves the profile until discard', async ({ page }) => {
  const { calls } = await fixture(page);
  await page.goto('/settings/goods');
  await page.getByRole('navigation', { name: 'Thiết lập hàng hóa' }).getByRole('link', { name: 'Thông tin cửa hàng' }).click();
  await page.getByRole('button', { name: 'Chỉnh sửa' }).click();
  const field = page.getByLabel('Tên cửa hàng', { exact: true });
  await field.fill('Bản nháp');
  await page.goBack();
  await page.getByRole('button', { name: 'Tiếp tục chỉnh sửa' }).click();
  await expect(field).toHaveValue('Bản nháp');
  await expect(page).toHaveURL(/\/settings\/store-profile$/);
  await page.goBack();
  await page.getByRole('button', { name: 'Bỏ thay đổi' }).click();
  await expect(page).toHaveURL(/\/settings\/goods$/);
  expect(calls).toEqual([]);
});

test('Staff cannot open the profile route or trigger a profile API request', async ({ page }) => {
  await fixture(page, 'STAFF');
  const requests: string[] = [];
  page.on('request', req => { if (new URL(req.url()).pathname.startsWith(api)) requests.push(req.url()); });
  await page.goto(ui);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Thông tin cửa hàng', exact: true })).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('dirty close and conflicts keep the draft until the owner explicitly discards or reloads', async ({ page }) => {
  const { calls, setMode } = await fixture(page);
  await page.setViewportSize({ width: 390, height: 730 });
  await page.goto(ui);
  await page.getByRole('button', { name: 'Chỉnh sửa' }).click();
  const dialog = page.getByRole('dialog');
  const field = dialog.getByLabel('Tên cửa hàng', { exact: true });
  const save = dialog.getByRole('button', { name: 'Lưu', exact: true });
  await field.fill('   ');
  await expect(save).toBeDisabled();
  await field.fill('Bản nháp');
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('region', { name: 'Xác nhận bỏ thay đổi' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Tiếp tục chỉnh sửa' }).click();
  await expect(field).toHaveValue('Bản nháp');
  setMode('fail');
  await save.click();
  await expect(dialog.getByRole('alert')).toHaveText('Không lưu được');
  await expect(field).toHaveValue('Bản nháp');
  setMode('conflict');
  await save.click();
  await expect(dialog.getByRole('alert')).toHaveText('Hồ sơ đã đổi ở phiên khác');
  await expect(save).toBeDisabled();
  await expect(field).toHaveValue('Bản nháp');
  expect(calls).toHaveLength(2);
  await dialog.getByRole('button', { name: 'Tải bản mới và bỏ nháp' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('Phiên khác', { exact: true })).toBeVisible();
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

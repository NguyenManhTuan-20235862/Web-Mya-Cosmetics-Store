import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('Admin manages a new employee and Staff login in a disposable Keycloak realm', async ({ page, baseURL }) => {
  const session = process.env.MYA_STAGE60_OWNER;
  test.skip(!session || baseURL !== 'http://localhost:5197' || process.env.MYA_STAGE61_DISPOSABLE !== '1',
    'Requires a dedicated local database and disposable Keycloak realm');
  await page.context().addCookies([{ name: 'mya_session', value: session!, url: baseURL! }]);
  const username = 'mya-' + randomUUID().slice(0, 12);
  const name = 'Nhân viên ' + username;
  const fillTemporary = async () => {
    const temporary = randomUUID();
    await page.getByLabel('Mật khẩu tạm', { exact: true }).fill(temporary);
    await page.getByLabel('Nhập lại mật khẩu', { exact: true }).fill(temporary);
  };
  await page.goto('/settings/users');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await page.getByRole('combobox', { name: 'Hồ sơ nhân viên' }).selectOption('new');
  await page.getByLabel('Tên hiển thị', { exact: true }).fill(name);
  await page.getByLabel('Tên đăng nhập', { exact: true }).fill(username);
  await fillTemporary();
  await page.getByRole('button', { name: 'Lưu' }).click();
  await page.getByRole('link', { name, exact: true }).click();
  const details = page.getByRole('dialog', { name: 'Chi tiết tài khoản' });
  await details.getByRole('button', { name: 'Sửa thông tin' }).click();
  await page.getByLabel('Tên hiển thị', { exact: true }).fill(name + ' mới');
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(details.getByText(name + ' mới', { exact: true }).first()).toBeVisible();
  await details.getByRole('button', { name: 'Đặt lại mật khẩu' }).click();
  await fillTemporary();
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByLabel('Mật khẩu tạm')).toHaveCount(0);
  for (const action of ['Ngừng hoạt động', 'Kích hoạt lại']) {
    await details.getByRole('button', { name: action }).click();
    await page.getByRole('button', { name: 'Xác nhận' }).click();
    await expect(details.getByRole('button', { name: action })).toHaveCount(0);
  }
  await page.reload();
  await expect(details.getByRole('button', { name: 'Ngừng hoạt động' })).toBeVisible();
});

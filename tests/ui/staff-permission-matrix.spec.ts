import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { mockFlatProductCatalog } from './product-catalog-fixture.js';

const owner = {enabledModules:['goods','stocktake'], id: randomUUID(), displayName: 'Chủ shop', role: 'ADMIN', isSelf: true, active: true, employee: null };
const staff = {enabledModules:['goods','stocktake'], id: randomUUID(), displayName: 'Staff thử', role: 'STAFF', isSelf: false,
  active: true, employee: null, username: 'staff-test', phone: null, email: null };
const groups = [{ key: 'receipts', label: 'Nhập hàng', permissions: [
  { code: 'purchase.view', label: 'Xem phiếu của mình', requires: [] },
  { code: 'purchase.view.others', label: 'Xem phiếu của người khác', requires: ['purchase.view'] },
  { code: 'purchase.edit.others', label: 'Sửa phiếu của người khác', requires: ['purchase.view', 'purchase.view.others'] },
] }];
const matrix = { userId: staff.id, groups, permissions: [] as string[], unmanagedPermissions: 0, version: 'a'.repeat(64) };

test('the owner edits explicit Staff scope, reloads after conflict and sees a saved result on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 840 });
  await page.route('**/api/v1/session', route => route.fulfill({ json: { ...owner, permissions: [] } }));
  await page.route('**/api/v1/user-list-columns', route => route.fulfill({json:{columns:['displayName','username','phone','role','status']}}));
  await page.route('**/api/v1/users?*', route =>
    route.fulfill({ json: { items: [owner, staff], page: 1, pageSize: 20, total: 2, hasMore: false } }));
  await page.route('**/api/v1/users/' + owner.id, route => route.fulfill({ json: owner }));
  await page.route('**/api/v1/users/' + staff.id, route => route.fulfill({ json: staff }));
  let serverMatrix = matrix;
  let writes = 0;
  await page.route('**/api/v1/users/' + staff.id + '/permissions', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: serverMatrix });
    const payload = route.request().postDataJSON();
    if (++writes === 1) {
      expect(payload).toEqual({ version: matrix.version, permissions: ['purchase.view'] });
      serverMatrix = { ...matrix, version: 'b'.repeat(64), permissions: ['purchase.view'] };
      return route.fulfill({ status: 409, json: { detail: 'Quyền đã thay đổi.' } });
    }
    expect(payload).toEqual({ version: 'b'.repeat(64), permissions: ['purchase.view', 'purchase.view.others'] });
    serverMatrix = { ...matrix, version: 'c'.repeat(64), permissions: payload.permissions };
    return route.fulfill({ json: serverMatrix });
  });
  await page.goto('/settings/users');
  await page.getByRole('link', { name: owner.displayName, exact: true }).click();
  await expect(page.getByRole('button', { name: 'Phân quyền', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Đóng chi tiết' }).click();
  await page.getByRole('link', { name: staff.displayName, exact: true }).click();
  await page.getByRole('button', { name: 'Phân quyền', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Phân quyền Staff' });
  await expect(dialog).toBeVisible();
  const mine = dialog.getByRole('checkbox', { name: /^Xem phiếu của mình/ });
  const others = dialog.getByRole('checkbox', { name: /^Xem phiếu của người khác/ });
  const edit = dialog.getByRole('checkbox', { name: /^Sửa phiếu của người khác/ });
  const save = dialog.getByRole('button', { name: 'Lưu quyền' });
  await expect(save).toBeDisabled();
  await expect(others).toBeDisabled();
  await mine.check();
  await others.check();
  await edit.check();
  await mine.uncheck();
  await expect(others).not.toBeChecked();
  await expect(edit).not.toBeChecked();
  await mine.check();
  await save.click();
  await expect(dialog.getByRole('alert')).toHaveText('Quyền đã thay đổi.');
  await dialog.getByRole('button', { name: 'Tải lại quyền' }).click();
  await expect(mine).toBeChecked();
  await expect(others).not.toBeChecked();
  await others.check();
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('Đã cập nhật quyền.', { exact: true })).toBeVisible();
  expect(writes).toBe(2);
  expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBe(390);
});

test('a failed session refresh locks open dialogs and preserves drafts only until logout', async ({ page }) => {
  let status = 200;
  let writes = 0;
  await page.route('**/api/v1/session', route =>
    route.fulfill({ status, json: status === 200 ? { ...owner, permissions: [] } : {} }));
  await page.route('**/api/v1/user-list-columns', route => route.fulfill({json:{columns:['displayName','username','phone','role','status']}}));
  await page.route('**/api/v1/users?*', route =>
    route.fulfill({ json: { items: [staff], page: 1, pageSize: 20, total: 1, hasMore: false } }));
  await page.route('**/api/v1/users/' + staff.id, route => route.fulfill({ json: staff }));
  await page.route('**/api/v1/users/' + staff.id + '/permissions', route => {
    if (route.request().method() !== 'GET') writes++;
    return route.fulfill({ json: matrix });
  });
  await page.goto('/settings/users');
  await page.getByRole('link', { name: staff.displayName, exact: true }).click();
  await page.getByRole('button', { name: 'Phân quyền', exact: true }).click();
  const draft = page.getByRole('checkbox', { name: /^Xem phiếu của mình/ });
  await draft.check();
  const retry = page.getByRole('button', { name: 'Thử lại' });
  for (const recovery of [200, 401]) {
    status = 503;
    await page.evaluate(() => window.dispatchEvent(new Event('mya:permission-denied')));
    await expect(retry).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.staff-permissions-dialog')).toBeHidden();
    await expect(page.getByText(owner.displayName, { exact: true })).toBeHidden();
    status = recovery;
    await retry.click();
    if (recovery === 200) await expect(draft).toBeChecked();
  }
  await expect(page.getByRole('link', { name: 'Đăng nhập' })).toBeVisible();
  await expect(page.locator('.staff-permissions-dialog')).toHaveCount(0);
  expect(writes).toBe(0);
});

test('the active Staff workspace drops restricted routes and data on session refresh', async ({ page }) => {
  let permissions = ['product.view'];
  await page.route('**/api/v1/session', route => route.fulfill({ json: { ...staff, permissions } }));
  await mockFlatProductCatalog(page, () => []);
  await page.goto('/products');
  await expect(page.getByRole('link', { name: 'Hàng hóa', exact: true })).toBeVisible();
  await expect(page.getByRole('banner').getByRole('button', { name: 'Thiết lập', exact: true })).toHaveCount(0);
  permissions = [];
  const fresh = page.waitForResponse(response => new URL(response.url()).pathname === '/api/v1/session');
  await page.evaluate(() => window.dispatchEvent(new Event('mya:permission-denied')));
  await fresh;
  await expect(page.getByRole('link', { name: 'Hàng hóa', exact: true })).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
});

test('a Staff session without a permissions list keeps access denied', async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({ json: staff }));
  await page.goto('/products');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: 'Hàng hóa', exact: true })).toHaveCount(0);
  await expect(page.getByRole('banner').getByRole('button', { name: 'Thiết lập', exact: true })).toHaveCount(0);
});

test('Đóng hộp phân quyền khi đang sửa thì hỏi trước, giữ lại đúng các quyền vừa chọn', async ({ page }) => {
  let writes = 0;
  await page.route('**/api/v1/session', route => route.fulfill({ json: { ...owner, permissions: [] } }));
  await page.route('**/api/v1/user-list-columns', route => route.fulfill({json:{columns:['displayName','username','phone','role','status']}}));
  await page.route('**/api/v1/users?*', route =>
    route.fulfill({ json: { items: [owner, staff], page: 1, pageSize: 20, total: 2, hasMore: false } }));
  await page.route('**/api/v1/users/' + staff.id, route => route.fulfill({ json: staff }));
  await page.route('**/api/v1/users/' + staff.id + '/permissions', route => {
    if (route.request().method() !== 'GET') writes++;
    return route.fulfill({ json: matrix });
  });
  await page.goto('/settings/users');
  await page.getByRole('link', { name: staff.displayName, exact: true }).click();
  await page.getByRole('button', { name: 'Phân quyền', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Phân quyền Staff' });
  const mine = dialog.getByRole('checkbox', { name: /^Xem phiếu của mình/ });
  await mine.check();
  await page.keyboard.press('Escape');
  await dialog.getByRole('button', { name: 'Tiếp tục chỉnh' }).click();
  await expect(mine).toBeChecked();
  await page.keyboard.press('Escape');
  await dialog.getByRole('button', { name: 'Bỏ thay đổi' }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Phân quyền', exact: true }).click();
  await expect(mine).not.toBeChecked();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(writes).toBe(0);
});

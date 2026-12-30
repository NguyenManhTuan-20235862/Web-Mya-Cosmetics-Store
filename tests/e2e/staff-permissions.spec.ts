import { createHash, randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { makeDb } from '../../apps/server/src/platform/db.js';

test('Admin verifies Staff permissions and the customer profile, address and export workflow', async ({ page, browser, baseURL }) => {
  const dbUrl = process.env.MYA_PERMISSION_E2E_DB;
  test.skip(!process.env.CI && !dbUrl, 'Explicit local disposable Store database required');
  if (!dbUrl || dbUrl !== process.env.DATABASE_URL || baseURL !== 'http://localhost:5173') {
    throw Error('Point the API and permissions test at the same disposable local database');
  }
  const url = new URL(dbUrl);
  if (url.hostname !== '127.0.0.1' || url.pathname !== '/mya_permissions_test') throw Error('Only the disposable permissions DB');
  const db = makeDb(url.href);
  const staffContext = await browser.newContext({ baseURL });
  try {
    if (await db.selectFrom('users').select('id').limit(1).executeTakeFirst()) throw Error('Use a fresh migrated DB');
    const signIn = async (context: typeof staffContext, role: 'ADMIN' | 'STAFF', display_name: string) => {
      const { id } = await db.insertInto('users').values({ role, display_name, issuer: 'browser-test', subject: randomUUID() })
        .returning('id').executeTakeFirstOrThrow();
      const token = randomUUID();
      await db.insertInto('sessions').values({
        user_id: id, token_hash: createHash('sha256').update(token).digest('hex'), expires_at: new Date(Date.now() + 120_000),
      }).execute();
      await context.addCookies([{ name: 'mya_session', value: token, url: baseURL! }]);
      return id;
    };
    const ownerId = await signIn(page.context(), 'ADMIN', 'Chủ shop thử');
    const staffId = await signIn(staffContext, 'STAFF', 'Nhân viên thử');
    const { id: productId } = await db.insertInto('products').values({
      sku: 'PERM-TEST-01', name: 'Mẫu phân quyền riêng', sale_price_vnd: '10000',
    }).returning('id').executeTakeFirstOrThrow();
    const staffPage = await staffContext.newPage();
    await staffPage.goto('/products');
    await expect(staffPage.getByRole('link', { name: 'Hàng hóa', exact: true })).toHaveCount(0);
    expect((await staffPage.request.get('/api/v1/product-catalog')).status()).toBe(403);

    await page.goto('/settings/users');
    await page.getByRole('link', { name: 'Nhân viên thử', exact: true }).click();
    const open = page.getByRole('button', { name: 'Phân quyền', exact: true });
    const dialog = page.getByRole('dialog', { name: 'Phân quyền Staff' });
    const catalog = dialog.getByRole('checkbox', { name: 'Xem danh mục', exact: true });
    await open.click();
    await catalog.check();
    await dialog.getByRole('button', { name: 'Lưu quyền' }).click();
    await expect(page.getByText('Đã cập nhật quyền.', { exact: true })).toBeVisible();

    expect((await staffPage.request.get('/api/v1/product-catalog')).status()).toBe(200);
    expect((await staffPage.request.get('/api/v1/products/' + productId + '/stock-balance-cost')).status()).toBe(403);
    await staffPage.goto('/products');
    await expect(staffPage.getByRole('link', { name: 'Hàng hóa', exact: true })).toBeVisible();
    await expect(staffPage.getByText('Mẫu phân quyền riêng', { exact: true }).first()).toBeVisible();
    await expect(staffPage.getByRole('banner').getByRole('button', { name: 'Thiết lập', exact: true })).toHaveCount(0);

    await open.click();
    await catalog.uncheck();
    await dialog.getByRole('button', { name: 'Lưu quyền' }).click();
    await expect(page.getByText('Đã cập nhật quyền.', { exact: true })).toBeVisible();
    await staffPage.bringToFront();
    const forbidden = await staffPage.evaluate(() => fetch('/api/v1/product-catalog').then(response => response.status));
    expect(forbidden).toBe(403);
    // A visible tab refreshes its session without a reload or sign-in.
    await expect(staffPage.getByRole('link', { name: 'Hàng hóa', exact: true })).toHaveCount(0, { timeout: 40_000 });
    await expect(staffPage.getByText('Mẫu phân quyền riêng', { exact: true })).toHaveCount(0);
    expect((await staffPage.request.get('/api/v1/session')).status()).toBe(200);
    expect((await page.request.get('/api/v1/product-catalog')).status()).toBe(200);
    expect(await db.selectFrom('audit_logs').select('actor_id').where('entity_id', '=', staffId)
      .where('action', '=', 'staff.permissions_updated').execute()).toEqual([{ actor_id: ownerId }, { actor_id: ownerId }]);
    await db.insertInto('customers').values({
      code: 'KH-TEST-01', name: 'Đỗ Mỹ thử', secondary_phone: '0900100011', created_by: ownerId,
    }).execute();
    await open.click();
    const viewCustomers = dialog.getByRole('checkbox', { name: 'Xem hồ sơ khách hàng', exact: true });
    await viewCustomers.check();
    await dialog.getByRole('button', { name: 'Lưu quyền' }).click();
    await expect(page.getByText('Đã cập nhật quyền.', { exact: true })).toBeVisible();
    await staffPage.goto('/customers');
    await staffPage.getByRole('searchbox', { name: 'Tìm khách hàng' }).fill('do my');
    await staffPage.getByRole('searchbox', { name: 'Tìm khách hàng' }).press('Enter');
    await staffPage.getByRole('button', { name: 'KH-TEST-01', exact: true }).click();
    await expect(staffPage.getByRole('region', { name: 'Hồ sơ khách hàng' })).toContainText('Đỗ Mỹ thử');
    await expect(staffPage.getByText('0900100011', { exact: true })).toHaveCount(0);

    await open.click();
    await dialog.getByRole('checkbox', { name: 'Xem và tìm theo thông tin liên hệ', exact: true }).check();
    await dialog.getByRole('button', { name: 'Lưu quyền' }).click();
    await expect(page.getByText('Đã cập nhật quyền.', { exact: true })).toBeVisible();
    await staffPage.reload();
    await staffPage.getByRole('searchbox', { name: 'Tìm khách hàng' }).fill('0900100011');
    await staffPage.getByRole('searchbox', { name: 'Tìm khách hàng' }).press('Enter');
    await staffPage.getByRole('button', { name: 'KH-TEST-01', exact: true }).click();
    await expect(staffPage.getByRole('region', { name: 'Hồ sơ khách hàng' })).toContainText('0900100011');
    await expect(staffPage).toHaveURL(/\/customers$/);

    await page.goto('/settings/customers');
    const requirePhone = page.getByRole('checkbox', { name: 'Điện thoại chính', exact: true });
    await requirePhone.click();
    await expect(page.getByText('Đã lưu thiết lập.')).toBeVisible();
    await expect(requirePhone).toBeChecked();
    await page.goto('/customers');
    await page.locator('.work-bar').getByRole('button', { name: 'Khách hàng', exact: true }).click();
    const editor = page.getByRole('dialog', { name: 'Tạo khách hàng' });
    await editor.getByLabel('Tên khách hàng', { exact: true }).fill('Hồ sơ thử xuyên hệ thống');
    const mainPhone = editor.getByLabel('Điện thoại 1', { exact: true });
    await expect(mainPhone).toHaveAttribute('required', '');
    await mainPhone.fill('0900100011');
    await editor.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(editor.getByRole('alert')).toContainText('đã được dùng');
    await editor.getByRole('button', { name: 'Xác nhận dùng chung số' }).click();
    await expect(page.getByText('Đã thêm khách hàng.')).toBeVisible();
    const created = await db.selectFrom('customers').select(['id', 'code']).where('name', '=', 'Hồ sơ thử xuyên hệ thống').executeTakeFirstOrThrow();
    const rowButton = page.getByRole('button', { name: created.code, exact: true });
    await rowButton.click();
    const panel = page.getByRole('region', { name: 'Hồ sơ khách hàng' });
    await panel.getByRole('tab', { name: 'Địa chỉ nhận hàng', exact: true }).click();
    await panel.getByRole('button', { name: 'Địa chỉ mới' }).click();
    const address = page.getByRole('dialog', { name: 'Thêm địa chỉ nhận mới' });
    await address.getByLabel('Tên địa chỉ').fill('Nhà thử');
    await address.getByLabel('Tên người nhận', { exact: true }).fill('Mya thử');
    await address.getByLabel('Số điện thoại').fill('0900100011');
    await address.getByLabel('Địa chỉ', { exact: true }).fill('Đường thử');
    await address.getByLabel('Tỉnh/Thành phố').selectOption('01');
    await address.getByLabel('Phường/Xã').selectOption('00004');
    await address.getByRole('checkbox', { name: 'Đặt làm mặc định' }).check();
    await address.getByRole('button', { name: 'Xong', exact: true }).click();
    await expect(panel.getByRole('rowheader', { name: 'Nhà thử Mặc định', exact: true })).toBeVisible();

    await page.getByRole('checkbox', { name: 'Chọn ' + created.code }).check();
    await page.getByRole('button', { name: 'Xuất file' }).click();
    const exporting = page.getByRole('dialog', { name: 'Xuất danh sách khách hàng' });
    await exporting.getByLabel('Định dạng').selectOption('csv');
    const downloading = page.waitForEvent('download');
    await exporting.getByRole('button', { name: 'Tải xuống' }).click();
    const file = await downloading;
    expect(file.suggestedFilename()).toMatch(/^KhachHang_\d{8}-\d{4}\.csv$/);
    expect(await (await page.request.get('/api/v1/customers/' + created.id)).json()).not.toHaveProperty('currentDebt');
  } finally {
    await staffContext.close();
    await db.destroy();
  }
});

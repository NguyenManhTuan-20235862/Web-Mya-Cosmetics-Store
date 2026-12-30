import { expect, test } from '@playwright/test';

for (const width of [390, 768, 1440]) test(`SUP-AC11: Enter mở sửa NCC, Escape trả focus đúng nút ở ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  const row = { id: '00000000-0000-4000-8000-000000000001', name: 'NCC thử focus', code: 'NCC000001', groupId: null,
    groupName: null, createdAt: null, version: 1 };
  await page.route('**/api/v1/session', route => route.fulfill({ json: { id: 'supplier-focus', role: 'ADMIN', permissions: ['supplier.view'], enabledModules: ['goods'], displayName: 'Thử' } }));
  await page.route('**/api/v1/supplier-groups', route => route.fulfill({ json: [] }));
  await page.route('**/api/v1/supplier-administrative-areas*', route => route.fulfill({ json: { catalogVersion: 'test', items: [] } }));
  await page.route('**/api/v1/supplier-list-columns', route => route.fulfill({ json: { columns: ['name','code'] } }));
  await page.route('**/api/v1/suppliers?*', route => route.fulfill({ json: { items: [row], total: 1, page: 1, pageSize: 20 } }));
  let detailReads = 0;
  await page.route('**/api/v1/suppliers/' + row.id, async route => {
    detailReads++;
    // Hold the invalidation response briefly so focus is restored after the button re-enables.
    if (detailReads > 1) await new Promise(resolve => setTimeout(resolve, 150));
    return route.fulfill({ json: row });
  });
  await page.goto('/purchase/suppliers');
  const profile = page.getByRole('button', { name: row.name, exact: true });
  await profile.focus(); await profile.press('Enter');
  const edit = page.getByRole('button', { name: 'Chỉnh sửa', exact: true });
  await expect(edit).toBeEnabled();
  // The profile can be traversed using only Tab, without clicking the edit action.
  for (let i = 0; i < 12 && !(await edit.evaluate(element => element === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(edit).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Sửa nhà cung cấp' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Tên nhà cung cấp' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(edit).toBeFocused();
  expect(detailReads).toBeGreaterThanOrEqual(2);
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Thêm thông tin xuất hóa đơn' })).toBeFocused();
});

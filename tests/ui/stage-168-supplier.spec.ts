import { expect, test } from '@playwright/test';

for (const width of [390, 768, 1440]) test(`SUP-AC06/18: chọn địa giới tùy ý, đổi tỉnh xóa phường và sắp xếp cột tiền ở ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  const row = { id: '00000000-0000-4000-8000-000000000001', name: 'NCC thử', code: 'NCC000001', groupId: null,
    groupName: null, createdAt: null, version: 1, address: 'Địa chỉ cũ', provinceCode: null as string | null,
    wardCode: null as string | null, province: null as string | null, ward: null as string | null, createdByName: null };
  let columns = ['code', 'name', 'grossVnd', 'netVnd', 'debtVnd'];
  const writes: Record<string, unknown>[] = [];
  await page.route('**/api/v1/session', route => route.fulfill({ json: { id: 'supplier168', role: 'ADMIN', permissions: ['supplier.view'], enabledModules: ['goods','sales'], displayName: 'Thử' } }));
  await page.route('**/api/v1/supplier-groups', route => route.fulfill({ json: [] }));
  await page.route('**/api/v1/supplier-administrative-areas*', route => {
    const province = new URL(route.request().url()).searchParams.get('provinceCode');
    return route.fulfill({ json: { catalogVersion: 'test', items: province === '01' ? [{ code: '00004', name: 'Phường Ba Đình' }]
      : province === '79' ? [{ code: '26737', name: 'Phường Sài Gòn' }] : [{ code: '01', name: 'Thành phố Hà Nội' }, { code: '79', name: 'Thành phố Hồ Chí Minh' }] } });
  });
  await page.route('**/api/v1/supplier-list-columns', route => {
    if (route.request().method() === 'PUT') columns = route.request().postDataJSON().columns;
    return route.fulfill({ json: { columns } });
  });
  const money = { grossVnd: '123000', netVnd: '100000', debtVnd: '50000' };
  await page.route('**/api/v1/supplier-finance*', route => route.fulfill({ json: { items: [{ id: row.id, ...money }], totals: money, openingVerified: false } }));
  await page.route(/\/api\/v1\/suppliers(?:\/[^/?]+)?(?:\?.*)?$/u, route => {
    const request = route.request();
    if (request.method() === 'PATCH') {
      const body = request.postDataJSON();
      writes.push(body);
      Object.assign(row, body, { version: row.version + 1, province: body.provinceCode === '79' ? 'Thành phố Hồ Chí Minh' : null });
      return route.fulfill({ json: row });
    }
    if (new URL(request.url()).pathname.endsWith(row.id)) return route.fulfill({ json: row });
    return route.fulfill({ json: { items: [row], page: 1, pageSize: 20, total: 1 } });
  });
  await page.goto('/purchase/suppliers');
  await page.getByRole('button', { name: 'NCC thử', exact: true }).click();
  await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sửa nhà cung cấp' });
  const province = dialog.getByLabel('Khu vực');
  const ward = dialog.getByLabel('Phường/Xã');
  await expect(province).toHaveValue('');
  await expect(ward).toBeDisabled();
  await province.selectOption('01'); await ward.selectOption('00004');
  await province.selectOption('79');
  await expect(ward).toHaveValue('');
  await expect(dialog.getByRole('textbox', { name: 'Địa chỉ', exact: true })).toHaveValue('Địa chỉ cũ');
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(writes).toEqual([{ expectedVersion: 1, provinceCode: '79' }]);
  await page.getByRole('button', { name: 'Cấu hình cột' }).click();
  const config = page.getByRole('dialog', { name: 'Cấu hình cột nhà cung cấp' });
  await config.getByRole('checkbox', { name: 'Khu vực', exact: true }).check();
  await config.getByRole('checkbox', { name: 'Phường/Xã', exact: true }).check();
  await config.getByRole('checkbox', { name: 'Người tạo', exact: true }).check();
  await config.getByRole('checkbox', { name: 'Tổng mua trừ trả hàng', exact: true }).uncheck();
  await config.getByRole('button', { name: 'Đổi thứ tự cột' }).click();
  await config.getByRole('button', { name: 'Đưa lên: Nợ cần trả hiện tại' }).click();
  await config.getByRole('button', { name: 'Lưu cột' }).click();
  await expect(config).toHaveCount(0);
  expect(columns).toEqual(['code','name','debtVnd','grossVnd','province','ward','createdByName']);
  const table = page.getByRole('region', { name: 'Bảng nhà cung cấp' }).getByRole('table');
  await expect(table.locator('thead th').filter({ hasText: 'Tổng mua trừ trả hàng' })).toHaveCount(0);
  await expect(table.locator('thead th').filter({ hasText: 'Khu vực' })).toHaveCount(1);
  await expect(table.locator('tbody [data-label="Khu vực"]')).toHaveText('Thành phố Hồ Chí Minh');
  await expect(table.locator('tbody [data-label="Phường/Xã"]')).toHaveText('—');
  await expect(table.locator('tbody [data-label="Nợ cần trả hiện tại"]')).toContainText('50.000');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
});

import { expect, test, type Page } from '@playwright/test';
import { mockCatalogSettings } from './catalog-settings-fixture.js';
import { mockFlatProductCatalog } from './product-catalog-fixture.js';

async function session(page: Page, role = 'ADMIN') {
  await page.route('**/api/v1/session', route => route.fulfill({
    json: {enabledModules:['goods','stocktake'], id: 'settings-user', displayName: 'Mya', role, permissions: ['product.view', 'product.create'] },
  }));
  await mockCatalogSettings(page);
  await page.route('**/api/v1/product-attributes', route => route.fulfill({ json: [] }));
  await page.route('**/api/v1/units', route => route.fulfill({
    json: [{ id: 'unit-1', name: 'Thỏi', skuCount: 15 }, { id: 'unit-2', name: 'Hộp', skuCount: 0 }],
  }));
}

test('SGO001 Staff with product creation access cannot enter settings', async ({ page }) => {
  await session(page, 'STAFF');
  await mockFlatProductCatalog(page, () => []);
  const reads: string[] = [];
  page.on('request', r => { if (r.url().includes('/catalog-settings/')) reads.push(r.url()); });
  for (const path of ['/settings', '/settings/goods', '/settings/goods/units', '/settings/goods/attributes', '/settings/orders']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('banner').getByRole('button', { name: 'Thiết lập', exact: true })).toHaveCount(0);
  }
  expect(reads).toEqual([]);
  await page.goto('/products');
  await expect(page.getByRole('button', { name: 'Tạo mới', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Thiết lập hàng hóa' })).toHaveCount(0);
});

test('SGO002–007, 009–010 Admin opens settings, searches and returns from units', async ({ page }) => {
  await session(page);
  await mockFlatProductCatalog(page, () => []);
  await page.setViewportSize({ width: 1440, height: 720 });
  await page.goto('/products');
  await page.getByRole('link', { name: 'Thiết lập hàng hóa', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/goods$/);
  const heading = page.getByRole('heading', { name: 'Thiết lập hàng hóa', exact: true });
  await expect(heading).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Thiết lập', exact: true });
  const card = page.getByRole('region', { name: 'Thông tin hàng hóa' });
  const toc = page.getByRole('navigation', { name: 'Mục lục' });
  expect((await nav.boundingBox())!.x).toBeLessThan((await card.boundingBox())!.x);
  expect((await toc.boundingBox())!.x).toBeGreaterThan((await card.boundingBox())!.x);
  await expect(page.getByText(/KiotViet|hotline|dùng thử/i)).toHaveCount(0);
  const search = page.getByLabel('Tìm thiết lập');
  const results = page.getByRole('navigation', { name: 'Kết quả tìm kiếm' });
  for (const term of ['ĐƠN VỊ', 'don vi']) {
    await search.fill(term);
    await expect(results.getByRole('link', { name: 'Đơn vị tính' })).toBeVisible();
  }
  await search.press('Tab');
  await expect(results.getByRole('link', { name: 'Đơn vị tính' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/goods\/units$/);
  await page.getByRole('navigation', { name: 'Thiết lập', exact: true }).getByRole('link', { name: 'Hàng hóa' }).click();
  await expect(heading).toBeVisible();
});

test('SGO004–006 compact navigation and scroll tracking', async ({ page }) => {
  await session(page);
  await page.setViewportSize({ width: 390, height: 650 });
  await page.goto('/settings');
  await expect(page).toHaveURL(/\/settings\/goods$/);
  await page.getByLabel('Tìm thiết lập').fill('thuoc tinh');
  await page.getByRole('navigation', { name: 'Kết quả tìm kiếm' }).getByRole('link', { name: 'Thuộc tính' }).click();
  await expect(page).toHaveURL(/\/goods\/attributes$/);
  await page.getByRole('navigation', { name: 'Thiết lập', exact: true }).getByRole('link', { name: 'Hàng hóa' }).click();
  await expect(page.getByLabel('Tìm thiết lập')).toBeVisible();
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.setViewportSize({ width: 1200, height: 420 });
  const toc = page.getByRole('navigation', { name: 'Mục lục' });
  await toc.getByRole('link', { name: /Giá vốn/ }).click();
  await expect(toc.getByRole('link', { name: /Giá vốn/ })).toHaveAttribute('aria-current', 'location');
  await page.keyboard.press('Control+Home');
  await expect(toc.getByRole('link', { name: /Thông tin/ })).toHaveAttribute('aria-current', 'location');
});

test('SGO007–008 counts entries instead of SKUs and handles empty or unavailable catalogs', async ({ page }) => {
  await session(page);
  let online = false;
  await page.route('**/api/v1/catalog-settings/locations', route => online
    ? route.fulfill({ json: [{ id: 'one', name: 'Kệ 1', skuCount: 19 }] })
    : route.fulfill({ status: 500, json: { detail: 'Thử lại' } }));
  await page.goto('/settings/goods');
  const catalog = page.locator('#thong-tin');
  await expect(catalog).toContainText(/Đơn vị tính.*2 đơn vị tính/);
  await expect(catalog).toContainText(/1 nhóm hàng/);
  await expect(catalog).toContainText(/Chưa có thương hiệu/);
  await expect(catalog.getByRole('link', { name: 'Tạo thuộc tính' })).toBeVisible();
  const retry = catalog.getByRole('button', { name: 'Thử lại' });
  await expect(retry).toBeVisible({ timeout: 12000 });
  online = true;
  await retry.click();
  await expect(catalog).toContainText(/1 vị trí/);
  await catalog.getByRole('link', { name: 'Tạo thuộc tính' }).click();
  await expect(page.getByRole('button', { name: 'Tạo thuộc tính', exact: true })).toBeVisible();
});

test('SGO006, SGO008 keyboard search and first brand creation', async ({ page }) => {
  await session(page);
  await page.setViewportSize({ width: 390, height: 520 });
  const brands: { id: string; name: string }[] = [];
  await page.route('**/api/v1/catalog-settings/brands', route => {
    if (route.request().method() === 'POST') {
      brands.push({ id: 'brand-1', name: route.request().postDataJSON().name });
      return route.fulfill({ status: 201, json: brands[0] });
    }
    return route.fulfill({ json: brands });
  });
  await page.goto('/settings/goods');
  await page.getByLabel('Tìm thiết lập').fill('thuong hieu');
  await page.getByRole('navigation', { name: 'Kết quả tìm kiếm' }).getByRole('link', { name: 'Thương hiệu', exact: true }).press('Enter');
  await expect(page).toHaveURL(/\/goods\/brands$/);
  await expect(page.getByRole('heading', { name: 'Thương hiệu' })).toBeVisible();
  await page.goto('/settings/goods');
  await page.getByRole('button', { name: 'Tạo thương hiệu' }).click();
  await page.getByLabel('Tên thương hiệu').fill('Mya');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.locator('#thong-tin')).toContainText('1 thương hiệu');
  expect(brands).toEqual([{ id: 'brand-1', name: 'Mya' }]);
});

test('SGO011–015 barcode stays optional without a global switch or automatic suggestions', async ({ page }) => {
  await session(page);
  await mockFlatProductCatalog(page, () => []);
  await page.goto('/settings/goods');
  await page.getByLabel('Tìm thiết lập').fill('ma vach');
  await page.getByRole('link', { name: 'Mã vạch', exact: true }).click();
  const info = page.locator('#thong-tin');
  await expect(info).toContainText('Quản lý hàng hóa bằng mã vạch. Không bắt buộc nhập.Luôn bật');
  await expect(info.locator('input, [role="switch"]')).toHaveCount(0);
  await page.goto('/products');
  await page.getByRole('button', { name: 'Tạo mới', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  const barcode = form.getByLabel('Mã vạch', { exact: true });
  await expect(barcode).toBeEditable();
  await expect(barcode).toHaveJSProperty('required', false);
  await barcode.fill('8930123456789');
  await barcode.blur();
  await expect(form.getByLabel('Tên hàng', { exact: true })).toHaveValue('');
  await expect(form.getByText(/KiotViet|gợi ý bằng AI/i)).toHaveCount(0);
});

test('SGO002 Admin can reach goods settings from prices and stocktakes', async ({ page }) => {
  await session(page);
  await page.route('**/api/v1/stocktakes?*', route => route.fulfill({ json: {
    items: [], page: 1, pageSize: 20, total: 0, hasMore: false, people: { creators: [] }, categories: [],
  } }));
  await page.route('**/api/v1/price-lists?*', route => route.fulfill({ json: [] }));
  for (const path of ['/settings/goods/price-lists', '/inventory/stocktakes']) {
    await page.goto(path);
    await page.getByRole('link', { name: 'Thiết lập hàng hóa', exact: true }).click();
    await expect(page).toHaveURL(/\/settings\/goods$/);
  }
});


test('SGO067–087 shows read-only inventory policies and links to one transaction policy', async ({ page }) => {
  await session(page);
  await page.setViewportSize({ width: 390, height: 640 });
  const writes: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) writes.push(request.url());
  });
  await page.goto('/settings/goods');
  const stock = page.getByRole('region', { name: 'Giá vốn, tồn kho' });
  await expect(stock.getByText('Bình quân gia quyền di động · Chỉ đọc')).toBeVisible();
  await expect(stock.getByText(/Không cho bán hoặc xuất vượt tồn khả dụng/)).toBeVisible();
  await expect(stock.getByText('Không giữ hàng và không làm thay đổi tồn kho.')).toBeVisible();
  await expect(stock.locator('button, input, select, [role="switch"]')).toHaveCount(0);
  await expect(page.locator('[role="switch"], input[type="checkbox"]')).toHaveCount(0);
  await expect(page.getByText(/Giá vốn cố định|Bảo hành hàng hóa|Bảo trì hàng hóa|Yêu cầu sửa chữa|Sản xuất hàng hóa|Định mức sản xuất|Đa chi nhánh|Đa kho/)).toHaveCount(0);
  const search = page.getByLabel('Tìm thiết lập');
  await search.fill('thoi gian giao dich');
  const searchLink = page.getByRole('navigation', { name: 'Kết quả tìm kiếm' }).getByRole('link', { name: 'Cho phép thay đổi thời gian giao dịch' });
  const policyLink = page.getByRole('region', { name: 'Khác', exact: true }).getByRole('link', { name: 'Cho phép thay đổi thời gian giao dịch' });
  await expect(searchLink).toHaveAttribute('href', '/settings/orders#thoi-gian-giao-dich');
  await expect(policyLink).toHaveAttribute('href', '/settings/orders#thoi-gian-giao-dich');
  await expect(page.getByText(/Không cho lùi ngày chứng từ/)).toHaveCount(0);
  await policyLink.click();
  await expect(page).toHaveURL(/\/settings\/orders#thoi-gian-giao-dich$/);
  const policy = page.getByRole('region', { name: 'Thời gian giao dịch' });
  await expect(policy.getByText(/Không cho lùi ngày chứng từ kho hoặc tiền/)).toBeVisible();
  await expect(policy.getByText(/Chỉ dùng để tham chiếu/)).toBeVisible();
  await expect(policy.locator('button, input, select, [role="switch"]')).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Thiết lập', exact: true }).getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/goods$/);
  expect(writes).toEqual([]);
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});


test('SGO090–091 quick creation refreshes another product dropdown in the same session', async ({ page }) => {
  await session(page);
  const brands: { id: string; name: string; kind: string; skuCount: number }[] = [];
  await page.route('**/api/v1/catalog-settings/brands', route => {
    if (route.request().method() === 'POST') {
      const brand = { id: 'cn-brand', kind: 'brands', name: route.request().postDataJSON().name, skuCount: 0 };
      brands.push(brand);
      return route.fulfill({ status: 201, json: brand });
    }
    return route.fulfill({ json: brands });
  });
  await mockFlatProductCatalog(page, () => []);
  await page.goto('/settings/goods');
  await page.getByRole('button', { name: 'Tạo thương hiệu', exact: true }).click();
  const quick = page.getByRole('dialog', { name: 'Tạo thương hiệu' });
  await quick.getByLabel('Tên thương hiệu').fill('  Mya   Thử  ');
  await quick.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(quick).toHaveCount(0);
  await page.getByRole('button', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('link', { name: 'Danh sách hàng hóa', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo mới', exact: true }).click();
  const create = page.getByRole('dialog', { name: 'Tạo hàng hóa' });
  await expect(create.getByRole('combobox', { name: 'Thương hiệu', exact: true }).locator('option').filter({ hasText: 'Mya Thử' })).toHaveCount(1);
  expect(brands).toHaveLength(1);
});

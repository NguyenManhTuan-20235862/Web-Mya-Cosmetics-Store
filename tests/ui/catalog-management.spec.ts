import { expect, test, type Page } from '@playwright/test';
import { catalogSession } from './staff.js';

type Kind = 'categories' | 'brands' | 'locations';
type Row = { id: string; kind: Kind; name: string; skuCount: number; parentId?: string | null; sortOrder?: number };

async function fixture(page: Page, role: 'ADMIN' | 'EDITOR' = 'ADMIN') {
  const rows: Row[] = [
    { id: 'A', kind: 'categories', name: 'Chăm sóc', skuCount: 0, parentId: null, sortOrder: 0 },
    { id: 'B', kind: 'categories', name: 'Trang điểm', skuCount: 0, parentId: null, sortOrder: 1 },
    { id: 'A1', kind: 'categories', name: 'Da', skuCount: 3, parentId: 'A', sortOrder: 0 },
    { id: 'A2', kind: 'categories', name: 'Tóc', skuCount: 0, parentId: 'A', sortOrder: 1 },
    { id: 'brand', kind: 'brands', name: 'Mỹ phẩm Mya', skuCount: 2 },
    { id: 'location', kind: 'locations', name: 'Kệ trước', skuCount: 2 },
  ];
  const changes: { method: string; path: string; body?: unknown }[] = [];
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id: 'stage37-user', ...catalogSession(role), displayName: 'Dữ liệu kiểm thử' },
  }));
  await page.route('**/api/v1/units', route => route.fulfill({ json: [] }));
  await page.route('**/api/v1/product-attributes', route => route.fulfill({ json: [] }));
  await page.route('**/api/v1/catalog-settings/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.split('/catalog-settings/')[1]!;
    const [kind, id] = path.split('/') as [Kind, string?];
    const method = request.method();
    if (method === 'GET') return route.fulfill({ json: rows.filter(row => row.kind === kind)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)) });
    const body = request.postDataJSON();
    changes.push({ method, path, body });
    if (id === 'order') {
      body.ids.forEach((rowId: string, index: number) => { rows.find(row => row.id === rowId)!.sortOrder = index; });
      return route.fulfill({ status: 204 });
    }
    if (method === 'DELETE') {
      const index = rows.findIndex(row => row.id === id);
      rows.splice(index, 1);
      return route.fulfill({ status: 204 });
    }
    if (body.name === 'Trùng') return route.fulfill({ status: 409, json: { code: 'CATALOG_DUPLICATE', detail: 'Tên đã tồn tại' } });
    const row = method === 'PATCH' ? rows.find(item => item.id === id)! : { id: 'new-' + changes.length, kind, name: '', skuCount: 0 };
    Object.assign(row, body);
    if (method === 'POST') rows.push(row);
    return route.fulfill({ status: method === 'POST' ? 201 : 200, json: row });
  });
  return { changes, rows };
}

test('SGO036–050 manages a category tree, direct counts, and same-parent order', async ({ page }) => {
  const { changes, rows } = await fixture(page);
  await page.goto('/settings/goods');
  await page.getByRole('link', { name: 'Nhóm hàng', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nhóm hàng' })).toBeVisible();
  const parent = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /Chăm sóc/ }) });
  await expect(parent.getByRole('cell', { name: '0', exact: true })).toBeVisible();
  await expect(parent.getByRole('button', { name: 'Xóa Chăm sóc' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Xóa Da' })).toBeDisabled();
  await page.getByRole('button', { name: 'Thu gọn Chăm sóc' }).click();
  await expect(page.getByRole('rowheader', { name: 'Da', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Mở rộng Chăm sóc' }).click();
  await expect(page.getByRole('rowheader', { name: 'Da', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Sửa Chăm sóc', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Sửa nhóm hàng' });
  await expect(edit.getByLabel('Nhóm cha').locator('option')).toHaveText(['Nhóm gốc', 'Trang điểm']);
  await edit.getByRole('button', { name: 'Bỏ qua' }).click();

  await page.getByRole('button', { name: 'Đổi thứ tự hiển thị' }).click();
  const order = page.getByRole('dialog', { name: 'Đổi thứ tự hiển thị nhóm hàng' });
  await order.getByLabel('Nhóm cha').selectOption('A');
  await expect(order.getByRole('listitem')).toHaveCount(2);
  await order.getByRole('listitem').filter({ hasText: 'Tóc' }).dragTo(order.getByRole('listitem').filter({ hasText: 'Da' }));
  await expect(order.getByRole('listitem').first()).toContainText('Tóc');
  await order.getByRole('button', { name: 'Đưa Tóc xuống' }).click();
  await expect(order.getByRole('listitem').first()).toContainText('Da');
  await order.getByRole('button', { name: 'Đưa Tóc lên' }).click();
  await order.getByRole('button', { name: 'Lưu thứ tự' }).click();
  await expect(order).toHaveCount(0);
  expect(changes[0]).toMatchObject({ method: 'PUT', path: 'categories/order', body: { parentId: 'A', ids: ['A2', 'A1'] } });
  expect(rows.find(row => row.id === 'A2')?.parentId).toBe('A');
  expect(await page.getByRole('rowheader').allTextContents()).toEqual(['−Chăm sóc', 'Tóc', 'Da', 'Trang điểm']);

  await page.getByRole('button', { name: 'Tạo nhóm hàng', exact: true }).click();
  const create = page.getByRole('dialog', { name: 'Tạo nhóm hàng' });
  await create.getByLabel('Tên nhóm hàng').fill('Dưỡng da');
  await create.getByLabel('Nhóm cha').selectOption('B');
  await create.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByRole('rowheader', { name: 'Dưỡng da', exact: true })).toBeVisible();
  expect(changes.at(-1)).toMatchObject({ method: 'POST', body: { parentId: 'B', name: 'Dưỡng da' } });
  await page.getByRole('button', { name: 'Sửa Dưỡng da' }).click();
  await edit.getByLabel('Nhóm cha').selectOption('');
  await edit.getByLabel('Tên nhóm hàng').fill('Dưỡng thể');
  await edit.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByRole('rowheader', { name: 'Dưỡng thể', exact: true })).toBeVisible();
  expect(changes.at(-1)).toMatchObject({ method: 'PATCH', body: { parentId: null, name: 'Dưỡng thể' } });
  await page.getByRole('button', { name: 'Xóa Dưỡng thể' }).click();
  await page.getByRole('dialog', { name: 'Xóa nhóm hàng' }).getByRole('button', { name: 'Xóa nhóm hàng' }).click();
  await expect(page.getByRole('rowheader', { name: 'Dưỡng thể', exact: true })).toHaveCount(0);
});

for (const kind of [
  { path: 'brands', label: 'thương hiệu', linked: 'Mỹ phẩm Mya', search: 'my pham', draft: 'Hương Sen' },
  { path: 'locations', label: 'vị trí', linked: 'Kệ trước', search: 'ke truoc', draft: 'Kệ sau' },
]) {
  test('SGO051–066 searches and manages ' + kind.label, async ({ page }) => {
    const { changes } = await fixture(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/settings/goods/' + kind.path);
    await expect(page.getByRole('button', { name: 'Xóa ' + kind.linked })).toBeDisabled();
    const search = page.getByRole('searchbox', { name: /^Tìm (thương hiệu|vị trí|nhóm hàng)$/ });
    await search.fill('không tồn tại');
    await expect(page.getByText('Không tìm thấy ' + kind.label + ' phù hợp.')).toBeVisible();
    await search.fill(kind.search);
    await expect(page.getByRole('rowheader', { name: kind.linked })).toBeVisible();
    await search.fill('');

    const create = page.getByRole('button', { name: 'Tạo ' + kind.label, exact: true });
    await create.click();
    const dialog = page.getByRole('dialog', { name: 'Tạo ' + kind.label });
    const input = dialog.getByLabel('Tên ' + kind.label);
    const save = dialog.getByRole('button', { name: 'Lưu', exact: true });
    await expect(save).toBeDisabled();
    await input.fill('Trùng');
    await save.click();
    await expect(dialog.getByRole('alert')).toHaveText('Tên đã tồn tại');
    await expect(input).toHaveValue('Trùng');
    await input.fill('  ' + kind.draft + '  ');
    await save.click();
    await expect(page.getByRole('rowheader', { name: kind.draft })).toBeVisible();
    expect(changes.at(-1)).toMatchObject({ method: 'POST', path: kind.path, body: { name: kind.draft } });
    await page.getByRole('button', { name: 'Sửa ' + kind.draft }).click();
    const edit = page.getByRole('dialog', { name: 'Sửa ' + kind.label });
    await edit.getByLabel('Tên ' + kind.label).fill(kind.draft + ' mới');
    await edit.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page.getByRole('rowheader', { name: kind.draft + ' mới', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Xóa ' + kind.draft + ' mới' }).click();
    const remove = page.getByRole('dialog', { name: 'Xóa ' + kind.label });
    await expect(remove.getByRole('button', { name: 'Bỏ qua' })).toBeFocused();
    await remove.getByRole('button', { name: 'Xóa ' + kind.label }).click();
    await expect(page.getByRole('rowheader', { name: kind.draft + ' mới', exact: true })).toHaveCount(0);
    expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBe(390);
  });
}

test('staff cannot open any catalog management page by URL', async ({ page }) => {
  await fixture(page, 'EDITOR');
  for (const kind of ['categories', 'brands', 'locations']) {
    await page.goto('/settings/goods/' + kind);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('button', { name: /Tạo nhóm hàng|Tạo thương hiệu|Tạo vị trí/ })).toHaveCount(0);
  }
});


test('SGO093–099 warns on draft dismissal, rejects normalized duplicates, and accepts one rapid submit', async ({ page }) => {
  const { changes } = await fixture(page);
  await page.goto('/settings/goods/brands');
  const create = page.getByRole('button', { name: 'Tạo thương hiệu' });
  const dialog = page.getByRole('dialog', { name: 'Tạo thương hiệu' });
  const input = dialog.getByLabel('Tên thương hiệu');
  const save = dialog.getByRole('button', { name: 'Lưu', exact: true });
  await create.click();
  await input.fill('  MỸ   PHẨM   MYA ');
  await expect(dialog.getByRole('alert')).toHaveText('Tên đã tồn tại');
  await expect(save).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('alert').filter({ hasText: 'chưa lưu' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Tiếp tục chỉnh' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Tiếp tục chỉnh' }).click();
  await expect(input).toHaveValue('  MỸ   PHẨM   MYA ');
  await dialog.getByRole('button', { name: 'Bỏ qua' }).click();
  await dialog.getByRole('button', { name: 'Bỏ thay đổi' }).click();
  await expect(dialog).toHaveCount(0);
  expect(changes).toEqual([]);
  await create.click();
  await input.fill('  Hương   Hoa  ');
  await dialog.locator('form').evaluate(form => {
    for (let index = 0; index < 2; index++) form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
  });
  await expect(page.getByRole('rowheader', { name: 'Hương Hoa' })).toBeVisible();
  expect(changes).toEqual([{ method: 'POST', path: 'brands', body: { name: 'Hương Hoa' } }]);
});

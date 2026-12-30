import { catalogSession } from './staff.js';
import { expect, test } from '@playwright/test';

const id = 'c6f94fa3-a600-477f-853e-baf1f9f286ab';
const apiPath = '**/api/v1/product-attributes';

test('an admin navigates to attributes, searches, renames, and handles a referenced attribute', async ({ page }) => {
  let attribute: { id: string; name: string } | undefined;
  let referenced = true;
  await page.route('**/api/v1/session', route => route.fulfill({
    json: {enabledModules:['goods','stocktake'], id, role: 'ADMIN', displayName: 'Quản trị thử' },
  }));
  await page.route('**/api/v1/units', route => route.fulfill({ json: [] }));
  await page.route(apiPath, async route => {
    if (route.request().method() === 'POST') {
      attribute = { id, name: route.request().postDataJSON().name };
      await route.fulfill({ status: 201, json: attribute });
    } else {
      await route.fulfill({ json: attribute ? [attribute] : [] });
    }
  });
  await page.route(apiPath + '/' + id, async route => {
    if (route.request().method() === 'PATCH') {
      attribute = { id, name: route.request().postDataJSON().name };
      await route.fulfill({ json: attribute });
    } else if (referenced) {
      await route.fulfill({ status: 409, json: { code: 'ATTRIBUTE_IN_USE', detail: 'Thuộc tính đang được sử dụng' } });
    } else {
      attribute = undefined;
      await route.fulfill({ status: 204 });
    }
  });

  await page.goto('/settings/goods');
  await page.getByRole('link', { name: 'Thuộc tính', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/goods\/attributes$/);
  await expect(page.getByText('Chưa có thuộc tính.')).toBeVisible();
  const create = page.getByRole('button', { name: 'Tạo thuộc tính' });
  await create.focus();
  await page.keyboard.press('Enter');
  const form = page.getByRole('dialog', { name: 'Tạo thuộc tính' });
  await expect(form.getByLabel('Tên thuộc tính')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(create).toBeFocused();
  await create.click();
  await form.getByLabel('Tên thuộc tính').fill('Màu sắc');
  await form.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByRole('row', { name: /Màu sắc/ })).toBeVisible();
  await create.click();
  await form.getByLabel('Tên thuộc tính').fill('  MÀU   SẮC  ');
  await expect(form.getByRole('alert')).toHaveText('Tên thuộc tính đã tồn tại');
  await expect(form.getByRole('button', { name: 'Lưu' })).toBeDisabled();
  await form.getByRole('button', { name: 'Bỏ qua' }).click();
  await form.getByRole('button', { name: 'Bỏ thay đổi' }).click();

  const search = page.getByRole('searchbox', { name: 'Tìm thuộc tính' });
  await search.fill('mau');
  await expect(page.getByRole('row', { name: /Màu sắc/ })).toBeVisible();
  await search.fill('dung tích');
  await expect(page.getByText('Không tìm thấy thuộc tính phù hợp.')).toBeVisible();
  await search.fill('');

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBe(width);
  }
  await page.getByRole('button', { name: 'Đổi tên Màu sắc' }).click();
  const rename = page.getByRole('dialog', { name: 'Đổi tên thuộc tính' });
  await rename.getByLabel('Tên thuộc tính').fill('Tông màu');
  await rename.getByRole('button', { name: 'Lưu' }).click();
  const remove = page.getByRole('button', { name: 'Xóa Tông màu' });
  await remove.click();
  const confirm = page.getByRole('dialog', { name: 'Xóa thuộc tính' });
  await expect(confirm.getByRole('button', { name: 'Bỏ qua' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Xóa thuộc tính' }).click();
  await expect(confirm.getByRole('alert')).toHaveText('Thuộc tính đang được sử dụng');
  await page.keyboard.press('Escape');
  await expect(remove).toBeFocused();

  referenced = false;
  await remove.click();
  await confirm.getByRole('button', { name: 'Xóa thuộc tính' }).click();
  await expect(page.getByText('Chưa có thuộc tính.')).toBeVisible();
  await expect(create).toBeFocused();
  await page.getByRole('article').getByRole('link', { name: 'Hàng hóa', exact: true }).click();
  await page.getByRole('link', { name: 'Đơn vị tính', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Đơn vị tính' })).toBeVisible();
});

test('staff cannot enter the attribute settings page by URL', async ({ page }) => {
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id, ...catalogSession('EDITOR'), displayName: 'Nhân viên kho thử' },
  }));
  await page.route(apiPath, route => route.fulfill({ json: [{ id, name: 'Màu sắc' }] }));

  await page.goto('/settings/goods/attributes');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('searchbox', { name: 'Tìm thuộc tính' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Tạo thuộc tính|Đổi tên|Xóa/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Đơn vị tính', exact: true })).toHaveCount(0);
});

import { catalogSession } from './staff.js';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '@mya/api-client';
import { testPng } from '../product-image-fixture.js';

type Columns = components['schemas']['ProductListColumns']['columns'];

const group = {
  id: 'd87836a9-c2bd-4b6d-9588-b18b5ae10f8e', name: 'Son màu', isGroup: true,
  skus: [{
    id: 'a4137a53-c4e5-4e6b-b687-dad508c76b9c', sku: 'SON-01', name: 'Son đỏ', onHand: 3, baseUnit: null,
    barcode: '001230', salePrice: 0, minStock: 0, maxStock: 25,
  }],
};

/** Trên điện thoại hàng tiêu đề được ẩn và nhãn cột nằm trong từng thẻ, nên đọc cả tiêu đề đang ẩn. */
function configurableHeaders(page: Page) {
  return page.locator('.product-table > thead').getByRole('columnheader', { includeHidden: true })
    .filter({ hasNot: page.getByRole('checkbox') })
    .filter({ hasNot: page.getByRole('button', { name: 'Lọc theo dấu sao', exact: true, includeHidden: true }) });
}

test('saves supported product columns by account and keeps SKU details accessible on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let account: 'A' | 'B' | null = 'A';
  const saved: Record<'A' | 'B', Columns> = { A: ['stock', 'createdAt', 'sku'], B: ['status', 'name'] };
  const writes: Columns[] = [];
  await page.route('**/api/v1/session', route => account
    ? route.fulfill({ json: { id: account, ...catalogSession('READER'), displayName: 'Tài khoản ' + account } })
    : route.fulfill({ status: 401, json: {} }));
  await page.route('**/auth/logout', route => {
    account = null;
    return route.fulfill({ status: 204 });
  });
  await page.route('**/api/v1/product-list-columns', route => {
    if (!account) return route.fulfill({ status: 401, json: {} });
    if (route.request().method() === 'GET') return route.fulfill({ json: { columns: saved[account] } });
    const { columns } = route.request().postDataJSON() as { columns: Columns };
    writes.push(columns);
    if (writes.length === 1) return route.fulfill({ status: 500, json: {} });
    saved[account] = columns;
    return route.fulfill({ json: { columns } });
  });
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: {
    items: [group], page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1,
  } }));

  await page.goto('/products');
  const headers = configurableHeaders(page);
  await expect(headers).toHaveText(['Tồn thực tế', 'Thời gian tạo', 'Mã hàng']);
  const parent = page.getByRole('button', { name: 'Mở nhóm Son màu', exact: true });
  await parent.press('Enter');
  const detail = page.getByRole('button', { name: 'Xem chi tiết SON-01' });
  await detail.press('Enter');
  await expect(page.getByRole('region', { name: 'Chi tiết SON-01' })).toBeVisible();

  const opener = page.getByRole('button', { name: 'Hiển thị cột' });
  await opener.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Hiển thị cột' });
  await expect(dialog.getByRole('checkbox')).toHaveCount(15);
  await expect(dialog.getByRole('checkbox', { name: 'Loại hàng' })).toHaveCount(0);
  const date = dialog.getByRole('checkbox', { name: 'Thời gian tạo' });
  await expect(date).toBeEnabled();
  await dialog.getByRole('checkbox', { name: 'Mã hàng' }).press('Space');
  await date.press('Space');
  await expect(dialog.getByRole('checkbox', { name: 'Tồn thực tế' })).toBeDisabled();
  await date.press('Space');
  const save = dialog.getByRole('button', { name: 'Lưu cấu hình' });
  await save.press('Enter');
  await expect(dialog.getByRole('alert')).toHaveText('Không lưu được cấu hình cột.');
  await expect(dialog.getByRole('checkbox', { name: 'Mã hàng' })).not.toBeChecked();
  await save.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(headers).toHaveText(['Tồn thực tế', 'Thời gian tạo']);
  expect(writes).toEqual([['stock', 'createdAt'], ['stock', 'createdAt']]);
  await expect(page.getByRole('region', { name: 'Chi tiết SON-01' })).toBeVisible();

  const newColumns = ['Mã vạch', 'Giá bán', 'Định mức tồn ít nhất', 'Định mức tồn nhiều nhất'];
  await opener.press('Enter');
  for (const name of newColumns) await dialog.getByRole('checkbox', { name, exact: true }).check();
  await save.press('Enter');
  await expect(dialog).toHaveCount(0);
  const accountAHeaders = ['Tồn thực tế', 'Thời gian tạo', ...newColumns];
  await expect(headers).toHaveText(accountAHeaders);
  const sku = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Mã vạch 001230', exact: true }) });
  await expect(sku.getByRole('cell', { name: 'Giá bán 0 ₫', exact: true })).toBeVisible();
  await expect(sku.getByRole('cell', { name: 'Định mức tồn ít nhất 0', exact: true })).toBeVisible();
  await expect(sku.getByRole('cell', { name: 'Định mức tồn nhiều nhất 25', exact: true })).toBeVisible();
  expect(writes.at(-1)).toEqual(['stock', 'createdAt', 'barcode', 'salePrice', 'minStock', 'maxStock']);
  expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBe(390);

  await page.reload();
  await expect(headers).toHaveText(accountAHeaders);
  account = 'B';
  await page.evaluate(() => {
    for (const state of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
      window.dispatchEvent(new Event('visibilitychange'));
    }
    Reflect.deleteProperty(document, 'visibilityState');
  });
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByText('Tài khoản B')).toBeVisible();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(headers).toHaveText(['Trạng thái tồn', 'Tên hàng']);
  await opener.press('Enter');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();

  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Tài khoản: Tài khoản B' }).click();
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page.getByRole('link', { name: 'Đăng nhập' })).toBeVisible();
  await expect(opener).toHaveCount(0);
});

test('uses default columns for an unavailable configuration and retries loading', async ({ page }) => {
  let rejectRead = true;
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id: 'read-retry', ...catalogSession('READER'), displayName: 'Tài khoản thử' },
  }));
  await page.route('**/api/v1/product-list-columns', route => {
    return rejectRead ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: { columns: ['createdAt'] } });
  });
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: {
    items: [group], page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1,
  } }));

  await page.goto('/products');
  await page.getByRole('button', { name: 'Hiển thị cột' }).click();
  const dialog = page.getByRole('dialog', { name: 'Hiển thị cột' });
  await expect(dialog.getByRole('alert')).toHaveText('Không tải được cấu hình cột.');
  rejectRead = false;
  await dialog.getByRole('button', { name: 'Thử lại' }).click();
  await expect(dialog.getByRole('checkbox', { name: 'Mã hàng' })).not.toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: 'Thời gian tạo' })).toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: 'Thời gian tạo' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Bỏ qua' }).click();
  await expect(configurableHeaders(page)).toHaveText(['Thời gian tạo']);
});

test('reorders columns by keyboard or drag and persists the table order', async ({ page }) => {
  let saved: Columns = ['category', 'brand', 'location'];
  await page.route('**/api/v1/session', route => route.fulfill({
    json: { id: 'reorder-account', ...catalogSession('READER'), displayName: 'Tài khoản thử' },
  }));
  await page.route('**/api/v1/product-list-columns', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { columns: saved } });
    saved = (route.request().postDataJSON() as { columns: Columns }).columns;
    return route.fulfill({ json: { columns: saved } });
  });
  await page.route('**/api/v1/product-catalog?*', route => route.fulfill({ json: {
    items: [{ ...group, isGroup: false, skus: [{ ...group.skus[0], id: 'one', sku: 'SKU-1', name: 'Hàng thử',
      category: 'Chăm sóc da', brand: 'Mya', locations: ['Kệ A1', 'Kệ B2'] }] }],
    page: 1, pageSize: 20, totalGroups: 1, totalSkus: 1,
  } }));

  await page.goto('/products');
  const headers = configurableHeaders(page);
  await expect(headers).toHaveText(['Nhóm hàng', 'Thương hiệu', 'Vị trí']);
  const opener = page.getByRole('button', { name: 'Hiển thị cột' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Hiển thị cột' });
  const order = dialog.getByRole('list', { name: 'Thứ tự cột đang hiển thị' });
  await dialog.getByRole('button', { name: 'Đổi thứ tự' }).click();
  await order.getByRole('button', { name: 'Đưa Thương hiệu lên' }).click();
  await expect(order.locator('li')).toHaveText(['Thương hiệu', 'Nhóm hàng', 'Vị trí']);
  await dialog.getByRole('button', { name: 'Lưu cấu hình' }).click();
  await expect(headers).toHaveText(['Thương hiệu', 'Nhóm hàng', 'Vị trí']);
  expect(saved).toEqual(['brand', 'category', 'location']);
  const table = page.locator('.product-table');
  await expect(table).toContainText('Mya');
  await expect(table).toContainText('Chăm sóc da');
  await expect(table).toContainText('Kệ A1, Kệ B2');

  await opener.click();
  const reordered = page.getByRole('dialog', { name: 'Hiển thị cột' })
    .getByRole('list', { name: 'Thứ tự cột đang hiển thị' });
  await dialog.getByRole('button', { name: 'Đổi thứ tự' }).click();
  await reordered.locator('li').nth(2).dragTo(reordered.locator('li').nth(0));
  await expect(reordered.locator('li')).toHaveText(['Vị trí', 'Thương hiệu', 'Nhóm hàng']);
  await page.getByRole('dialog', { name: 'Hiển thị cột' }).getByRole('button', { name: 'Lưu cấu hình' }).click();
  await expect(headers).toHaveText(['Vị trí', 'Thương hiệu', 'Nhóm hàng']);
  expect(saved).toEqual(['location', 'brand', 'category']);
  await page.reload();
  await expect(configurableHeaders(page)).toHaveText(['Vị trí', 'Thương hiệu', 'Nhóm hàng']);
});

test('enables the image column per account and requests only visible SKU photos',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const first='a8149946-bf7d-4c84-bf4b-453be54fc030';
  const broken='00618938-e997-4f68-80fa-d7a7eeba07c6';
  const fetches:string[]=[];
  let columns:Columns=['sku','name'];
  await page.route('**/api/v1/session',route=>route.fulfill({json:{id:'photos-hh12',...catalogSession('READER')}}));
  await page.route('**/api/v1/product-list-columns',route=>{
    if(route.request().method()==='PUT')columns=(route.request().postDataJSON() as {columns:Columns}).columns;
    return route.fulfill({json:{columns}});
  });
  await page.route('**/api/v1/product-catalog?*',route=>{
    const include=new URL(route.request().url()).searchParams.get('includePrimaryImage')==='true';
    const skus=[
      { ...group.skus[0]!, sku:'HH12-A', name:'Son có ảnh', ...(include ? {primaryImageId:first} : {}) },
      { ...group.skus[0]!, id:'b4137a53-c4e5-4e6b-b687-dad508c76b9c',sku:'HH12-B',name:'Son chưa có ảnh' },
      { ...group.skus[0]!, id:'c4137a53-c4e5-4e6b-b687-dad508c76b9c',sku:'HH12-C',name:'Son lỗi ảnh',
        ...(include ? {primaryImageId:broken} : {}) },
    ];
    return route.fulfill({json:{items:skus.map(sku=>({id:sku.id,name:sku.name,isGroup:false,skus:[sku]})),
      page:1,pageSize:20,totalGroups:3,totalSkus:3}});
  });
  await page.route('**/api/v1/product-images/*',route=>{
    const id=route.request().url().split('/').at(-1)!;
    fetches.push(id);
    return id===first ? route.fulfill({contentType:'image/png',body:testPng()}) : route.fulfill({status:404});
  });
  await page.goto('/products');
  await expect(page.getByText('HH12-A',{exact:true})).toBeVisible();
  expect(fetches).toEqual([]);
  const open=page.getByRole('button',{name:'Hiển thị cột'});
  await open.click();
  const dialog=page.getByRole('dialog',{name:'Hiển thị cột'});
  await dialog.getByRole('checkbox',{name:'Hình ảnh',exact:true}).check();
  await dialog.getByRole('button',{name:'Lưu cấu hình'}).click();
  await expect(page.getByRole('columnheader',{name:'Hình ảnh',exact:true,includeHidden:true})).toBeAttached();
  const actual=page.getByRole('img',{name:'Ảnh Son có ảnh',exact:true});
  await expect(actual).toHaveAttribute('src','/api/v1/product-images/'+first);
  await actual.scrollIntoViewIfNeeded();
  await expect.poll(()=>actual.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(1);
  await expect(page.getByText('Chưa có ảnh',{exact:true})).toHaveCount(1);
  await expect(page.getByText('Không tải được ảnh',{exact:true})).toHaveCount(1);
  expect(fetches.sort()).toEqual([first,broken].sort());
  expect(await page.locator('html').evaluate(element=>element.scrollWidth)).toBe(390);
  await page.reload();
  await expect(page.getByRole('img',{name:'Ảnh Son có ảnh',exact:true})).toBeVisible();
  await open.click();
  await dialog.getByRole('checkbox',{name:'Hình ảnh',exact:true}).uncheck();
  await dialog.getByRole('button',{name:'Lưu cấu hình'}).click();
  await expect(page.getByRole('columnheader',{name:'Hình ảnh',exact:true,includeHidden:true})).toHaveCount(0);
  expect(columns).toEqual(['sku','name']);
});


test('PRD-AC-14 live catalog never offers loyalty labels on a loaded SKU',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.route('**/api/v1/session',route=>route.fulfill({json:{id:'reader-fixture',...catalogSession('READER'),displayName:'Fixture'}}));
  await page.route('**/api/v1/product-list-columns',route=>route.fulfill({json:{columns:['stock','createdAt','sku']}}));
  await page.route('**/api/v1/product-catalog?*',route=>route.fulfill({json:{items:[group],page:1,pageSize:20,totalGroups:1,totalSkus:1}}));
  await page.goto('/products');
  await expect(configurableHeaders(page)).toHaveCount(3);
  await page.getByRole('button',{name:'Mở nhóm '+group.name,exact:true}).press('Enter');
  await page.getByRole('button',{name:'Xem chi tiết SON-01'}).press('Enter');
  await expect(page.getByRole('region',{name:'Chi tiết SON-01'})).toBeVisible();
  await expect(page.getByText(/Không tích điểm|Tích điểm khách hàng/iu)).toHaveCount(0);
  await expect(page.getByRole('button',{name:/Tích điểm/iu})).toHaveCount(0);
});

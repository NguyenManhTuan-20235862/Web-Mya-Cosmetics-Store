import { createHash, randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { makeDb } from '../../apps/server/src/platform/db.js';

test('saves a real price-list member and zero price without changing common price', async ({ page, baseURL }) => {
  const database = process.env.MYA_PRICING_E2E_DB;
  test.skip(!process.env.CI && !database, 'Requires an explicit disposable pricing database');
  if (!database || database !== process.env.DATABASE_URL || baseURL !== 'http://localhost:5173') {
    throw Error('Point the API and pricing test at the same disposable local database');
  }
  const url = new URL(database);
  if (url.hostname !== '127.0.0.1' || url.pathname !== '/mya_pricing_test') throw Error('Only isolated pricing E2E DB');
  const db = makeDb(url.href);
  try {
    if (await db.selectFrom('users').select('id').limit(1).executeTakeFirst()) throw Error('Use a fresh migrated DB');
    const owner = await db.insertInto('users').values({
      role: 'ADMIN', issuer: 'pricing-local-test', subject: randomUUID(), display_name: 'Chủ shop thử',
    }).returning('id').executeTakeFirstOrThrow();
    const token = randomUUID();
    await db.insertInto('sessions').values({
      user_id: owner.id, token_hash: createHash('sha256').update(token).digest('hex'), expires_at: new Date(Date.now() + 120_000),
    }).execute();
    await page.context().addCookies([{ name: 'mya_session', value: token, url: baseURL! }]);
    const { id: unit } = await db.insertInto('units').values({ name: 'Chai', normalized_name: 'chai' }).returning('id').executeTakeFirstOrThrow();
    const { id: product } = await db.insertInto('products').values({
      name: 'Serum thử', sku: 'PRICING-LIVE', base_unit_id: unit, sale_price_vnd: '15000',
    }).returning('id').executeTakeFirstOrThrow();
    await db.updateTable('product_units').set({ direct_sale: true }).where('product_id', '=', product).where('unit_id', '=', unit).execute();
    await page.goto('/settings/goods/price-lists');
    await page.getByRole('button', { name: 'Tạo bảng giá', exact: true }).click();
    await page.getByLabel('Tên bảng giá', { exact: true }).fill('Giá thử');
    await page.getByLabel('Áp dụng', { exact: true }).check();
    await page.getByRole('button', { name: 'Tạo bảng giá', exact: true }).click();
    await page.getByRole('button', { name: 'Xem mặt hàng', exact: true }).click();
    await page.getByRole('button', { name: 'Thêm theo giá chung', exact: true }).click();
    const price = page.getByRole('textbox', { name: 'Giá riêng PRICING-LIVE · Chai' });
    await expect(price).toHaveValue('15.000');
    await price.fill('0');
    await page.getByRole('button', { name: 'Lưu giá', exact: true }).click();
    await expect(page.getByText('Đã lưu giá riêng cho PRICING-LIVE.', { exact: true })).toBeVisible();
    expect(await db.selectFrom('sale_price_overrides').select('price_vnd').where('product_id', '=', product).executeTakeFirst())
      .toEqual({ price_vnd: '0' });
    expect(await db.selectFrom('products').select('sale_price_vnd').where('id', '=', product).executeTakeFirst())
      .toEqual({ sale_price_vnd: '15000' });

    // A configured formula creates an empty table; real browser adds after preview and snapshots the result.
    await page.getByRole('button', { name: 'Tạo bảng giá', exact: true }).click();
    await page.getByLabel('Tên bảng giá', { exact: true }).fill('Giá công thức');
    await page.getByLabel('Áp dụng', { exact: true }).check();
    await page.getByLabel('Dùng công thức khởi tạo').check();
    await page.getByLabel('Giá trị', { exact: true }).fill('10');
    await page.getByLabel('Đơn vị công thức').selectOption('PERCENT');
    await page.getByRole('button', { name: 'Tạo bảng giá', exact: true }).click();
    const configured = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Giá công thức', exact: true }) });
    await expect(configured).toBeVisible();
    const list = await db.selectFrom('sale_price_lists').select('id').where('name', '=', 'Giá công thức').executeTakeFirstOrThrow();
    expect(await db.selectFrom('sale_price_overrides').select('price_vnd').where('price_list_id', '=', list.id).execute()).toEqual([]);
    await configured.getByRole('button', { name: 'Xem mặt hàng' }).click();
    await page.getByRole('button', { name: 'Thêm theo công thức' }).click();
    const addDialog = page.getByRole('dialog', { name: 'Thêm hàng vào bảng giá' });
    await addDialog.getByRole('button', { name: 'Xem trước giá' }).click();
    await expect(addDialog.getByRole('status')).toContainText('1 dòng');
    expect(await db.selectFrom('sale_price_overrides').select('price_vnd').where('price_list_id', '=', list.id).execute()).toEqual([]);
    await addDialog.getByRole('button', { name: 'Xác nhận áp dụng' }).click();
    await expect(addDialog).toHaveCount(0);
    await expect(page.getByLabel('Giá riêng PRICING-LIVE · Chai')).toHaveValue('16.500');
    await page.getByRole('button', { name: 'Công thức', exact: true }).click();
    const editDialog = page.getByRole('dialog', { name: 'Đặt giá theo công thức' });
    await editDialog.getByLabel('Nguồn giá').selectOption('CURRENT');
    await editDialog.getByLabel('Cách tính').selectOption('DECREASE');
    await editDialog.getByLabel('Giá trị', { exact: true }).fill('10');
    await editDialog.getByLabel('Đơn vị công thức').selectOption('PERCENT');
    await editDialog.getByRole('button', { name: 'Xem trước giá' }).click();
    await expect(editDialog.getByRole('status')).toContainText('1 dòng');
    await editDialog.getByRole('button', { name: 'Xác nhận áp dụng' }).click();
    await expect(page.getByLabel('Giá riêng PRICING-LIVE · Chai')).toHaveValue('14.850');
    expect(await db.selectFrom('sale_price_overrides').select('price_vnd').where('price_list_id', '=', list.id).execute())
      .toEqual([{ price_vnd: '14850' }]);
    expect(await db.selectFrom('products').select('sale_price_vnd').where('id', '=', product).executeTakeFirst())
      .toEqual({sale_price_vnd:'15000'});
  } finally { await db.destroy(); }
});

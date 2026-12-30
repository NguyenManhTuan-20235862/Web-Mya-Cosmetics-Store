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
    const create = page.getByRole('dialog', { name: 'Tạo bảng giá', exact: true });
    const startList = async (name: string) => {
      await page.locator('.work-bar').getByRole('button', { name: 'Bảng giá', exact: true }).click();
      await create.getByLabel('Tên bảng giá', { exact: true }).fill(name);
      await create.getByRole('radio', { name: 'Áp dụng', exact: true }).check();
    };
    const saveList = async (name: string) => {
      await create.getByRole('button', { name: 'Lưu', exact: true }).click();
      await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
    };
    await startList('Giá thử');
    await saveList('Giá thử');
    await page.getByRole('button', { name: 'Chọn từng mặt hàng', exact: true }).click();
    await page.getByRole('button', { name: 'Thêm theo giá chung PRICING-LIVE · Giá thử', exact: true }).click();
    const price = page.getByRole('textbox', { name: 'Giá riêng PRICING-LIVE · Chai · Giá thử' });
    await expect(price).toHaveValue('15.000');
    await price.fill('0');
    await page.getByRole('button', { name: 'Lưu giá', exact: true }).click();
    await expect(page.getByText(/^Đã lưu giá riêng cho PRICING-LIVE\./u)).toBeVisible();
    expect(await db.selectFrom('sale_price_overrides').select('price_vnd').where('product_id', '=', product).executeTakeFirst())
      .toEqual({ price_vnd: '0' });
    expect(await db.selectFrom('products').select('sale_price_vnd').where('id', '=', product).executeTakeFirst())
      .toEqual({ sale_price_vnd: '15000' });

    // A configured formula creates an empty table; real browser adds after preview and snapshots the result.
    await startList('Giá công thức');
    await create.getByLabel('Nguồn giá').selectOption('COMMON');
    await create.getByRole('button', { name: 'Tăng', exact: true }).click();
    await create.getByRole('button', { name: 'Phần trăm', exact: true }).click();
    await create.getByLabel('Giá trị', { exact: true }).fill('10');
    await saveList('Giá công thức');
    const list = await db.selectFrom('sale_price_lists').select('id').where('name', '=', 'Giá công thức').executeTakeFirstOrThrow();
    expect(await db.selectFrom('sale_price_overrides').select('price_vnd').where('price_list_id', '=', list.id).execute()).toEqual([]);
    await page.getByRole('button', { name: 'Chọn từng mặt hàng', exact: true }).click();
    await page.getByRole('button', { name: 'Thêm theo công thức PRICING-LIVE · Giá công thức', exact: true }).click();
    const addDialog = page.getByRole('dialog', { name: 'Thêm hàng vào bảng giá' });
    await expect(addDialog.getByRole('status')).toContainText('1 mặt hàng sẽ được thêm');
    expect(await db.selectFrom('sale_price_overrides').select('price_vnd').where('price_list_id', '=', list.id).execute()).toEqual([]);
    await addDialog.getByRole('button', { name: 'Đồng ý' }).click();
    await expect(addDialog).toHaveCount(0);
    const formulaPrice = page.getByRole('textbox', { name: 'Giá riêng PRICING-LIVE · Chai · Giá công thức' });
    await expect(formulaPrice).toHaveValue('16.500');
    await formulaPrice.focus();
    await page.getByRole('button', { name: 'Công thức', exact: true }).click();
    const editDialog = page.getByRole('dialog', { name: /^(Đặt giá theo công thức|Xác nhận)$/u });
    await editDialog.getByLabel('Nguồn giá').selectOption('CURRENT');
    await editDialog.getByRole('button', { name: 'Giảm', exact: true }).click();
    await editDialog.getByRole('button', { name: 'Phần trăm', exact: true }).click();
    await editDialog.getByLabel('Giá trị', { exact: true }).fill('10');
    await editDialog.getByRole('checkbox', { name: /^Áp dụng công thức này cho tất cả hàng/u }).check();
    await editDialog.getByRole('button', { name: 'Xong' }).click();
    await expect(editDialog.getByRole('status')).toContainText('1 mặt hàng sẽ được cập nhật');
    await editDialog.getByRole('button', { name: 'Đồng ý' }).click();
    await expect(editDialog).toHaveCount(0);
    await expect(formulaPrice).toHaveValue('14.850');
    expect(await db.selectFrom('sale_price_overrides').select('price_vnd').where('price_list_id', '=', list.id).execute())
      .toEqual([{ price_vnd: '14850' }]);
    expect(await db.selectFrom('products').select('sale_price_vnd').where('id', '=', product).executeTakeFirst())
      .toEqual({sale_price_vnd:'15000'});
  } finally { await db.destroy(); }
});

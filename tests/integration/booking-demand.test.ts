import { exportProductCatalog } from '../../apps/server/src/modules/catalog/catalog-export.js';
import { listProductCatalog, productCatalogQuery } from '../../apps/server/src/modules/catalog/products-page.js';
import { listRelatedSkus } from '../../apps/server/src/modules/catalog/service.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { makeDb } from '../../apps/server/src/platform/db.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { up as bookingMigration } from '../../apps/server/migrations/021-booking-demand.js';
import { bookingDemandTotals, bookingInput, cancelBooking, createBooking, listBookings, openBooking } from '../../apps/server/src/modules/booking/bookings.js';

const schema = 'booking_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let ownerId: string;
let otherId: string;
let productId: string;
let unitId: string;
let conversionId: string;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Integration tests require an isolated *_test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options', '-csearch_path=' + schema);
  db = makeDb(url.href);
  await migrate(db, schema);
  const existed = await db.selectFrom('permissions').select('code').where('code', '=', 'booking.view').executeTakeFirst();
  if (!existed) await db.transaction().execute(bookingMigration);
  [ownerId, otherId] = (await db.insertInto('users').values([
    { issuer: 'fixture', subject: 'booking-owner', display_name: 'Người tạo', role: 'STAFF' },
    { issuer: 'fixture', subject: 'booking-other', display_name: 'Người khác', role: 'STAFF' },
  ]).returning('id').execute()).map(row => row.id) as [string,string];
  [unitId, conversionId] = (await db.insertInto('units').values([
    { name: 'Món', normalized_name: 'mon' }, { name: 'Hộp', normalized_name: 'hop' },
  ]).returning('id').execute()).map(row => row.id) as [string,string];
  const product = await db.insertInto('products').values({ product_group_id: null, base_unit_id: unitId,
    sku: 'DEMAND-A', name: 'Hàng thử đặt', sale_price_vnd: '12000' }).returning('id').executeTakeFirstOrThrow();
  productId = product.id;
  await db.insertInto('product_units').values([
    { product_id: productId, unit_id: unitId, factor: 1, direct_sale: true, sale_price_vnd: '12000' },
    { product_id: productId, unit_id: conversionId, factor: 4, direct_sale: true, sale_price_vnd: '45000' },
  ]).onConflict(conflict => conflict.columns(['product_id','unit_id']).doNothing()).execute();
});

afterAll(async () => {
  await db?.destroy();
  if (root) { await root.schema.dropSchema(schema).ifExists().cascade().execute(); await root.destroy(); }
});

it('uses only open demand, preserves exact units and never writes inventory, with owner scope and stable retries', async () => {
  const input = bookingInput.parse({ requestId: randomUUID(), lines: [{ productId, unitId: conversionId, quantity: 3 }] });
  const [draft, same] = await Promise.all([createBooking(db, ownerId, input), createBooking(db, ownerId, input)]);
  expect(draft).toEqual(same);
  expect(draft).toMatchObject({ code: 'DH000001', status: 'DRAFT' });
  await expect(createBooking(db, ownerId, { ...input, note: 'changed' })).rejects.toMatchObject({ status: 409 });
  expect(await bookingDemandTotals(db, [productId])).toEqual(new Map());
  expect(await listBookings(db, otherId, false)).toEqual({ items: [] });
  const capabilities = { canOpen: true, canCancel: true, canCancelOthers: false };
  expect((await listBookings(db, ownerId, true, capabilities)).items[0]).toMatchObject({ canOpen: true, canCancel: true });
  expect((await listBookings(db, otherId, true, capabilities)).items[0]).toMatchObject({ canOpen: false, canCancel: false, lines: [{ sku: 'DEMAND-A',
    quantity: 3, quantityBase: 12, unit: 'Hộp', unitPriceVnd: '45000' }] });
  await expect(openBooking(db, otherId, draft.id, true)).rejects.toMatchObject({ status: 403 });
  const opened = await openBooking(db, ownerId, draft.id, false);
  expect(opened.status).toBe('OPEN');
  expect((await bookingDemandTotals(db, [productId])).get(productId)).toBe('12');
  expect(await openBooking(db, ownerId, draft.id, false)).toEqual(opened);
  expect(await db.selectFrom('stock_balances').selectAll().execute()).toEqual([]);
  expect(await db.selectFrom('stock_movements').selectAll().execute()).toEqual([]);
  await expect(cancelBooking(db, otherId, draft.id, { reason: 'Không nhận' }, false, false)).rejects.toMatchObject({ status: 404 });
  await expect(cancelBooking(db, otherId, draft.id, { reason: 'Không nhận' }, true, false)).rejects.toMatchObject({ status: 403 });
  const stopped = await cancelBooking(db, ownerId, draft.id, { reason: 'Không nhận' }, false, false);
  expect(stopped.status).toBe('CANCELLED');
  expect(await bookingDemandTotals(db, [productId])).toEqual(new Map());
  expect(await cancelBooking(db, ownerId, draft.id, { reason: 'Không nhận' }, false, false)).toEqual(stopped);
  expect(await db.selectFrom('audit_logs').select('action').where('entity_id','=',draft.id).orderBy('created_at').execute())
    .toEqual([{ action: 'booking.draft' }, { action: 'booking.open' }, { action: 'booking.cancel' }]);
});

it('rejects inactive SKUs on new drafts and on opening an existing draft', async () => {
  const input = bookingInput.parse({ requestId: randomUUID(), lines: [{ productId, quantity: 1 }] });
  const draft = await createBooking(db, ownerId, input);
  await db.updateTable('products').set({ active: false }).where('id', '=', productId).execute();
  await expect(createBooking(db, ownerId, { ...input, requestId: randomUUID() })).rejects.toMatchObject({ code: 'BOOKING_SKU_UNAVAILABLE' });
  await expect(openBooking(db, ownerId, draft.id, false)).rejects.toMatchObject({ code: 'BOOKING_SKU_UNAVAILABLE' });
  expect(await bookingDemandTotals(db, [productId])).toEqual(new Map());
  expect((await listBookings(db, ownerId, false)).items.find(item => item.id === draft.id)?.status).toBe('DRAFT');
});


it('joins exact Khách đặt before paging, keeps units and gates details/export', async () => {
  const g = await db.insertInto('product_groups').values({name:'Nhóm DEMAND-C'}).returning('id').executeTakeFirstOrThrow();
  const fixture = await db.insertInto('products').values([
    ...Array.from({length: 11}, (_, index) => ({ sku:'DEMAND-C' + index, name:'Demand fixture',
      base_unit_id: unitId, product_group_id: null, sale_price_vnd:'1000' })),
    {sku:'DEMAND-C-BASE',name:'Cơ bản cùng nhóm',base_unit_id:unitId,product_group_id:g.id,sale_price_vnd:'1000'},
    {sku:'DEMAND-C-BOX',name:'Hộp cùng nhóm',base_unit_id:conversionId,product_group_id:g.id,sale_price_vnd:'1000'},
  ]).returning(['id','sku','base_unit_id']).execute();
  const a=fixture[0]!, b=fixture.at(-1)!;
  await db.insertInto('product_units').values([a,b].map(row=>({product_id:row.id,unit_id:row.base_unit_id!,
    factor:1,direct_sale:true,sale_price_vnd:'1000'}))).onConflict(c=>c.columns(['product_id','unit_id']).doNothing()).execute();
  const draft=await createBooking(db,ownerId,bookingInput.parse({requestId:randomUUID(),lines:[
    {productId:a.id,quantity:7},{productId:b.id,quantity:9},
  ]}));
  const admin={id:ownerId,role:'ADMIN'} as const;
  const limited={id:otherId,role:'STAFF',permissions:['product.view','booking.view']} as const;
  const filt=productCatalogQuery.parse({q:'DEMAND-C',page:1,pageSize:'10'});
  const stats=async (actor:typeof admin|typeof limited, page=1, local=true) =>
    listProductCatalog(db,{...filt,page},actor,local);
  expect((await stats(admin)).stockSummary.byUnit).toEqual(expect.arrayContaining([
    expect.objectContaining({name:'Món',bookedQuantity:'0'}), expect.objectContaining({name:'Hộp',bookedQuantity:'0'}),
  ]));
  await openBooking(db,ownerId,draft.id,false);
  const first=await stats(admin), next=await stats(admin,2);
  expect(first.bookingDemandAvailable).toBe(true);
  expect(first.totalSkus).toBe(13);
  expect(first.items).toHaveLength(10);
  expect(next.items).toHaveLength(2);
  expect(first.stockSummary).toEqual(next.stockSummary);
  expect(first.stockSummary.byUnit).toEqual(expect.arrayContaining([
    expect.objectContaining({name:'Món',bookedQuantity:'7'}), expect.objectContaining({name:'Hộp',bookedQuantity:'9'}),
  ]));
  expect([...first.items,...next.items].flatMap(x=>x.skus)).toEqual(expect.arrayContaining([
    expect.objectContaining({id:a.id,bookedQuantity:'7'}), expect.objectContaining({id:b.id,bookedQuantity:'9'}),
  ]));
  expect(JSON.stringify(await stats(limited))).not.toContain('bookedQuantity');
  expect(JSON.stringify(await stats(admin,1,false))).not.toContain('bookedQuantity');
  const related=await listRelatedSkus(db,b.id,'ADMIN',true,true,true);
  expect(related).toEqual(expect.arrayContaining([expect.objectContaining({id:b.id,bookedQuantity:'9'})]));
  await db.insertInto('product_list_column_preferences').values([ownerId,otherId].map(user_id=>
    ({user_id,visible_columns:['sku','reserved']}))).execute();
  const query={format:'csv' as const,filters:{q:'DEMAND-C'}};
  const out=(await exportProductCatalog(db,admin,query)).body.toString('utf8');
  expect(out).toContain('"Mã hàng","Khách đặt"');
  expect(out).toContain('"'+b.sku+'",9');
  expect((await exportProductCatalog(db,limited,query)).body.toString('utf8')).not.toContain('Khách đặt');
  await cancelBooking(db,ownerId,draft.id,{reason:'Đã hủy thử'},false,false);
  expect((await stats(admin)).stockSummary.byUnit.every(unit=>unit.bookedQuantity==='0')).toBe(true);
});

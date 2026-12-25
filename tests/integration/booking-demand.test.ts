import { exportProductCatalog } from '../../apps/server/src/modules/catalog/catalog-export.js';
import { listProductCatalog, productCatalogQuery } from '../../apps/server/src/modules/catalog/products-page.js';
import { listRelatedSkus } from '../../apps/server/src/modules/catalog/service.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { up as addCustomers, down as removeCustomers } from '../../apps/server/migrations/046-booking-customer.js';
import { bookingEditInput, editBooking } from '../../apps/server/src/modules/booking/booking-edit.js';
import { bookingListQuery } from '../../apps/server/src/modules/booking/booking-search.js';
import { migrate, migrations } from '../../apps/server/src/platform/migrations.js';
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

it('removes and restores the customer snapshot columns at the version that introduced them', async () => {
  // Later migrations add views on bookings.customer_id, so 046 is only reversible from its own version.
  const at046 = 'booking046_' + randomUUID().replaceAll('-', '');
  await root.schema.createSchema(at046).execute();
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  url.searchParams.set('options', '-csearch_path=' + at046);
  const old = makeDb(url.href);
  try {
    for (const [name, migration] of Object.entries(migrations).sort(([a], [b]) => a.localeCompare(b))) {
      if (name > '046_booking_customer') break;
      await old.transaction().execute(trx => migration.up(trx));
    }
    const columns = async () => (await sql<{ name: string }>`select column_name as name from information_schema.columns
      where table_schema = ${at046} and table_name = 'bookings' and column_name like 'customer%' order by 1`.execute(old)).rows.map(row => row.name);
    expect(await columns()).toEqual(['customer_id', 'customer_snapshot']);
    await old.transaction().execute(removeCustomers);
    expect(await columns()).toEqual([]);
    await old.transaction().execute(addCustomers);
    expect(await columns()).toEqual(['customer_id', 'customer_snapshot']);
  } finally {
    await old.destroy();
    await root.schema.dropSchema(at046).ifExists().cascade().execute();
  }
});

it('pins the active customer and shipping address, respects visibility and protects rollback', async () => {
  const lines = [{ productId, quantity: 100 }];
  const guest = await createBooking(db, ownerId, bookingInput.parse({ requestId: randomUUID(), lines }));
  expect((await listBookings(db, ownerId, false)).items.find(b => b.id === guest.id)).toHaveProperty('customer', null);
  const { id: customerId } = await db.insertInto('customers').values({
    name: 'An', code: 'KH01', primary_phone: '0900000001', created_by: ownerId,
  }).returning('id').executeTakeFirstOrThrow();
  const { id: shippingAddressId } = await db.insertInto('customer_addresses').values({
    customer_id: customerId, purpose: 'SHIPPING', label: 'Nhà', recipient: 'Anh', phone: '0900000002',
    address_line: 'Đường A', province_code: '01', ward_code: '00004',
  }).returning('id').executeTakeFirstOrThrow();
  const input = bookingInput.parse({ requestId: randomUUID(), lines, customerId, shippingAddressId });
  const access = { canViewCustomer: true, canViewContact: true };
  expect(bookingInput.safeParse({ ...input, customerId: undefined }).success).toBe(false);
  await expect(createBooking(db, ownerId, input)).rejects.toMatchObject({ status: 403 });
  await expect(createBooking(db, ownerId, input, { canViewCustomer: true })).rejects.toMatchObject({ status: 403 });
  const { id: otherCustomer } = await db.insertInto('customers').values({ name: 'Bình', code: 'KH02', created_by: ownerId })
    .returning('id').executeTakeFirstOrThrow();
  await expect(createBooking(db, ownerId, { ...input, customerId: otherCustomer }, access))
    .rejects.toMatchObject({ code: 'BOOKING_ADDRESS_UNAVAILABLE' });
  const draft = await createBooking(db, ownerId, input, access);
  await expect(createBooking(db, ownerId, { ...input, customerId: otherCustomer }, access))
    .rejects.toMatchObject({ code: 'BOOKING_REQUEST_CONFLICT' });
  await db.updateTable('customers').set({ name: 'Sau', active: false }).where('id', '=', customerId).execute();
  await db.updateTable('customer_addresses').set({ address_line: 'Đường B', active: false }).where('id', '=', shippingAddressId).execute();
  expect(await createBooking(db, ownerId, input, access)).toEqual(draft);
  await expect(createBooking(db, ownerId, { ...input, requestId: randomUUID() }, access))
    .rejects.toMatchObject({ code: 'BOOKING_CUSTOMER_UNAVAILABLE' });
  await expect(openBooking(db, ownerId, draft.id, false, access)).rejects.toMatchObject({ code: 'BOOKING_CUSTOMER_UNAVAILABLE' });
  await db.updateTable('customers').set({ active: true }).where('id', '=', customerId).execute();
  await expect(createBooking(db, ownerId, { ...input, requestId: randomUUID() }, access))
    .rejects.toMatchObject({ code: 'BOOKING_ADDRESS_UNAVAILABLE' });
  const capabilities = { canOpen: true, canCancel: true, canCancelOthers: false };
  const read = async (canViewCustomer: boolean, canViewContact: boolean) =>
    (await listBookings(db, ownerId, false, { ...capabilities, canViewCustomer, canViewContact })).items.find(b => b.id === draft.id);
  expect(await read(false, false)).not.toHaveProperty('customer');
  expect(await read(true, false)).toHaveProperty('customer', { id: customerId, code: 'KH01', name: 'An' });
  expect(await read(true, true)).toMatchObject({ customer: { id: customerId, name: 'An', primaryPhone: '0900000001',
    shippingAddress: { id: shippingAddressId, recipient: 'Anh', phone: '0900000002', addressLine: 'Đường A' } } });
  const search = async (q: string, canViewCustomer = true) => listBookings(db, ownerId, false, { ...capabilities, canViewCustomer },
    bookingListQuery.parse({ q, status: ['DRAFT', 'OPEN'], pageSize: '10' }));
  expect((await search('KH01')).items.map(row => row.id)).toEqual([draft.id]);
  expect((await search('KH01', false)).items).toEqual([]);
  expect((await search('hang thu dat')).items.map(row => row.id)).toContain(draft.id);
  expect((await search('0900000001')).items).toEqual([]);
  expect((await listBookings(db, otherId, false, capabilities, bookingListQuery.parse({ q: 'DEMAND-A' }))).items).toEqual([]);
  expect((await listBookings(db, ownerId, false, capabilities, bookingListQuery.parse({ from: '2000-01-01', to: '2000-01-02' }))).items).toEqual([]);
  expect(bookingListQuery.safeParse({ from: '2000-01-02', to: '2000-01-01' }).success).toBe(false);
  await expect(openBooking(db, ownerId, draft.id, false)).rejects.toMatchObject({ status: 403 });
  await cancelBooking(db, ownerId, draft.id, {reason:'Không tiếp tục'}, false, false);
  await expect(sql`update bookings set customer_snapshot = null, customer_id = null where id = ${draft.id}`.execute(db))
    .rejects.toMatchObject({ code: '23514' });
  await expect(db.transaction().execute(removeCustomers)).rejects.toThrow('Cannot remove customer snapshots');
});

it('versions edits, preserves the saved price, and changes demand without touching on-hand', async () => {
  const d = await createBooking(db, ownerId, bookingInput.parse({ requestId: randomUUID(), lines: [{ productId, quantity: 2 }] }));
  await openBooking(db, ownerId, d.id, false);
  const input = bookingEditInput.parse({ requestId: randomUUID(), expectedVersion: 2, note: 'Mới', lines: [{ productId, quantity: 9 }] });
  const owner = { admin: false, viewOthers: false };
  await expect(editBooking(db, otherId, d.id, input, owner)).rejects.toMatchObject({ status: 404 });
  await expect(editBooking(db, otherId, d.id, input, { ...owner, viewOthers: true })).rejects.toMatchObject({ status: 403 });
  const [one, duplicate] = await Promise.all([editBooking(db, ownerId, d.id, input, owner), editBooking(db, ownerId, d.id, input, owner)]);
  expect(one).toEqual(duplicate);
  expect(one).toMatchObject({ version: 3, status: 'OPEN' });
  await expect(editBooking(db, ownerId, d.id, { ...input, requestId: randomUUID() }, owner)).rejects.toMatchObject({ code: 'BOOKING_VERSION_CONFLICT' });
  await expect(editBooking(db, ownerId, d.id, { ...input, note: 'Khác' }, owner)).rejects.toMatchObject({ code: 'BOOKING_REQUEST_CONFLICT' });
  expect((await listBookings(db, ownerId, false)).items.find(row => row.id === d.id)).toMatchObject({
    lines: [{ quantity: 9, unitPriceVnd: '12000' }], note: 'Mới',
  });
  expect((await bookingDemandTotals(db, [productId])).get(productId)).toBe('9');
  expect(await db.selectFrom('stock_balances').selectAll().execute()).toEqual([]);
  expect(await db.selectFrom('stock_movements').selectAll().execute()).toEqual([]);
  await cancelBooking(db, ownerId, d.id, { reason: 'Đã thử sửa' }, false, false);
  await expect(editBooking(db, ownerId, d.id, { ...input, requestId: randomUUID() }, owner)).rejects.toMatchObject({ code: 'BOOKING_NOT_EDITABLE' });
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

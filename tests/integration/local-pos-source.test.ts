import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { down as rollback } from '../../apps/server/migrations/022-local-pos-source.js';
import { down as rollbackBookingPosLink } from '../../apps/server/migrations/023-booking-pos-link.js';
import { up as addSnapshotFields, down as dropSnapshotFields } from '../../apps/server/migrations/052-pos-customer-snapshot.js';
import { bookingDemandTotals, bookingInput, cancelBooking, createBooking, listBookings, openBooking } from '../../apps/server/src/modules/booking/bookings.js';
import { confirmLocalBookingPos, confirmLocalPos, confirmLocalPosReturn } from '../../apps/server/src/modules/sales/pos-source.js';
import { readWebStockAvailability } from '../../apps/server/src/modules/catalog/web-stock-availability.js';
import { migrate } from '../../apps/server/src/platform/migrations.js';
import { makeDb, sql } from '../../apps/server/src/platform/db.js';
import { exportStockLedger, readStockLedger } from '../../apps/server/src/modules/inventory/stock-ledger.js';
import { postStock } from '../../apps/server/src/modules/inventory/post.js';

const schemaName = 'local_pos_' + randomUUID().replaceAll('-', '');
let root: ReturnType<typeof makeDb>;
let db: ReturnType<typeof makeDb>;
let warehouse: string;
let actorId: string;
let unit: string;
let account: string;

beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://mya_dev:mya_dev_local@127.0.0.1:55432/mya_test');
  if (!url.pathname.endsWith('_test')) throw new Error('Use a dedicated test database');
  root = makeDb(url.href);
  await root.schema.createSchema(schemaName).execute();
  url.searchParams.set('options', '-csearch_path=' + schemaName);
  db = makeDb(url.href);
  await migrate(db, schemaName);
  warehouse = (await db.insertInto('warehouses').values({ code: 'POS', name: 'Kho thử POS' }).returning('id').executeTakeFirstOrThrow()).id;
  actorId = (await db.insertInto('users').values({
    issuer: 'pos-test', subject: 'pos-owner', display_name: 'POS Admin', role: 'ADMIN',
  }).returning('id').executeTakeFirstOrThrow()).id;
  unit = (await db.insertInto('units').values({ name: 'Thỏi', normalized_name: 'thỏi' }).returning('id').executeTakeFirstOrThrow()).id;
  const fund = await sql<{ id: string }>`
    insert into cashbook_cash_accounts (warehouse_id,name) values (${warehouse},'Quỹ tiền mặt thử') returning id
  `.execute(db);
  account = fund.rows[0]!.id;
});

afterAll(async () => {
  await db?.destroy();
  if (root) {
    await root.schema.dropSchema(schemaName).ifExists().cascade().execute();
    await root.destroy();
  }
});

const ctx = () => ({ environment: 'test' as const, actor: { id: actorId, role: 'ADMIN' as const } });

async function sku(name: string, count = 2, price = '10000') {
  const product = (await db.insertInto('products').values({
    sku: name, name: 'Son POS', product_group_id: null, base_unit_id: unit, sale_price_vnd: price,
  }).returning('id').executeTakeFirstOrThrow()).id;
  await db.transaction().execute(trx => postStock(trx, { kind: 'OPENING', warehouseId: warehouse, documentId: randomUUID() }, [
    { lineId: randomUUID(), productId: product, quantityBase: count, unitCost: '2000' },
  ]));
  return product;
}
const sale = (productId: string, receivedCashVnd = '20000') => ({
  requestId: randomUUID(), warehouseId: warehouse, receivedCashVnd,
  lines: [{ productId, quantity: 2, unitId: unit }],
});
const draftBooking = (productId: string, quantity = 2) => createBooking(db, actorId, bookingInput.parse({
  requestId: randomUUID(), lines: [{ productId, unitId: unit, quantity }],
}));
const bookingSale = (bookingId: string, receivedCashVnd = '20000') => ({
  bookingId, expectedVersion: 2, requestId: randomUUID(), warehouseId: warehouse, receivedCashVnd,
});
const demand = async (productId: string) => (await bookingDemandTotals(db, [productId])).get(productId) ?? '0';
const balance = async (id: string) => (await db.selectFrom('stock_balances').select('on_hand').where('product_id', '=', id).executeTakeFirstOrThrow()).on_hand;
const voucher = async (kind: 'invoice' | 'return', id: string) => {
  const query = kind === 'invoice'
    ? sql<{ code: string; amount: string; account_id: string }>`select code,amount_vnd::text as amount,account_id from cashbook_cash_entries where invoice_id=${id}`
    : sql<{ code: string; amount: string; account_id: string }>`select code,amount_vnd::text as amount,account_id from cashbook_cash_entries where return_id=${id}`;
  return (await query.execute(db)).rows;
};

it('consumes the whole booking using the saved price, once, and retains line links after a sales return', async () => {
  const product = await sku('BOOK-POS-01', 3);
  const booking = await draftBooking(product);
  const request = bookingSale(booking.id);
  await expect(confirmLocalBookingPos(db, ctx(), request)).rejects.toMatchObject({ code: 'BOOKING_NOT_OPEN' });
  await openBooking(db, actorId, booking.id, false);
  await expect(confirmLocalBookingPos(db, ctx(), { ...request, expectedVersion: undefined }))
    .rejects.toMatchObject({ issues: [expect.objectContaining({ path: ['expectedVersion'] })] });
  await expect(confirmLocalBookingPos(db, ctx(), { ...request, expectedVersion: 1 }))
    .rejects.toMatchObject({ status: 409, code: 'BOOKING_VERSION_CONFLICT' });
  expect(await demand(product)).toBe('2');
  expect(await balance(product)).toBe(3);
  expect((await readWebStockAvailability(db, warehouse, ['BOOK-POS-01'])).get('BOOK-POS-01'))
    .toMatchObject({ availableBase: '1', salePriceVnd: '10000' });
  await db.updateTable('products').set({ sale_price_vnd: '14000' }).where('id', '=', product).execute();
  await expect(confirmLocalBookingPos(db, ctx(), bookingSale(booking.id, '28000'))).rejects.toMatchObject({ code: 'POS_PRICE_CHANGED' });
  expect(await demand(product)).toBe('2');
  expect(await balance(product)).toBe(3);

  const [invoice, repeated] = await Promise.all([
    confirmLocalBookingPos(db, ctx(), request), confirmLocalBookingPos(db, ctx(), request),
  ]);
  expect(invoice).toEqual(repeated);
  expect(invoice.amount).toBe('20000');
  expect(await demand(product)).toBe('0');
  expect(await balance(product)).toBe(1);
  expect(await voucher('invoice', invoice.id)).toEqual([expect.objectContaining({ amount: '20000' })]);
  expect((await readWebStockAvailability(db, warehouse, ['BOOK-POS-01'])).get('BOOK-POS-01'))
    .toMatchObject({ availableBase: '1', salePriceVnd: '14000' });
  expect((await listBookings(db, actorId, true, { canOpen: true, canCancel: true, canCancelOthers: true })).items)
    .toContainEqual(expect.objectContaining({ id: booking.id, status: 'COMPLETED', canOpen: false, canCancel: false }));
  await expect(cancelBooking(db, actorId, booking.id, { reason: 'Đã bán' }, true, true)).rejects.toMatchObject({ code: 'BOOKING_COMPLETED' });
  await expect(openBooking(db, actorId, booking.id, true)).rejects.toMatchObject({ code: 'BOOKING_COMPLETED' });
  await expect(confirmLocalBookingPos(db, ctx(), { ...request, receivedCashVnd: '1' })).rejects.toMatchObject({ code: 'POS_REPLAY_MISMATCH' });

  const { rows } = await sql<{ id: string; source: string }>`
    select il.id, bl.booking_id as source from sales_pos_invoice_lines il
    join booking_lines bl on il.booking_line_id=bl.id
    join bookings b on b.id=bl.booking_id and b.completed_invoice_id=il.invoice_id
    where il.invoice_id=${invoice.id}
  `.execute(db);
  expect(rows).toEqual([{ id: expect.any(String), source: booking.id }]);
  const returned = await confirmLocalPosReturn(db, ctx(), { requestId: randomUUID(), invoiceId: invoice.id, refundedCashVnd: '10000',
    reason: 'Trả tại quầy', lines: [{ invoiceLineId: rows[0]!.id, quantity: 1 }] });
  expect(await balance(product)).toBe(2);
  expect(await demand(product)).toBe('0');
  const admin = { id: actorId, role: 'ADMIN' as const, permissions: [] };
  const staff = { ...admin, role: 'STAFF' as const };
  const moves = await readStockLedger(db, admin, product, true, true);
  expect(moves.find(row => row.kind === 'POS_SALE')).toMatchObject({ delta: -2, pos: {
    kind: 'INVOICE', code: invoice.code, quantity: 2, unitPriceVnd: '10000', voucherCode: expect.stringMatching(/^PT/),
  } });
  expect(moves.find(row => row.kind === 'SALES_RETURN')).toMatchObject({ delta: 1, pos: {
    kind: 'RETURN', code: returned.code, originalCode: invoice.code, quantity: 1, voucherCode: expect.stringMatching(/^PC/),
  } });
  for (const unauthorized of [await readStockLedger(db, staff, product, true, true), await readStockLedger(db, admin, product)]) {
    expect(unauthorized.every(row => !Object.hasOwn(row, 'pos'))).toBe(true);
  }
  const adminExport = await exportStockLedger(db, admin, product, 'csv', true);
  const staffExport = await exportStockLedger(db, staff, product, 'csv', true);
  expect(adminExport.body.toString('utf8')).toContain(invoice.code);
  expect(adminExport.body.toString('utf8')).toContain(returned.code);
  expect(staffExport.body.toString('utf8')).not.toContain(invoice.code);
  expect(staffExport.body.toString('utf8')).not.toContain(returned.code);
  expect(staffExport.body.toString('utf8')).not.toContain('Đơn giá vốn');

  // Scoped destructive fixture only: absent payment evidence leaves movements visible but excludes both source details.
  const rollbackProbe = new Error('rollback the test probe');
  await expect(db.transaction().execute(async trx => {
    await sql`delete from cashbook_cash_entries where invoice_id=${invoice.id}`.execute(trx);
    expect((await readStockLedger(trx, admin, product, true, true)).every(row => !Object.hasOwn(row, 'pos'))).toBe(true);
    throw rollbackProbe;
  })).rejects.toBe(rollbackProbe);

  await expect(db.transaction().execute(trx => rollbackBookingPosLink(trx))).rejects.toThrow('Booking invoice history exists');
});

it('allows exactly one conversion with distinct keys and leaves demand after a refused sale', async () => {
  const product = await sku('BOOK-POS-02', 1);
  const booking = await draftBooking(product);
  await openBooking(db, actorId, booking.id, false);
  await expect(confirmLocalBookingPos(db, ctx(), bookingSale(booking.id))).rejects.toMatchObject({ status: 409 });
  expect(await balance(product)).toBe(1);
  expect(await demand(product)).toBe('2');

  await db.updateTable('products').set({ active: false }).where('id', '=', product).execute();
  // ADR 0011 allows an OPEN booking to continue after stopping its SKU, but
  // the original insufficient stock still blocks conversion without consuming demand.
  await expect(confirmLocalBookingPos(db, ctx(), bookingSale(booking.id))).rejects.toMatchObject({ code: 'STOCK_INSUFFICIENT' });
  expect(await balance(product)).toBe(1);
  expect(await demand(product)).toBe('2');
  await db.updateTable('products').set({ active: true }).where('id', '=', product).execute();
  const readyProduct = await sku('BOOK-POS-02-RACE', 5);
  const ready = await draftBooking(readyProduct);
  await openBooking(db, actorId, ready.id, false);
  const results = await Promise.allSettled([
    confirmLocalBookingPos(db, ctx(), bookingSale(ready.id)), confirmLocalBookingPos(db, ctx(), bookingSale(ready.id)),
  ]);
  expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
  expect(results).toContainEqual({ status: 'rejected', reason: expect.objectContaining({ code: 'BOOKING_NOT_OPEN' }) });
  expect(await demand(readyProduct)).toBe('0');
  expect(await balance(readyProduct)).toBe(3);
  expect(await demand(product)).toBe('2');
});

it('pins explicit customer identity on a settled sale and return, independent of a shared or changed phone', async () => {
  const productId = await sku('BOOK-CUSTOMER-01', 3);
  const [a, b] = await db.insertInto('customers').values([
    { name: 'An', code: 'KH01', primary_phone: '0900000001', created_by: actorId },
    { name: 'Bình', code: 'KH02', primary_phone: '0900000001', created_by: actorId },
  ]).returning('id').execute();
  const customerId = a!.id;
  const access = { canViewCustomer: true, canViewContact: true };
  const book = async (shippingAddressId?: string) => {
    const booking = await createBooking(db, actorId, bookingInput.parse({
      requestId: randomUUID(), customerId, shippingAddressId, lines: [{ productId, unitId: unit, quantity: 2 }],
    }), access);
    await openBooking(db, actorId, booking.id, false, access);
    return booking;
  };
  const { id: address } = await db.insertInto('customer_addresses').values({
    customer_id: customerId, purpose: 'SHIPPING', label: 'Nhà', recipient: 'An', phone: '0900000001',
    address_line: 'Đường A', province_code: '01', ward_code: '00004',
  }).returning('id').executeTakeFirstOrThrow();
  const delivery = await book(address);
  await expect(confirmLocalBookingPos(db, ctx(), bookingSale(delivery.id)))
    .rejects.toMatchObject({ code: 'BOOKING_SHIPPING_NOT_SUPPORTED' });
  await cancelBooking(db, actorId, delivery.id, { reason: 'Đơn giao thử không thực hiện' }, true, true);
  const booking = await book();
  const list = await listBookings(db, actorId, true, { ...access, canOpen: true, canCancel: true, canCancelOthers: true, canConvert: true });
  expect(list.items.find(item => item.id === booking.id)).toMatchObject({ canConvert: true, customer: { id: customerId } });
  await expect(confirmLocalBookingPos(db, ctx(), { ...bookingSale(booking.id), expectedVersion: undefined }))
    .rejects.toMatchObject({ issues: [expect.objectContaining({ path: ['expectedVersion'] })] });
  await expect(confirmLocalBookingPos(db, ctx(), { ...bookingSale(booking.id), expectedVersion: 1 }))
    .rejects.toMatchObject({ code: 'BOOKING_VERSION_CONFLICT' });
  expect(await balance(productId)).toBe(3);
  const input = bookingSale(booking.id);
  const [invoice, same] = await Promise.all([confirmLocalBookingPos(db, ctx(), input), confirmLocalBookingPos(db, ctx(), input)]);
  expect(invoice).toEqual(same);
  expect(await balance(productId)).toBe(1);
  expect(await demand(productId)).toBe('0');
  expect(await voucher('invoice', invoice.id)).toHaveLength(1);
  await db.updateTable('customers').set({ name: 'An mới', primary_phone: '0900000002' }).where('id', '=', customerId).execute();
  const { rows: [record] } = await sql<{ customer_id: string; customer_snapshot: unknown }>`select customer_id,customer_snapshot
    from sales_pos_invoices where id=${invoice.id}`.execute(db);
  expect(record).toEqual({ customer_id: customerId, customer_snapshot: { id: customerId, name: 'An', code: 'KH01' } });
  await db.transaction().execute(async trx => {
    await dropSnapshotFields(trx);
    await addSnapshotFields(trx);
  });
  for (const snapshot of [{ id: customerId }, { id: customerId, name: 'An' }, { id: customerId, code: 'KH01' },
    { id: customerId, code: null, name: 'An' }, { id: customerId, code: 'KH01', name: ' ' }]) {
    await expect(sql`insert into sales_pos_invoices
      (warehouse_id, cash_account_id, created_by, request_id, input_hash, code, total_vnd, completed_at, customer_id, customer_snapshot)
      select warehouse_id, cash_account_id, created_by, gen_random_uuid(), input_hash, 'INVALID-SNAPSHOT', total_vnd,
        completed_at, customer_id, ${JSON.stringify(snapshot)}::jsonb from sales_pos_invoices where id=${invoice.id}`.execute(db))
      .rejects.toMatchObject({ code: '23514', constraint: 'sales_pos_customer_snapshot_fields' });
  }
  expect((await sql`select id from sales_pos_invoices where customer_id=${b!.id}`.execute(db)).rows).toHaveLength(0);
  const { rows: [line] } = await sql<{ id: string }>`select id from sales_pos_invoice_lines where invoice_id=${invoice.id}`.execute(db);
  const returned = await confirmLocalPosReturn(db, ctx(), { requestId: randomUUID(), invoiceId: invoice.id, refundedCashVnd: '10000',
    reason: 'Trả thử', lines: [{ invoiceLineId: line!.id, quantity: 1 }] });
  expect((await sql`select i.customer_id from sales_pos_returns r join sales_pos_invoices i on i.id = r.invoice_id
    where r.id=${returned.id}`.execute(db)).rows).toEqual([{ customer_id: customerId }]);
  expect(await balance(productId)).toBe(2);
  await expect(sql`update sales_pos_invoices set customer_id=null,customer_snapshot=null where id=${invoice.id}`.execute(db))
    .rejects.toMatchObject({ code: '23514' });
});

it('blocks Origin, production, and staff from this local cash path', async () => {
  const product = await sku('BOOK-POS-03');
  const booking = await draftBooking(product);
  await openBooking(db, actorId, booking.id, false);
  await sql`update bookings set origin_order_code='WEB-FIXTURE' where id=${booking.id}`.execute(db);
  await expect(confirmLocalBookingPos(db, ctx(), bookingSale(booking.id))).rejects.toMatchObject({ code: 'BOOKING_ORIGIN_NOT_SUPPORTED' });
  await expect(confirmLocalBookingPos(db, { ...ctx(), environment: 'production' }, bookingSale(booking.id)))
    .rejects.toMatchObject({ code: 'POS_DISABLED' });
  await expect(confirmLocalBookingPos(db, { ...ctx(), actor: { id: actorId, role: 'STAFF' } }, bookingSale(booking.id)))
    .rejects.toMatchObject({ code: 'POS_ADMIN_REQUIRED' });
  expect(await demand(product)).toBe('2');
  expect(await balance(product)).toBe(2);
});

it('keeps zero web availability distinct from disabled or missing SKUs and counts open bookings only', async () => {
  const product = await sku('WEB-STOCK', 3);
  const hidden = await sku('WEB-HIDDEN', 3);
  const disabled = await sku('WEB-NOT-DIRECT', 3);
  const unpriced = await sku('WEB-UNPRICED', 3);
  await db.updateTable('products').set({ active: false }).where('id', '=', hidden).execute();
  await db.updateTable('products').set({ sale_price_vnd: null }).where('id', '=', unpriced).execute();
  await db.updateTable('product_units').set({ direct_sale: false }).where('product_id', '=', disabled).execute();
  const codes = ['WEB-STOCK', 'WEB-HIDDEN', 'WEB-NOT-DIRECT', 'WEB-UNPRICED', 'WEB-MISSING', 'WEB-STOCK'];
  const read = () => readWebStockAvailability(db, warehouse, codes);
  const draft = await draftBooking(product, 4);
  expect(await read()).toEqual(new Map([['WEB-STOCK', { sku: 'WEB-STOCK', availableBase: '3', salePriceVnd: '10000' }]]));
  await openBooking(db, actorId, draft.id, false);
  expect((await read()).get('WEB-STOCK')?.availableBase).toBe('0');
  await cancelBooking(db, actorId, draft.id, { reason: 'Fixture' }, true, true);
  expect((await read()).get('WEB-STOCK')?.availableBase).toBe('3');
  expect(await readWebStockAvailability(db, randomUUID(), codes)).toEqual(new Map());
});

it('keeps a historical return possible when its original SKU has stopped trading', async () => {
  const product = await sku('BOOK-POS-HH38', 4);
  const invoice = await confirmLocalPos(db, ctx(), sale(product));
  const { rows: [line] } = await sql<{ id: string }>`select id from sales_pos_invoice_lines where invoice_id=${invoice.id}`.execute(db);
  await db.updateTable('products').set({ active: false }).where('id', '=', product).execute();
  expect(await balance(product)).toBe(2);
  await expect(confirmLocalPos(db, ctx(), sale(product))).rejects.toMatchObject({ code: 'POS_SKU_NOT_SELLABLE' });
  expect(await readWebStockAvailability(db, warehouse, ['BOOK-POS-HH38'])).toEqual(new Map());
  const returned = await confirmLocalPosReturn(db, ctx(), {
    requestId: randomUUID(), invoiceId: invoice.id, refundedCashVnd: '10000', reason: 'Fixture',
    lines: [{ invoiceLineId: line!.id, quantity: 1 }],
  });
  expect(await balance(product)).toBe(3);
  expect(await voucher('return', returned.id)).toEqual([expect.objectContaining({ amount: '-10000' })]);
  expect(await readWebStockAvailability(db, warehouse, ['BOOK-POS-HH38'])).toEqual(new Map());
});

it('blocks local unauthorized, disabled, wrong-price and unsellable writes without stock movements', async () => {
  const p = await sku('POS-A');
  await expect(confirmLocalPos(db, { ...ctx(), environment: 'production' }, sale(p))).rejects.toMatchObject({ code: 'POS_DISABLED' });
  await expect(confirmLocalPos(db, { ...ctx(), actor: { id: actorId, role: 'STAFF' } }, sale(p)))
    .rejects.toMatchObject({ code: 'POS_ADMIN_REQUIRED' });
  await expect(confirmLocalPos(db, ctx(), sale(p,'19999'))).rejects.toMatchObject({ code: 'POS_PRICE_CHANGED' });
  await db.updateTable('products').set({ active:false }).where('id','=',p).execute();
  await expect(confirmLocalPos(db, ctx(), sale(p))).rejects.toMatchObject({ code: 'POS_SKU_NOT_SELLABLE' });
  await db.updateTable('products').set({ active:true }).where('id','=',p).execute();
  await db.updateTable('product_units').set({ direct_sale:false }).where('product_id','=',p).execute();
  await expect(confirmLocalPos(db, ctx(), sale(p))).rejects.toMatchObject({ code: 'POS_SKU_NOT_SELLABLE' });
  expect(await balance(p)).toBe(2);
  expect(await db.selectFrom('stock_movements').select('kind').where('product_id','=',p).execute()).toEqual([{kind:'OPENING'}]);
});

it('serializes competing sales, keeps exact cash and freezes the price/quantity before returns', async () => {
  const p = await sku('POS-B');
  const attempt = sale(p);
  const [a,b] = await Promise.allSettled([confirmLocalPos(db, ctx(), attempt), confirmLocalPos(db,ctx(),sale(p))]);
  const successful = [a,b].filter(r => r.status === 'fulfilled');
  const failures = [a,b].filter(r => r.status === 'rejected');
  expect(successful).toHaveLength(1);
  expect(failures).toHaveLength(1);
  expect(failures[0]!.reason).toMatchObject({ code:'STOCK_INSUFFICIENT' });
  const invoice = successful[0]!.value;
  if (a.status === 'fulfilled') {
    expect(await confirmLocalPos(db, ctx(), attempt)).toEqual(invoice);
    await expect(confirmLocalPos(db,ctx(),{...attempt,receivedCashVnd:'0'})).rejects.toMatchObject({code:'POS_REPLAY_MISMATCH'});
  }
  expect(invoice.amount).toBe('20000');
  expect(invoice.code).toMatch(/^HD[0-9]+$/);
  expect(await voucher('invoice',invoice.id)).toEqual([{code:expect.stringMatching(/^PT[0-9]+$/),amount:'20000',account_id:account}]);
  expect(await balance(p)).toBe(0);

  const source = (await sql<{ id: string }>`select id from sales_pos_invoice_lines where invoice_id=${invoice.id}`.execute(db)).rows[0]!;
  await db.updateTable('products').set({ active:false, sale_price_vnd:'50000' }).where('id','=',p).execute();
  const part = { requestId:randomUUID(),invoiceId:invoice.id,refundedCashVnd:'10000',reason:'Hàng còn nguyên',
    lines:[{invoiceLineId:source.id,quantity:1}] };
  const returned = await confirmLocalPosReturn(db,ctx(),part);
  expect(await confirmLocalPosReturn(db,ctx(),part)).toEqual(returned);
  expect(returned.amount).toBe('10000');
  expect(await voucher('return',returned.id)).toEqual([{code:expect.stringMatching(/^PC[0-9]+$/),amount:'-10000',account_id:account}]);
  expect(await balance(p)).toBe(1);
  const excessive = {...part,requestId:randomUUID(),refundedCashVnd:'20000',
    lines:[{invoiceLineId:source.id,quantity:2}]};
  await expect(confirmLocalPosReturn(db,ctx(),excessive)).rejects.toMatchObject({code:'SALES_RETURN_EXCEEDS_SALE'});
  expect(await balance(p)).toBe(1);
  expect(await db.selectFrom('stock_movements').select(['kind','delta']).where('product_id','=',p)
    .orderBy('balance_version').execute()).toEqual([{kind:'OPENING',delta:2},{kind:'POS_SALE',delta:-2},{kind:'SALES_RETURN',delta:1}]);
});

it('fails closed without configured cash and rolls back invoice, stock and cash together on voucher failure', async () => {
  const p = await sku('POS-C');
  await sql`update cashbook_cash_accounts set active=false where id=${account}`.execute(db);
  await expect(confirmLocalPos(db,ctx(),sale(p))).rejects.toMatchObject({code:'POS_CASH_ACCOUNT_REQUIRED'});
  await sql`update cashbook_cash_accounts set active=true where id=${account}`.execute(db);
  const counter = await db.deleteFrom('document_counters').where('prefix','=','PT').returning(['prefix','last_number']).executeTakeFirstOrThrow();
  try {
    await expect(confirmLocalPos(db,ctx(),sale(p))).rejects.toMatchObject({code:'COUNTER_UNAVAILABLE'});
  } finally {
    await db.insertInto('document_counters').values(counter).execute();
  }
  expect(await balance(p)).toBe(2);
  expect((await sql`select 1 from sales_pos_invoice_lines where product_id=${p}`.execute(db)).rows).toHaveLength(0);
  expect(await db.selectFrom('stock_movements').select('kind').where('product_id','=',p).execute()).toEqual([{kind:'OPENING'}]);
  await expect(db.transaction().execute(rollback)).rejects.toThrow(/POS or cash account data exists/u);
});

it('records the sold unit factor and exact return amount even after catalog price changes', async () => {
  const p = await sku('POS-CONVERT',6);
  const box = (await db.insertInto('units').values({name:'Hộp POS',normalized_name:'hộp pos'})
    .returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('product_units').values({product_id:p,unit_id:box,factor:3,
    active:true,direct_sale:true,sale_price_vnd:'25000'}).execute();
  const body = {...sale(p,'50000'),lines:[{productId:p,unitId:box,quantity:2}]};
  const invoice = await confirmLocalPos(db,ctx(),body);
  expect(await balance(p)).toBe(0);
  const posted = (await sql<{ id: string; quantity_base: number; unit_factor: number; unit_price: string }>`
    select id,quantity_base,unit_factor,unit_price_vnd::text as unit_price from sales_pos_invoice_lines where invoice_id=${invoice.id}
  `.execute(db)).rows[0]!;
  expect(posted).toMatchObject({quantity_base:6,unit_factor:3,unit_price:'25000'});
  await db.updateTable('product_units').set({ sale_price_vnd:'99000',active:false }).where('product_id','=',p)
    .where('unit_id','=',box).execute();
  const returned = await confirmLocalPosReturn(db,ctx(),{
    requestId:randomUUID(),invoiceId:invoice.id,refundedCashVnd:'25000',reason:'Còn nguyên hộp',
    lines:[{invoiceLineId:posted.id,quantity:1}],
  });
  expect(await balance(p)).toBe(3);
  expect(await voucher('return',returned.id)).toMatchObject([{amount:'-25000'}]);
});

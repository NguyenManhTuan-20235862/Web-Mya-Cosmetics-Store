import {resolveSeller} from '../document-seller/seller.js';
import {priceSalesDocument,salesDiscountInput} from '../../platform/sales-pricing.js';
import { availableDepositAmount, bookingDeposits } from '../cashbook/booking-deposits.js';
import { createHash,randomUUID } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { nextDocumentCode } from '../../platform/document-codes.js';
import { Problem } from '../../platform/problem.js';
import {bookingPredicate,bookingStar,type BookingAccess,type BookingFilters,type BookingSearch} from './booking-search.js';
import { bookingCustomerHistory, bookingCustomerSnapshot, lockActiveCustomer, requireCustomerAccess, type CustomerAccess, type CustomerSnapshot } from './booking-customer.js';

const lineInput = z.strictObject({
  clientLineId:z.uuid().optional(),note:z.string().trim().min(1).max(500).optional(),expectedUnitPriceVnd:z.string().regex(/^(0|[1-9][0-9]{0,17})$/u).optional(),productId: z.uuid().toLowerCase(), unitId: z.uuid().toLowerCase().optional(), quantity: z.int().positive().max(1_000_000), discount:salesDiscountInput.optional(),
});
export const bookingInput = z.strictObject({
  requestId: z.uuid().toLowerCase(), sellerId:z.uuid().optional(), note: z.string().trim().max(500).default(''),
  documentDiscount:salesDiscountInput.optional(),priceListId:z.uuid().optional(),expectedAt:z.iso.datetime({offset:true}).optional(),customerId: z.uuid().toLowerCase().optional(), shippingAddressId: z.uuid().toLowerCase().optional(),
  lines: z.array(lineInput).min(1).max(100)
    .refine(lines=>{const ids=lines.flatMap(l=>l.clientLineId?[l.clientLineId]:[]);return new Set(ids).size===ids.length&&lines.every(l=>lines.filter(r=>r.productId===l.productId).length===1||!!l.clientLineId);},'Các dòng trùng SKU cần mã dòng riêng.'),
}).refine(input => !input.shippingAddressId || input.customerId, 'Chọn khách hàng trước khi chọn địa chỉ.');
export const bookingCancelInput = z.strictObject({ reason: z.string().trim().min(1).max(500) });
type Command = z.infer<typeof bookingInput>;
type Status = 'DRAFT' | 'OPEN' | 'CANCELLED' | 'COMPLETED' | 'MERGED' | 'FINISHED';
type Booking = { id: string; code: string; status: Status };
type BookingLine = { id:string;note:string|null;productId: string; sku: string; name: string; unitId: string; unit: string;
  quantity: number; quantityBase: number;unitFactor:number; onHand:number|null;baseUnitName:string|null;active:boolean; unitPriceVnd: string;netVnd:string };
type ListRecord = Booking & { sellerId:string|null;sellerName:string|null; createdAt: Date; bookedAt:Date;expectedAt:Date|null;priceListId:string|null;priceListName:string|null; note: string; originOrderCode: string | null; creator: string; creatorId:string; starred:boolean; totalVnd:string; paidVnd?:string; paymentMethods?:string[]; version: number; canEdit: boolean; canOpen: boolean; canCancel: boolean; canConvert: boolean;canConvertDelivery:boolean;canChangeCustomer:boolean;customerChangeReason:string|null; hasDeposit: boolean; availableDepositVnd?:string; lines: BookingLine[] };

export async function listBookings(db: Kysely<Schema>, actorId: string, canViewOthers: boolean,
  capabilities: CustomerAccess & BookingAccess & {canViewInactive?:boolean; canOpen: boolean; canCancel: boolean; canCancelOthers: boolean; canConvert?: boolean; canConvertDelivery?: boolean; canEdit?: boolean; canEditOthers?: boolean } = { canOpen: false, canCancel: false, canCancelOthers: false, canConvert: false }, query?: BookingSearch) {
  const canConvertDelivery = capabilities.canConvertDelivery ?? capabilities.canConvert ?? false;
  const limit = query ? query.pageSize + 1 : 100;
  const offset = query ? (query.page - 1) * query.pageSize : 0;
  const where=bookingPredicate(actorId,canViewOthers,capabilities,query);
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    // Recursive receipt lineage is exact without costly JIT compilation for this read-only projection.
    await sql`set local jit=off`.execute(trx);
  const result = await sql<ListRecord & { customer: CustomerSnapshot | null; identified: boolean }>`
    with visible as (
      select id, code, status, created_at,booked_at,expected_at,price_list_id,price_list_name, note, created_by, origin_order_code, customer_id, version, pricing_snapshot,seller_id,seller_name,completed_invoice_id,completed_delivery_invoice_id,finish_reason,
        ${bookingStar(actorId)} as starred, customer_snapshot ? 'shippingAddress' as shipping,
        case when ${capabilities.canViewContact ?? false} then (select jsonb_build_object('warehouseId',m.warehouse_id,'shippingVnd',m.shipping_fee_vnd::text,'recipient',m.receiver_snapshot->>'name','phone',m.receiver_snapshot->>'phone','address',m.receiver_snapshot->>'addressLine') from origin_order_mappings m where m.booking_id=b.id) end as origin_shipping,
        case when not ${capabilities.canViewCustomer ?? false} then null
          when ${capabilities.canViewContact ?? false} then customer_snapshot
          else customer_snapshot - 'primaryPhone' - 'shippingAddress' end as customer
      from bookings b
      where ${where}
      order by booked_at desc, id desc limit ${limit} offset ${offset}
    )
    select b.id, b.code, b.status, b.created_at as "createdAt",b.booked_at as "bookedAt",b.expected_at as "expectedAt",b.price_list_id as "priceListId",b.price_list_name as "priceListName",b.finish_reason as "finishReason",(select target_id from booking_merge_sources where source_id=b.id) as "mergedIntoId", b.note, b.origin_order_code as "originOrderCode", u.display_name as creator,b.created_by as "creatorId",b.starred, b.version,b.seller_id as "sellerId",b.seller_name as "sellerName",
      coalesce(sum(coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd)),0)::text as "totalVnd",
      ${capabilities.canViewPayment?sql`(select coalesce(sum(e.amount_vnd),0)::text from cashbook_cash_entries e
        where e.booking_id in(select id from booking_source_ids(b.id)) and booking_effective_id(e.booking_id)=b.id and e.entry_kind in ('DEPOSIT','DEPOSIT_REFUND')) as "paidVnd",
        array(select distinct a.kind from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id
          where e.booking_id in(select id from booking_source_ids(b.id)) and booking_effective_id(e.booking_id)=b.id and e.entry_kind='DEPOSIT' and e.amount_vnd>0 order by a.kind) as "paymentMethods",`:sql``}
      ${canConvertDelivery?sql`case when b.status='OPEN' or ${capabilities.canViewPayment??false} then (select coalesce(sum(d.amount_vnd+coalesce((select sum(r.amount_vnd) from cashbook_cash_entries r where r.refunds_id=d.id),0)
        -coalesce((select a.amount_vnd from cashbook_deposit_allocations a where a.receipt_id=d.id),0)
        -coalesce((select a.amount_vnd from cashbook_delivery_deposit_allocations a where a.receipt_id=d.id and a.released_at is null),0)),0)::text
        from cashbook_cash_entries d where d.booking_id in(select id from booking_source_ids(b.id)) and booking_effective_id(d.booking_id)=b.id and d.entry_kind='DEPOSIT') end as "availableDepositVnd",`:sql``}
      b.customer_id is not null as identified,b.customer,b.origin_shipping as "originShipping",b.pricing_snapshot->>'allocationMode'='CAPTURED' as "capturedPricing", coalesce(b.pricing_snapshot->'documentDiscount','{"kind":"AMOUNT","value":"0"}'::jsonb) as "documentDiscount",
      exists(select 1 from cashbook_cash_entries d where d.booking_id in(select id from booking_source_ids(b.id)) and booking_effective_id(d.booking_id)=b.id and d.entry_kind='DEPOSIT'
        and d.amount_vnd+coalesce((select sum(r.amount_vnd) from cashbook_cash_entries r where r.refunds_id=d.id),0)
        -coalesce((select a.amount_vnd from cashbook_deposit_allocations a where a.receipt_id=d.id),0)
        -coalesce((select a.amount_vnd from cashbook_delivery_deposit_allocations a where a.receipt_id=d.id and a.released_at is null),0)>0) as "hasDeposit",
      (b.status='OPEN' and b.origin_order_code is null and b.customer is not null and (not b.shipping or ${capabilities.canViewContact??false}) and b.customer_id is not null and (${capabilities.canViewPayment??false} or (b.created_by=${actorId} and ${capabilities.canOpen} and ${capabilities.canEdit??false} and not exists(select 1 from cashbook_cash_entries e where e.booking_id in(select id from booking_source_ids(b.id)) and e.entry_kind='DEPOSIT')))
        and not exists(select 1 from delivery_invoices d where d.booking_id=b.id)
        and not exists(select 1 from sales_pos_invoice_lines il join booking_lines bl on bl.id=il.booking_line_id where bl.booking_id=b.id)) as "canMerge",
      (b.status='OPEN' and b.origin_order_code is null and (${capabilities.canViewPayment??false} or (b.created_by=${actorId} and ${capabilities.canOpen} and ${capabilities.canEdit??false} and not exists(select 1 from cashbook_cash_entries e where e.booking_id in(select id from booking_source_ids(b.id)) and e.entry_kind='DEPOSIT')))) as "canFinish",
      (b.status in ('COMPLETED','FINISHED') and exists(select 1 from cashbook_cash_entries d where d.booking_id in(select id from booking_source_ids(b.id)) and d.entry_kind='DEPOSIT' and d.amount_vnd+coalesce((select sum(r.amount_vnd) from cashbook_cash_entries r where r.refunds_id=d.id),0)-coalesce((select amount_vnd from cashbook_deposit_allocations where receipt_id=d.id),0)-coalesce((select amount_vnd from cashbook_delivery_deposit_allocations where receipt_id=d.id and released_at is null),0)>0)) as "hasPendingDeposit",
      (${capabilities.canOpen} and b.status='DRAFT' and b.created_by=${actorId}
        and (b.customer_id is null or (b.customer is not null and (not b.shipping or ${capabilities.canViewContact ?? false})))) as "canOpen",
      (${capabilities.canEdit??false} and ${capabilities.canViewCustomer??false} and (b.created_by=${actorId} or ${capabilities.canEditOthers??false})
        and (b.customer_id is null or (b.customer is not null and (not b.shipping or ${capabilities.canViewContact??false}))) and b.status in ('DRAFT','OPEN') and b.origin_order_code is null and b.completed_invoice_id is null and b.completed_delivery_invoice_id is null
        and not (${bookingCustomerHistory(sql`b.id`)})) as "canChangeCustomer",
      case when not (${capabilities.canEdit??false} and ${capabilities.canViewCustomer??false} and (b.created_by=${actorId} or ${capabilities.canEditOthers??false})
        and (b.customer_id is null or (b.customer is not null and (not b.shipping or ${capabilities.canViewContact??false})))) then 'Không có quyền đổi khách của phiếu này.'
        when b.origin_order_code is not null then 'Không đổi khách của đơn website.'
        when b.status not in ('DRAFT','OPEN') then 'Phiếu không còn mở để đổi khách.'
        when b.completed_invoice_id is not null or b.completed_delivery_invoice_id is not null
          or (${bookingCustomerHistory(sql`b.id`)}) then 'Phiếu đã từng nhận cọc hoặc lập hóa đơn, không thể đổi khách.'
      end as "customerChangeReason",
      (${capabilities.canEdit ?? false} and b.status in ('DRAFT','OPEN') and b.origin_order_code is null
        and (b.created_by=${actorId} or ${capabilities.canEditOthers ?? false})
        and (b.customer_id is null or (b.customer is not null and (not b.shipping or ${capabilities.canViewContact ?? false})))) as "canEdit",
      (${capabilities.canCancel} and b.status in ('DRAFT','OPEN') and (b.created_by=${actorId} or ${capabilities.canCancelOthers})) as "canCancel",
      (${capabilities.canConvert ?? false} and b.status='OPEN' and b.origin_order_code is null
        and (b.customer_id is null or (b.customer is not null and not b.shipping))) as "canConvert",
      (${canConvertDelivery} and b.status='OPEN' and ((b.origin_order_code is null and b.customer_id is not null and b.customer is not null) or (b.origin_order_code is not null and b.origin_shipping is not null and (b.customer_id is null or b.customer is not null)))) as "canConvertDelivery",
      jsonb_agg(jsonb_build_object('id',l.id,'note',l.line_note,'productId', l.product_id, 'sku', l.sku_snapshot,
        'name', l.name_snapshot, 'unitId', l.unit_id, 'unit', l.unit_snapshot, 'quantity', l.quantity,
        'quantityBase', l.quantity_base,'unitFactor',l.unit_factor,'onHand',case when p.active or ${capabilities.canViewInactive??false} then coalesce(sb.on_hand,0) end,'baseUnitName',bu.name,'active',p.active, 'unitPriceVnd', l.unit_price_vnd::text,'netVnd',coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd)::text, 'allocatedDiscountVnd',coalesce((select x->>'allocatedDiscountVnd' from jsonb_array_elements(b.pricing_snapshot->'lines') x where x->>'lineId' in (l.id::text,l.product_id::text) order by (x->>'lineId'=l.id::text) desc limit 1),'0'),'discount',coalesce((select x->'discount' from jsonb_array_elements(b.pricing_snapshot->'lines') x where x->>'lineId' in (l.id::text,l.product_id::text) order by (x->>'lineId'=l.id::text) desc limit 1),'{"kind":"AMOUNT","value":"0"}'::jsonb)) order by l.position) as lines
    from visible b join booking_lines l on l.booking_id = b.id join users u on u.id=b.created_by
    join products p on p.id=l.product_id left join units bu on bu.id=p.base_unit_id
    left join stock_balances sb on sb.product_id=p.id and sb.warehouse_id=(select id from warehouses where active)
    group by b.id,b.code,b.status,b.created_at,b.booked_at,b.expected_at,b.price_list_id,b.price_list_name,b.note,b.created_by,b.origin_order_code,b.customer_id,b.customer,b.shipping,b.origin_shipping,u.display_name,b.version,b.pricing_snapshot,b.seller_id,b.seller_name,b.starred,b.completed_invoice_id,b.completed_delivery_invoice_id,b.finish_reason
    order by b.booked_at desc,b.id desc
  `.execute(trx);
  const totals=query?await bookingTotals(trx,actorId,canViewOthers,capabilities,query):undefined;
  const creatorOptions=query?(await sql<{id:string;name:string;active:boolean}>`
    select u.id,u.display_name as name,u.active and coalesce(e.active,true) as active
    from users u left join employees e on e.user_id=u.id
    where exists(select 1 from bookings b where b.created_by=u.id and (${canViewOthers} or b.created_by=${actorId}))
    order by u.display_name,u.id
  `.execute(trx)).rows:undefined;
  return { items: result.rows.slice(0, query?.pageSize ?? 100).map(({ identified, customer, ...item }) =>
    identified && !customer ? item : { ...item, customer }),
  ...(query && { page: query.page, pageSize: query.pageSize, hasNext: result.rows.length > query.pageSize, ...totals,creatorOptions }) };
  });
}

async function bookingTotals(db:Kysely<Schema>,actorId:string,canViewOthers:boolean,access:BookingAccess,query:BookingFilters){
  const {rows:[row]}=await sql<{total:number;totalVnd:string;paidVnd?:string}>`
    with matched as materialized(select b.id,b.status from bookings b where ${bookingPredicate(actorId,canViewOthers,access,query)})
    select (select count(*)::int from matched) as total,
      (select coalesce(sum(coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd)),0)::text from booking_lines l
        join matched m on m.id=l.booking_id and m.status not in ('CANCELLED','MERGED','FINISHED')) as "totalVnd"
      ${access.canViewPayment?sql`,(select coalesce(sum(e.amount_vnd),0)::text from cashbook_cash_entries e
        join matched m on m.id=booking_effective_id(e.booking_id) and m.status not in ('CANCELLED','MERGED','FINISHED') where e.entry_kind in ('DEPOSIT','DEPOSIT_REFUND')) as "paidVnd"`:sql``}
  `.execute(db);
  const {total,...totals}=row!;
  return {total,totals};
}

export async function createBooking(db: Kysely<Schema>, actorId: string, command: Command, access: CustomerAccess = {}) {
  if (command.customerId) requireCustomerAccess(access, Boolean(command.shippingAddressId));
  return db.transaction().execute(async trx => {
    const request = 'booking:' + actorId + ':' + command.requestId;
    await sql`select pg_advisory_xact_lock(hashtextextended(${request}, 0))`.execute(trx);
    const hash = createHash('sha256').update(JSON.stringify(command)).digest('hex');
    const { rows: [replay] } = await sql<Booking & { input_hash: string }>`
      select id,code,status,input_hash from bookings where created_by = ${actorId} and request_id = ${command.requestId}
    `.execute(trx);
    if (replay) {
      if (replay.input_hash !== hash) throw new Problem(409, 'BOOKING_REQUEST_CONFLICT', 'Mã gửi phiếu đã dùng cho dữ liệu khác');
      return { id: replay.id, code: replay.code, status: replay.status };
    }
    const ids = [...new Set(command.lines.map(line => line.productId))];
    const products = await trx.selectFrom('products').select(['id','sku','name','base_unit_id','active','sale_price_vnd'])
      .where('id','in',ids).orderBy('id').forUpdate().execute();
    if (products.length !== ids.length || products.some(product => !product.active)) {
      throw new Problem(422, 'BOOKING_SKU_UNAVAILABLE', 'Có SKU không tồn tại hoặc đã ngừng kinh doanh');
    }
    const units = await trx.selectFrom('product_units as pu').innerJoin('units as u','u.id','pu.unit_id')
      .select(['pu.product_id','pu.unit_id','pu.factor','pu.sale_price_vnd','u.name'])
      .where('pu.product_id','in',ids).where('pu.active','=',true).where('pu.direct_sale','=',true)
      .orderBy('pu.product_id').orderBy('pu.unit_id').forUpdate('pu').execute();
    const list=command.priceListId?await trx.selectFrom('sale_price_lists').select(['id','name']).where('id','=',command.priceListId).where('active','=',true).where('starts_at','<=',new Date()).where('ends_at','>',new Date()).forShare().executeTakeFirst():null;
    if(command.priceListId&&!list)throw new Problem(409,'BOOKING_PRICE_LIST_UNAVAILABLE','Bảng giá không còn hiệu lực.');
    const overrides=list?await trx.selectFrom('sale_price_overrides').select(['product_id','unit_id','price_vnd']).where('price_list_id','=',list.id).where('product_id','in',ids).forShare().execute():[];
    const special=new Map(overrides.map(r=>[r.product_id+'/'+r.unit_id,r.price_vnd]));
    const lines = command.lines.map(line => {
      const product = products.find(row => row.id === line.productId)!;
      const unit = units.find(row => row.product_id === product.id && row.unit_id === (line.unitId ?? product.base_unit_id));
      if (!unit) throw new Problem(422, 'BOOKING_UNIT_INVALID', 'Đơn vị đã ngừng dùng hoặc không bán trực tiếp');
      if (line.quantity > Math.floor(2_147_483_647 / unit.factor)) {
        throw new Problem(422, 'QUANTITY_OVERFLOW', 'Số lượng quy đổi vượt giới hạn');
      }
      const price = special.get(product.id+'/'+unit.unit_id) ?? unit.sale_price_vnd ?? (product.sale_price_vnd === null
        ? null : String(BigInt(product.sale_price_vnd) * BigInt(unit.factor)));
      if (price === null || price.length > 18) throw new Problem(422, 'BOOKING_PRICE_MISSING', 'SKU chưa có giá bán hợp lệ');
      if(line.expectedUnitPriceVnd!==undefined&&line.expectedUnitPriceVnd!==price)throw new Problem(409,'BOOKING_PRICE_CHANGED','Giá phiếu đã thay đổi.');
      return { line, product, unit, price,id:randomUUID() };
    });
    const customer = command.customerId ? await bookingCustomerSnapshot(trx, command.customerId, command.shippingAddressId) : null;
    const pricing=priceSalesDocument(lines.map(({line,price,id})=>({lineId:id,quantity:line.quantity,unitPriceVnd:price,discount:line.discount})),command.documentDiscount);
    const seller=await resolveSeller(trx,actorId,command.sellerId);
    const code = await nextDocumentCode(trx, 'DH');
    const { rows: [booking] } = await sql<Booking>`
      insert into bookings (code,created_by,note,request_id,input_hash,customer_id,customer_snapshot,pricing_snapshot,seller_employee_id,seller_user_id,seller_name,price_list_id,price_list_name,expected_at)
      values (${code},${actorId},${command.note},${command.requestId},${hash},${customer?.id ?? null},
        ${customer ? JSON.stringify(customer) : null}::jsonb,${JSON.stringify(pricing)}::jsonb,${seller.employeeId},${seller.userId},${seller.name},${list?.id??null},${list?.name??null},${command.expectedAt?new Date(command.expectedAt):null}) returning id,code,status
    `.execute(trx);
    if (!booking) throw new Error('Booking insert did not return a row');
    const values = lines.map(({ line, product, unit, price,id }, position) => sql`(${id},${booking.id}, ${product.id}, ${unit.unit_id},
      ${position},${product.sku},${product.name},${unit.name},${line.quantity},${unit.factor},${price},${pricing.lines[position]!.netVnd},${line.note??null})`);
    await sql`insert into booking_lines (id,booking_id,product_id,unit_id,position,sku_snapshot,name_snapshot,unit_snapshot,quantity,unit_factor,unit_price_vnd,net_vnd,line_note)
      values ${sql.join(values)}`.execute(trx);
    const used = lines.map(({ product, unit }) => sql`(${product.id}::uuid,${unit.unit_id}::uuid)`);
    await sql`update product_units set used = true where (product_id,unit_id) in (${sql.join(used)}) and not used`.execute(trx);
    await trx.insertInto('audit_logs').values({ actor_id: actorId, action: 'booking.draft', entity_id: booking.id,
      details: JSON.stringify({ lineCount: lines.length }) }).execute();
    return booking;
  });
}

export async function openBooking(db: Kysely<Schema>, actorId: string, id: string, canViewOthers: boolean, access: CustomerAccess = {}) {
  return db.transaction().execute(async trx => {
    const { rows: [current] } = await sql<Booking & { created_by: string; customer_id: string | null; shipping: boolean | null }>`
      select id,code,status,created_by,customer_id,customer_snapshot ? 'shippingAddress' as shipping from bookings where id=${id} for update
    `.execute(trx);
    if (!current || (!canViewOthers && current.created_by !== actorId)) {
      throw new Problem(404, 'BOOKING_NOT_FOUND', 'Không tìm thấy phiếu đặt');
    }
    if (current.created_by !== actorId) throw new Problem(403, 'FORBIDDEN', 'Bạn không có quyền mở phiếu đặt của người khác');
    if (current.customer_id) requireCustomerAccess(access, Boolean(current.shipping));
    if (current.status === 'OPEN') return { id, code: current.code, status: current.status };
    if (current.status === 'COMPLETED') throw new Problem(409, 'BOOKING_COMPLETED', 'Phiếu đặt đã lập hóa đơn');
    if (current.status !== 'DRAFT') throw new Problem(409, 'BOOKING_CANCELLED', 'Phiếu đặt đã hủy');
    if (current.customer_id) await lockActiveCustomer(trx, current.customer_id, false);
    const lines = await sql<{ product_id: string; unit_id: string; unit_factor: number }>`
      select product_id,unit_id,unit_factor from booking_lines where booking_id=${id}
    `.execute(trx);
    const ids = [...new Set(lines.rows.map(line => line.product_id))];
    const products = await trx.selectFrom('products').select(['id','active'])
      .where('id','in',ids).orderBy('id').forUpdate().execute();
    if (!products.length || products.length !== ids.length || products.some(product => !product.active)) {
      throw new Problem(409,'BOOKING_SKU_UNAVAILABLE','Có SKU đã ngừng kinh doanh');
    }
    const units = await trx.selectFrom('product_units').select(['product_id','unit_id','factor'])
      .where('product_id','in',ids).where('active','=',true).where('direct_sale','=',true)
      .orderBy('product_id').orderBy('unit_id').forUpdate().execute();
    if (lines.rows.some(line => !units.some(unit => unit.product_id === line.product_id && unit.unit_id === line.unit_id && unit.factor === line.unit_factor))) {
      throw new Problem(409, 'BOOKING_UNIT_INVALID', 'Đơn vị không còn hợp lệ');
    }
    const { rows: [opened] } = await sql<Booking>`update bookings set status='OPEN', version=version+1 where id=${id} returning id,code,status`.execute(trx);
    await trx.insertInto('audit_logs').values({ actor_id: actorId, action: 'booking.open', entity_id: id, details: '{}' }).execute();
    return opened!;
  });
}

export async function cancelBooking(db: Kysely<Schema>, actorId: string, id: string,
  input: z.infer<typeof bookingCancelInput>, canViewOthers: boolean, canCancelOthers: boolean) {
  return db.transaction().execute(async trx => {
    const { rows: [current] } = await sql<Booking & { created_by: string }>`
      select id,code,status,created_by from bookings where id=${id} for update
    `.execute(trx);
    if (!current || (!canViewOthers && current.created_by !== actorId)) {
      throw new Problem(404, 'BOOKING_NOT_FOUND', 'Không tìm thấy phiếu đặt');
    }
    if (!canCancelOthers && current.created_by !== actorId) {
      throw new Problem(403, 'FORBIDDEN', 'Bạn không có quyền hủy phiếu đặt của người khác');
    }
    if (current.status === 'COMPLETED') throw new Problem(409, 'BOOKING_COMPLETED', 'Phiếu đặt đã lập hóa đơn');
    if (current.status === 'CANCELLED') return { id, code: current.code, status: current.status };
    if (availableDepositAmount(await bookingDeposits(trx,id))>0n) {
      throw new Problem(409,'BOOKING_HAS_DEPOSIT','Phiếu còn cọc. Admin phải chọn hoàn cọc hoặc ghi lý do giữ cọc.');
    }
    const { rows: [cancelled] } = await sql<Booking>`
      update bookings set status='CANCELLED', version=version+1, cancelled_at=now(), cancelled_by=${actorId}, cancellation_reason=${input.reason}
      where id=${id} returning id,code,status
    `.execute(trx);
    await trx.insertInto('audit_logs').values({ actor_id: actorId, action: 'booking.cancel', entity_id: id, details: JSON.stringify({ before: current.status, after: 'CANCELLED' }) }).execute();
    return cancelled!;
  });
}

// Quantities are in the base unit. Never use this read as an inventory reservation.
export async function bookingDemandTotals(db: Kysely<Schema>, productIds: readonly string[]) {
  if (!productIds.length) return new Map<string, string>();
  const { rows } = await sql<{ id: string; quantity: string }>`
    select l.product_id as id,sum(l.quantity_base)::text as quantity
    from booking_lines l join bookings b on b.id=l.booking_id and b.status='OPEN'
    where l.product_id = any(${productIds}::uuid[]) group by l.product_id
  `.execute(db);
  return new Map(rows.map(({ id, quantity }) => [id, quantity] as const));
}

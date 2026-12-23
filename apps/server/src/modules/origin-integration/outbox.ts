import { z } from 'zod';
import type { Kysely, Transaction } from 'kysely';
import { sql, type Schema } from '../../platform/db.js';

const uuid=z.uuid(), name=z.string().min(1).max(200), money=z.string().regex(/^(0|[1-9][0-9]{0,17})$/u);
const catalog=z.strictObject({storeProductId:uuid,sku:name,name,baseUnitName:name,categoryId:uuid.nullable(),categoryName:name.nullable(),brandId:uuid.nullable(),brandName:name.nullable(),
  salePriceVnd:money,stockStatus:z.enum(['in','low','out','unknown']),active:z.literal(true),images:z.array(z.string().url().refine(v=>v.startsWith('https://'))).max(5)});
const tombstone=z.strictObject({storeProductId:uuid,sku:name,active:z.literal(false),deletedAt:z.iso.datetime()});
const order=z.strictObject({storeBookingId:uuid,bookingCode:name,originOrderId:z.string().regex(/^[A-Za-z0-9._:-]{1,80}$/u),
  webStatus:z.enum(['PENDING_CONFIRMATION','PREPARING','SHIPPING','DELIVERED','CANCELLED','RETURNED']),subtotalVnd:money,discountVnd:money,shippingFeeVnd:money,prepaidVnd:money,totalVnd:money,
  canCancel:z.boolean(),couponRestorable:z.boolean(),invoiceId:uuid.nullable().optional(),shipmentId:uuid.nullable().optional()});
const event=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('catalog.changed'),aggregateId:uuid,reason:z.enum(['STOCK_POSTED','PRICE_CHANGED','SELLABILITY_CHANGED','BOOKING_DEMAND_CHANGED']),projection:catalog}),
  z.strictObject({type:z.literal('catalog.tombstone'),aggregateId:uuid,reason:z.literal('SELLABILITY_CHANGED'),projection:tombstone}),
  z.strictObject({type:z.literal('order.changed'),aggregateId:uuid,clientId:uuid,reason:z.enum(['BOOKING_CREATED','BOOKING_CANCELLED','BOOKING_REOPENED','INVOICE_CREATED','INVOICE_CANCELLED','SHIPMENT_CHANGED','SALES_RETURN_POSTED']),projection:order})
]);
// A SQL hook also writes the same envelope. Re-validate at the external read boundary.
export function validateOriginEventProjection(row:{event_type:string;aggregate_id:string;client_id:string|null;reason:string;projection:unknown;version:string}){
 if(!row.projection||typeof row.projection!=='object'||Array.isArray(row.projection))throw Error('Invalid origin projection');
 const {version,...projection}=row.projection as Record<string,unknown>;
 if(version!==row.version)throw Error('Origin projection version mismatch');
 const parsed=event.parse({type:row.event_type,aggregateId:row.aggregate_id,reason:row.reason,projection,
   ...(row.event_type==='order.changed'?{clientId:row.client_id}:{})});
 if((parsed.type==='order.changed'?parsed.projection.storeBookingId:parsed.projection.storeProductId)!==row.aggregate_id)throw Error('Origin projection ID mismatch');
 return {...parsed.projection,version:row.version};
}
export type OriginEventInput=z.input<typeof event>;
export async function enqueueOriginEvent(trx:Transaction<Schema>,input:OriginEventInput) {
  const data=event.parse(input);
  const kind=data.type==='order.changed'?'order':'catalog';
  if((data.type==='order.changed'?data.projection.storeBookingId:data.projection.storeProductId)!==data.aggregateId)throw Error('Aggregate ID mismatch');
  const row=await trx.insertInto('origin_aggregate_versions').values({aggregate_kind:kind,aggregate_id:data.aggregateId,version:'1'})
    .onConflict(c=>c.columns(['aggregate_kind','aggregate_id']).doUpdateSet({version:sql`origin_aggregate_versions.version+1`})).returning('version').executeTakeFirstOrThrow();
  const result=await trx.insertInto('origin_outbox').values({aggregate_kind:kind,aggregate_id:data.aggregateId,version:row.version,
    event_type:data.type,reason:data.reason,client_id:data.type==='order.changed'?data.clientId:null,
    projection:JSON.stringify({...data.projection,version:row.version})}).returning('event_id').executeTakeFirstOrThrow();
  return {eventId:result.event_id,version:row.version};
}
// Publication is a database-only transaction, not a network delivery. A crash rolls back both
// row claims and watermark; a single locked watermark serializes contiguous committed batches.
export async function relayOriginEvents(db:Kysely<Schema>,limit=100) {
  if(!Number.isInteger(limit)||limit<1||limit>500)throw Error('Invalid relay batch size');
  return db.transaction().execute(async trx=>{
    const state=await trx.selectFrom('origin_relay_state').select('high_watermark').where('singleton','=',true).forUpdate().executeTakeFirstOrThrow();
    const rows=await trx.selectFrom('origin_outbox as o').select(['o.event_id']).where('o.sequence','is',null)
      .where(sql<boolean>`not exists(select 1 from origin_outbox earlier where earlier.aggregate_kind=o.aggregate_kind and earlier.aggregate_id=o.aggregate_id and earlier.version<o.version and earlier.sequence is null)`)
      .orderBy('occurred_at').orderBy('aggregate_kind').orderBy('aggregate_id').orderBy(sql`version`).limit(limit).forUpdate().skipLocked().execute();
    let watermark=BigInt(state.high_watermark);
    for(const row of rows) {
      watermark++;
      await trx.updateTable('origin_outbox').set({sequence:String(watermark),published_at:sql`clock_timestamp()`}).where('event_id','=',row.event_id).executeTakeFirst();
    }
    if(rows.length)await trx.updateTable('origin_relay_state').set({high_watermark:String(watermark)}).where('singleton','=',true).execute();
    return rows.length;
  });
}
export async function getOriginSettings(db:Kysely<Schema>) {
  const row=await db.selectFrom('origin_integration_settings as s').leftJoin('warehouses as w',j=>j.onRef('w.id','=','s.warehouse_id').on('w.active','=',true))
    .select(['w.id as warehouseId','s.low_stock_threshold as lowStockThreshold','s.version','s.enabled']).where('s.singleton','=',true).executeTakeFirstOrThrow();
  return row;
}

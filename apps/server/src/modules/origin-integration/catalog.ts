import {createHash} from 'node:crypto';
import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {getOriginSettings} from './outbox.js';
import {issueOriginCursor,readOriginCursor,resync} from './cursors.js';
const uuid=z.uuid().toLowerCase(),money=z.string().regex(/^(0|[1-9][0-9]{0,17})$/u);
export const catalogPageInput=z.strictObject({cursor:z.string().min(1).max(2048).optional(),limit:z.coerce.number().int().min(1).max(500).default(500)});
export const checkoutInput=z.strictObject({lines:z.array(z.strictObject({storeProductId:uuid,sku:z.string().min(1).max(200),quantity:z.number().int().min(1).max(2147483647),expectedUnitPriceVnd:money})).min(1).max(100)});
type StockStatus='in'|'low'|'out'|'unknown';
export type CatalogItem={storeProductId:string;sku:string;name:string;baseUnitName:string;categoryId:string|null;categoryName:string|null;brandId:string|null;brandName:string|null;salePriceVnd:string;stockStatus:StockStatus;active:true;version:string;images:string[]};
export type CatalogTombstone={storeProductId:string;sku:string;active:false;deletedAt:string;version:string};
export type CatalogProjection=CatalogItem|CatalogTombstone;
export function catalogProjectionHash(item:CatalogProjection){return createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.entries(item).sort(([a],[b])=>a<b?-1:a>b?1:0)))).digest('hex');}
export async function readOriginCatalogProjection(db:Kysely<Schema>,productIds?:readonly string[]){
 const {rows}=await sql<{projection:CatalogItem}>`select f.projection||jsonb_build_object('version',coalesce(v.version,0)::text) projection from origin_catalog_facts f left join origin_aggregate_versions v on v.aggregate_kind='catalog' and v.aggregate_id=f.id where f.eligible and (${productIds===undefined} or f.id=any(${productIds??[]}::uuid[])) order by f.id`.execute(db);return rows.map(r=>r.projection);
}
export async function readCatalogAvailability(db:Kysely<Schema>,ids:readonly string[],warehouseId?:string|null,threshold?:number){
 // Configured warehouse and threshold are read by the canonical view; callers may assert their locked settings revision separately.
 const settings=await getOriginSettings(db);if(warehouseId!==undefined&&warehouseId!==settings.warehouseId||threshold!==undefined&&threshold!==settings.lowStockThreshold)throw new Problem(503,'STORE_UNAVAILABLE','Catalog settings changed');
 const {rows}=await sql<{productId:string;sku:string;eligible:boolean;availableBase:string|null;priceVnd:string|null;stockStatus:StockStatus}>`select id as "productId",sku,eligible,available_base::text as "availableBase",sale_price_vnd::text as "priceVnd",stock_status as "stockStatus" from origin_catalog_facts where id=any(${ids}::uuid[])`.execute(db);return new Map(rows.map(r=>[r.productId,r]));
}
export async function validateOriginCheckout(db:Kysely<Schema>,input:z.infer<typeof checkoutInput>){
 const combined=new Map<string,typeof input.lines[number]>();
 for(const line of input.lines){const old=combined.get(line.storeProductId);if(old&&old.expectedUnitPriceVnd!==line.expectedUnitPriceVnd)throw new Problem(400,'INVALID_REQUEST','Conflicting expected prices for same product');const quantity=(old?.quantity??0)+line.quantity;if(quantity>2147483647)throw new Problem(422,'AMOUNT_INVALID','Quantity limit exceeded');combined.set(line.storeProductId,{...line,quantity});}
 return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
  const settings=await getOriginSettings(trx);if(!settings.enabled)throw new Problem(503,'STORE_UNAVAILABLE','Origin integration is disabled');const found=await readCatalogAvailability(trx,[...combined.keys()],settings.warehouseId,settings.lowStockThreshold);
  return {lines:[...combined.values()].map(line=>{const item=found.get(line.storeProductId);let reason:string|null=null;
   if(!item)reason='SKU_NOT_FOUND';else if(!item.eligible)reason='SKU_NOT_SELLABLE';else if(item.availableBase===null)reason='STORE_UNAVAILABLE';else if(item.priceVnd!==line.expectedUnitPriceVnd)reason='PRICE_CHANGED';else if(BigInt(item.availableBase)<BigInt(line.quantity))reason='STOCK_INSUFFICIENT';
   return {storeProductId:line.storeProductId,sku:item?.sku??line.sku,requestedQuantity:line.quantity,eligible:reason===null,stockStatus:item?.eligible?item.stockStatus:'unknown',priceVnd:item?.eligible?item.priceVnd:null,reason};})};
 });
}
const watermark=async(db:Kysely<Schema>)=>(await db.selectFrom('origin_relay_state').select('high_watermark').where('singleton','=',true).executeTakeFirstOrThrow()).high_watermark;
/** Delete expired read-only cache state only; never delete published events, versions, mappings or order history. Safe for the worker or a page transaction. */
export async function cleanExpiredOriginCatalog(db:Kysely<Schema>){
 await sql`delete from origin_catalog_snapshots where expires_at<=clock_timestamp()`.execute(db);
 await sql`delete from origin_read_cursors where expires_at<=clock_timestamp()`.execute(db);
}
export async function originCatalogPage(db:Kysely<Schema>,clientId:string,input:z.infer<typeof catalogPageInput>,replaySnapshot?:string){
 return db.transaction().setIsolationLevel('repeatable read').execute(async trx=>{
  const settings=await getOriginSettings(trx);if(!settings.enabled)throw new Problem(503,'STORE_UNAVAILABLE','Origin integration is disabled');let snapshotId:string,lastId:string|null=null,mark:string,limit=input.limit;
  if(input.cursor){const c=await readOriginCursor(trx,input.cursor,clientId,'snapshot',settings.version);snapshotId=c.snapshotId!;lastId=c.lastId??null;mark=c.position;limit=c.limit;}
  else if(replaySnapshot&&/^[0-9a-f-]{36}$/u.test(replaySnapshot)){
   const {rows:[old]}=await sql<{id:string;mark:string}>`select id,watermark::text mark from origin_catalog_snapshots where id=${replaySnapshot} and client_id=${clientId} and settings_version=${settings.version} and expires_at>clock_timestamp()`.execute(trx);
   if(!old)throw resync();snapshotId=old.id;mark=old.mark;
  } else {
   await cleanExpiredOriginCatalog(trx);
   mark=await watermark(trx);const {rows:[s]}=await sql<{id:string}>`insert into origin_catalog_snapshots(client_id,settings_version,watermark,expires_at) values(${clientId},${settings.version},${mark},clock_timestamp()+interval '10 minutes') returning id`.execute(trx);snapshotId=s!.id;
   const {rows:[n]}=await sql<{n:string}>`select count(*)::text n from origin_catalog_snapshots where client_id=${clientId} and expires_at>clock_timestamp()`.execute(trx);if(Number(n!.n)>10)throw new Problem(429,'RATE_LIMITED','Too many active catalog snapshots');
   await sql`insert into origin_catalog_snapshot_items(snapshot_id,product_id,projection) select ${snapshotId},f.id,f.projection||jsonb_build_object('version',coalesce(v.version,0)::text) from origin_catalog_facts f left join origin_aggregate_versions v on v.aggregate_kind='catalog' and v.aggregate_id=f.id where f.eligible limit 100001`.execute(trx);
   const {rows:[count]}=await sql<{n:string}>`select count(*)::text n from origin_catalog_snapshot_items where snapshot_id=${snapshotId}`.execute(trx);if(Number(count!.n)>100000)throw new Problem(503,'STORE_UNAVAILABLE','Catalog exceeds supported snapshot size');
  }
  const {rows:[s]}=await sql<{id:string}>`select id from origin_catalog_snapshots where id=${snapshotId} and client_id=${clientId} and settings_version=${settings.version} and expires_at>clock_timestamp()`.execute(trx);if(!s)throw resync();
  const {rows}=await sql<{product_id:string;projection:CatalogItem}>`select product_id,projection from origin_catalog_snapshot_items where snapshot_id=${snapshotId} and (${lastId}::uuid is null or product_id>${lastId}::uuid) order by product_id limit ${limit+1}`.execute(trx);
  const hasMore=rows.length>limit,items=rows.slice(0,limit).map(r=>r.projection);const common={clientId,settingsVersion:settings.version,position:mark,limit};
  const nextCursor=hasMore?await issueOriginCursor(trx,{...common,kind:'snapshot',snapshotId,lastId:rows[limit-1]!.product_id}):null;
  const deltaCursor=hasMore?null:await issueOriginCursor(trx,{...common,kind:'catalog'});
  const eventCursor=hasMore?null:await issueOriginCursor(trx,{...common,kind:'events',limit:500});
  return {page:{items,nextCursor,deltaCursor,eventCursor,hasMore,snapshotWatermark:mark},snapshotId};
 });
}
export async function originCatalogChanges(db:Kysely<Schema>,clientId:string,input:z.infer<typeof catalogPageInput>){
 if(!input.cursor)throw resync();
 return db.transaction().setIsolationLevel('repeatable read').execute(async trx=>{
  const settings=await getOriginSettings(trx);if(!settings.enabled)throw new Problem(503,'STORE_UNAVAILABLE','Origin integration is disabled');const c=await readOriginCursor(trx,input.cursor!,clientId,'catalog',settings.version),published=await watermark(trx),high=c.upper??published;
  const {rows:[floor]}=await sql<{oldest:string|null}>`select min(sequence)::text oldest from origin_outbox where sequence is not null`.execute(trx);
  if(BigInt(high)>BigInt(published)||BigInt(c.position)>BigInt(high)||BigInt(c.position)<(floor?.oldest?BigInt(floor.oldest)-1n:BigInt(published)))throw resync();
  const {rows}=await sql<{sequence:string;projection:CatalogProjection}>`select sequence::text,projection from origin_outbox where aggregate_kind='catalog' and sequence>${c.position} and sequence<=${high} order by sequence limit ${c.limit+1}`.execute(trx);
  const hasMore=rows.length>c.limit,items=rows.slice(0,c.limit).map(r=>r.projection),position=hasMore?rows[c.limit-1]!.sequence:high;
  const nextCursor=await issueOriginCursor(trx,{clientId,settingsVersion:settings.version,kind:'catalog',position,upper:hasMore?high:null,limit:c.limit});
  return {items,nextCursor,hasMore,highWatermark:high};
 });
}

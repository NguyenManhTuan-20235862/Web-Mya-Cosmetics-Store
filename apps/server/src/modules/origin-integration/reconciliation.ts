import {createHash} from 'node:crypto';
import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {catalogProjectionHash,readOriginCatalogProjection} from './catalog.js';
import {getOriginSettings} from './outbox.js';

const maxItems=100000,ttlMs=30*60*1000;
const missing=()=>new Problem(410,'RESYNC_REQUIRED','Reconciliation snapshot expired or unavailable');
const unavailable=()=>new Problem(503,'STORE_UNAVAILABLE','Reconciliation source unavailable');
const id=z.uuid(),version=z.string().regex(/^(0|[1-9][0-9]{0,18})$/u),money=z.string().regex(/^(0|[1-9][0-9]{0,17})$/u);
const hash=z.string().regex(/^[a-f0-9]{64}$/u);
const catalogManifest=z.strictObject({kind:z.literal('catalog'),storeProductId:id,version,salePriceVnd:money.nullable(),stockStatus:z.enum(['in','low','out','unknown']),active:z.boolean(),hash});
const orderManifest=z.strictObject({kind:z.literal('order'),originOrderId:z.string().regex(/^[A-Za-z0-9._:-]{1,80}$/u),version,
 webStatus:z.enum(['PENDING_CONFIRMATION','PREPARING','SHIPPING','DELIVERED','CANCELLED','RETURNED']),totalsHash:hash});
const manifest=z.discriminatedUnion('kind',[catalogManifest,orderManifest]);
type Manifest=z.infer<typeof manifest>;
const orderTotals=z.object({subtotalVnd:money,discountVnd:money,shippingFeeVnd:money,prepaidVnd:money,totalVnd:money});
export function originOrderTotalsHash(value:unknown){
 const {subtotalVnd,discountVnd,shippingFeeVnd,prepaidVnd,totalVnd}=orderTotals.parse(value);
 return createHash('sha256').update(JSON.stringify({subtotalVnd,discountVnd,shippingFeeVnd,prepaidVnd,totalVnd}),'utf8').digest('hex');
}
export const originReconciliationQuery=z.strictObject({cursor:z.string().min(1).max(2048).optional(),limit:z.coerce.number().int().min(1).max(500).default(500)});
const diagnosticsSchema=z.strictObject({warehouseUnavailable:z.boolean(),unmappedActive:z.number().int().nonnegative(),
 missingMappedCatalog:z.number().int().nonnegative(),missingOrderProjection:z.number().int().nonnegative(),
 pendingEvents:z.number().int().nonnegative(),laggedEvents:z.number().int().nonnegative()});
type Diagnostics=z.infer<typeof diagnosticsSchema>;
type Run={id:string;clientId:string;runDay:string|null;capturedAt:Date;expiresAt:Date|null;watermark:string;itemCount:number;diagnostics:Diagnostics};
const selectRun=sql`id,client_id as "clientId",run_day::text as "runDay",captured_at as "capturedAt",expires_at as "expiresAt",watermark::text,item_count as "itemCount",diagnostics`;
type DB=Transaction<Schema>;

export function latestReconciliationDay(at:Date){
 // 02:00 VN = 19:00 UTC previous day; subtract two hours from the VN clock.
 return new Date(at.getTime()+5*3600000).toISOString().slice(0,10);
}
async function activeClient(trx:DB,clientId:string){
 const settings=await getOriginSettings(trx);
 const client=await trx.selectFrom('origin_integration_clients').select('id').where('id','=',clientId).where('enabled','=',true).executeTakeFirst();
 if(!client||!settings.enabled)throw unavailable();
 return settings;
}
async function capture(trx:DB,clientId:string,at:Date,day:string|null):Promise<Run>{
 const settings=await activeClient(trx,clientId);
 const state=await trx.selectFrom('origin_relay_state').select('high_watermark').where('singleton','=',true).executeTakeFirstOrThrow();
 const {rows:[counts]}=await sql<{pending:number;lagged:number}>`select count(*)::int pending,count(*) filter(where occurred_at<${new Date(+at-60000)})::int lagged from origin_outbox
   where sequence is null and (client_id is null or client_id=${clientId})`.execute(trx);
 const diagnostics:Diagnostics={warehouseUnavailable:!settings.warehouseId,unmappedActive:0,missingMappedCatalog:0,missingOrderProjection:0,pendingEvents:counts!.pending,laggedEvents:counts!.lagged};
 const items:Manifest[]=[];
 const {rows:mappings}=await sql<{id:string}>`select store_product_id as id from origin_product_mappings limit ${maxItems+1}`.execute(trx);
 if(mappings.length>maxItems)throw unavailable();
 const mapped=new Set(mappings.map(x=>x.id)),known=new Set<string>();
 if(settings.warehouseId){
  const {rows:[count]}=await sql<{n:number}>`select count(*)::int n from (select id from origin_catalog_facts where eligible limit ${maxItems+1}) x`.execute(trx);
  if(count!.n>maxItems)throw unavailable();
  const projections=await readOriginCatalogProjection(trx);
  for(const item of projections){
   known.add(item.storeProductId);
   if(!mapped.has(item.storeProductId))diagnostics.unmappedActive++;
   items.push(catalogManifest.parse({kind:'catalog',storeProductId:item.storeProductId,version:item.version,salePriceVnd:item.salePriceVnd,
     stockStatus:item.stockStatus,active:true,hash:catalogProjectionHash(item)}));
  }
  const {rows:tombstones}=await sql<{projection:Parameters<typeof catalogProjectionHash>[0];id:string;version:string}>`
   select o.projection,o.aggregate_id as id,o.version::text from origin_outbox o
   join origin_aggregate_versions v on v.aggregate_kind='catalog' and v.aggregate_id=o.aggregate_id and v.version=o.version
   where o.event_type='catalog.tombstone' limit ${maxItems+1}`.execute(trx);
  if(tombstones.length>maxItems)throw unavailable();
  for(const row of tombstones){
   if(known.has(row.id))continue;
   known.add(row.id);
   items.push(catalogManifest.parse({kind:'catalog',storeProductId:row.id,version:row.version,salePriceVnd:null,stockStatus:'unknown',active:false,
    hash:catalogProjectionHash({storeProductId:row.id,sku:row.projection.sku,active:false,deletedAt:z.iso.datetime().parse('deletedAt' in row.projection?row.projection.deletedAt:null),version:row.version})}));
  }
  diagnostics.missingMappedCatalog=[...mapped].filter(k=>!known.has(k)).length;
 }
 const {rows:orders}=await sql<{originOrderId:string;version:string|null;projection:unknown}>`
  select m.origin_order_id as "originOrderId",v.version::text,origin_order_projection(m.booking_id) projection
  from origin_order_mappings m left join origin_aggregate_versions v on v.aggregate_kind='order' and v.aggregate_id=m.booking_id
  where m.client_id=${clientId} order by m.origin_order_id limit ${maxItems+1}`.execute(trx);
 if(orders.length>maxItems)throw unavailable();
 for(const row of orders){
  if(!row.projection||!row.version){diagnostics.missingOrderProjection++;continue;}
  const projection=z.object({originOrderId:z.string(),webStatus:orderManifest.shape.webStatus}).parse(row.projection);
  if(projection.originOrderId!==row.originOrderId){diagnostics.missingOrderProjection++;continue;}
  items.push(orderManifest.parse({kind:'order',originOrderId:row.originOrderId,version:row.version,webStatus:projection.webStatus,totalsHash:originOrderTotalsHash(row.projection)}));
 }
 if(items.length>maxItems)throw unavailable();
 items.sort((a,b)=>a.kind.localeCompare(b.kind)||(a.kind==='catalog'?a.storeProductId:a.originOrderId).localeCompare(b.kind==='catalog'?b.storeProductId:b.originOrderId,'en'));
 const expiresAt=day===null?new Date(+at+ttlMs):null;
 const {rows:[run]}=await sql<Run>`insert into origin_reconciliation_runs(client_id,kind,run_day,captured_at,expires_at,watermark,settings_version,item_count,diagnostics)
  values(${clientId},${day?'NIGHTLY':'ON_DEMAND'},${day}::date,${at},${expiresAt},${state.high_watermark},${settings.version},${items.length},${JSON.stringify(diagnostics)}::jsonb)
  returning ${selectRun}`.execute(trx);
 for(let i=0;i<items.length;i+=500){
  const chunk=items.slice(i,i+500);
  await sql`insert into origin_reconciliation_items(run_id,ordinal,manifest)
    select ${run!.id},(x.ordinal+${i})::int,x.item from jsonb_array_elements(${JSON.stringify(chunk)}::jsonb) with ordinality x(item,ordinal)`.execute(trx);
 }
 return run!;
}

export async function readOriginReconciliation(db:Kysely<Schema>,clientId:string,input:z.infer<typeof originReconciliationQuery>,at=new Date()){
 return db.transaction().setIsolationLevel('repeatable read').execute(async trx=>{
  await sql`set local statement_timeout='12s'`.execute(trx);
  const settings=await activeClient(trx,clientId);
  if(!settings.warehouseId)throw unavailable();
  let run:Run,offset=0;
  if(input.cursor){
   if(!id.safeParse(input.cursor).success)throw missing();
   const {rows:[cursor]}=await sql<{runId:string;ordinal:number}>`select r.id as "runId",i.ordinal
    from origin_reconciliation_items i join origin_reconciliation_runs r on r.id=i.run_id
    where i.cursor=${input.cursor} and r.client_id=${clientId} and r.kind='ON_DEMAND' and r.settings_version=${settings.version} and r.expires_at>${at}`.execute(trx);
   if(!cursor)throw missing();
   const {rows:[saved]}=await sql<Run>`select ${selectRun} from origin_reconciliation_runs where id=${cursor.runId}`.execute(trx);
   run=saved!;offset=cursor.ordinal;
  }else{
   // Serialize per-client concurrent first pages. Limit live ephemeral snapshots
   // per client to prevent large repeated requests from consuming unbounded storage.
   const {rows:[lock]}=await sql<{locked:boolean}>`select pg_try_advisory_xact_lock(hashtextextended(${'origin-reconcile-snapshot:'+clientId},0)) locked`.execute(trx);
   if(!lock?.locked)throw new Problem(429,'RATE_LIMITED','Try reconciliation again shortly');
   const {rows:[live]}=await sql<{n:number}>`select count(*)::int n from origin_reconciliation_runs where client_id=${clientId} and kind='ON_DEMAND' and expires_at>${at}`.execute(trx);
   if(live!.n>=3)throw new Problem(429,'RATE_LIMITED','Too many active reconciliation snapshots');
   run=await capture(trx,clientId,at,null);
  }
  const {rows}=await sql<{cursor:string;ordinal:number;manifest:Manifest}>`select cursor,ordinal,manifest from origin_reconciliation_items
   where run_id=${run.id} and ordinal>${offset} order by ordinal limit ${input.limit}`.execute(trx);
  const last=rows.at(-1),hasMore=!!last&&last.ordinal<run.itemCount;
  return {items:rows.map(r=>manifest.parse(r.manifest)),nextCursor:hasMore?last!.cursor:null,hasMore,snapshotWatermark:run.watermark};
 });
}

export async function runOriginNightlyReconciliation(db:Kysely<Schema>,enabled:boolean,at=new Date()){
 if(!enabled)return {captured:0,expired:0};
 const settings=await getOriginSettings(db);
 if(!settings.enabled)return {captured:0,expired:0};
 // Only expired, ephemeral GET snapshots are deleted. Nightly summaries are perpetual.
 const deleted=await sql`delete from origin_reconciliation_runs where id in
   (select id from origin_reconciliation_runs where kind='ON_DEMAND' and expires_at<=${at} order by expires_at limit 10)`.execute(db);
 // Giữ vĩnh viễn báo cáo tổng của từng đêm; danh sách từng dòng chỉ giữ 30 ngày như sự kiện.
 await sql`delete from origin_reconciliation_items where run_id in (select r.id from origin_reconciliation_runs r where r.kind='NIGHTLY'
   and r.captured_at<least(${at}::timestamptz,now())-interval '30 days' and exists(select 1 from origin_reconciliation_items i where i.run_id=r.id) order by r.captured_at limit 1)`.execute(db);
 const day=latestReconciliationDay(at);
 const clients=await db.selectFrom('origin_integration_clients').select('id').where('enabled','=',true).orderBy('id').execute();
 let captured=0;
 for(const client of clients){
  const made=await db.transaction().setIsolationLevel('repeatable read').execute(async trx=>{
   await sql`set local statement_timeout='12s'`.execute(trx);
   const {rows:[lock]}=await sql<{locked:boolean}>`select pg_try_advisory_xact_lock(hashtextextended(${'origin-nightly:'+client.id+':'+day},0)) locked`.execute(trx);
   if(!lock?.locked)return false;
   const {rows:[done]}=await sql<{id:string}>`select id from origin_reconciliation_runs where client_id=${client.id} and kind='NIGHTLY' and run_day=${day}::date`.execute(trx);
   if(done)return false;
   await capture(trx,client.id,at,day);return true;
  });
  if(made)captured++;
 }
 return {captured,expired:Number(deleted.numAffectedRows??0)};
}

export async function readOriginReconciliationAdmin(db:Kysely<Schema>,enabled:boolean,at=new Date()){
 const settings=await getOriginSettings(db),day=latestReconciliationDay(at);
 const {rows}=await sql<(Run&{latest:boolean})>`select ${selectRun},run_day=${day}::date latest from origin_reconciliation_runs
  where kind='NIGHTLY' order by run_day desc,client_id limit 100`.execute(db);
 const clients=await db.selectFrom('origin_integration_clients').select('id').where('enabled','=',true).execute();
 const active=enabled&&settings.enabled;
 const awaiting=active?clients.filter(x=>!rows.some(r=>r.clientId===x.id&&r.latest)).length:0;
 const runs=rows.map(r=>({id:r.id,clientId:r.clientId,runDay:r.runDay,capturedAt:r.capturedAt.toISOString(),snapshotWatermark:r.watermark,
  itemCount:r.itemCount,diagnostics:diagnosticsSchema.parse(r.diagnostics),comparison:'NOT_REPORTED' as const}));
 const enabledIds=new Set(clients.map(c=>c.id));
 // Ánh xạ do Origin giữ và Origin tự báo hàng chưa ghép; số unmappedActive ở đây chỉ để tham khảo.
 const issues=runs.some((r,i)=>rows[i]!.latest&&enabledIds.has(r.clientId)&&(r.diagnostics.warehouseUnavailable||r.diagnostics.missingMappedCatalog>0||r.diagnostics.missingOrderProjection>0||r.diagnostics.laggedEvents>0));
 return {enabled:active,dueDay:day,awaiting,alert:active&&(awaiting>0||issues),runs};
}

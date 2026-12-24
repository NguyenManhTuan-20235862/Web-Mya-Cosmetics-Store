import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {forbidden,hasPermission,type Access} from '../identity/permissions.js';
import {posReturnSource} from '../sales/return-source.js';
import {codPending,returnedSource,deliveryFinancialProof} from '../delivery/financial-returns.js';

export const copyKind=z.enum(['BOOKING','POS_INVOICE','DELIVERY_INVOICE','POS_RETURN','DELIVERY_RETURN']);
type Kind=z.infer<typeof copyKind>;
type Actor=Access&{id:string};
type DB=Transaction<Schema>;
type Line={productId:string;unitId:string;quantity:number};
type ReturnLine=Line&{invoiceLineId:string;sourceQuantity:number;quantityRemaining:number};
const missing=()=>new Problem(404,'SALES_DOCUMENT_NOT_FOUND','Không tìm thấy chứng từ.');
const unavailable=()=>new Problem(409,'SALES_COPY_UNAVAILABLE','Hàng, đơn vị hoặc khách hàng không còn dùng được.');
const exhausted=()=>new Problem(409,'SALES_COPY_RETURN_EXHAUSTED','Hóa đơn gốc không còn số lượng có thể trả.');

async function validateNewLines(trx:DB,lines:Line[],kind:Kind){
  if(!lines.length||lines.length>100||kind==='BOOKING'&&new Set(lines.map(l=>l.productId)).size!==lines.length)throw unavailable();
  const matches=await trx.selectFrom('product_units as pu').innerJoin('products as p','p.id','pu.product_id')
    .select(['pu.product_id','pu.unit_id','pu.factor']).where('p.id','in',lines.map(l=>l.productId))
    .where('p.active','=',true).where('pu.active','=',true).where('pu.direct_sale','=',true).execute();
  if(lines.some(l=>!matches.some(m=>m.product_id===l.productId&&m.unit_id===l.unitId&&l.quantity>0&&l.quantity<=Math.floor(2147483647/m.factor)&&(kind!=='BOOKING'||l.quantity<=1000000))))throw unavailable();
}

async function newSaleSeed(trx:DB,kind:'BOOKING'|'POS_INVOICE'|'DELIVERY_INVOICE',id:string,actor:Actor){
  const names={BOOKING:['bookings','booking_lines','booking_id'],POS_INVOICE:['sales_pos_invoices','sales_pos_invoice_lines','invoice_id'],DELIVERY_INVOICE:['delivery_invoices','delivery_invoice_lines','invoice_id']} as const;
  const [header,items,fk]=names[kind];
  const scoped=kind==='BOOKING'?!hasPermission(actor,'booking.view.others'):kind==='POS_INVOICE'?!hasPermission(actor,'invoice.view.others'):false;
  const {rows:[source]}=await sql<{customerId:string|null}>`select customer_id as "customerId" from ${sql.table(header)} where id=${id} and (${!scoped} or created_by=${actor.id})`.execute(trx);
  if(!source)throw missing();
  if(source.customerId){
    if(!hasPermission(actor,'customer.view'))throw forbidden();
    if(!await trx.selectFrom('customers').select('id').where('id','=',source.customerId).where('active','=',true).executeTakeFirst())throw unavailable();
  }
  const {rows:lines}=await sql<Line>`select product_id as "productId",unit_id as "unitId",quantity from ${sql.table(items)} where ${sql.ref(fk)}=${id} order by ${kind==='BOOKING'?sql`position`:sql`id`}`.execute(trx);
  await validateNewLines(trx,lines,kind);
  // Draft seed only: current prices, money, payments, shipping and request ID are
  // intentionally absent. The actual create command performs its usual validation.
  return {kind:kind==='BOOKING'?'BOOKING':'INVOICE',status:'DRAFT' as const,sourceId:id,customerId:source.customerId,lines};
}
async function returnSeed(trx:DB,kind:'POS_RETURN'|'DELIVERY_RETURN',id:string){
  let invoiceId:string,customerId:string|null,remaining:Map<string,number>;
  if(kind==='POS_RETURN'){
    const {rows:[r]}=await sql<{invoiceId:string;customerId:string|null}>`select i.id as "invoiceId",i.customer_id as "customerId" from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id where r.id=${id}`.execute(trx);
    if(!r)throw missing();({invoiceId,customerId}=r);
    remaining=new Map((await posReturnSource(trx,invoiceId)).lines.map(l=>[l.invoiceLineId,l.quantityRemaining]));
  }else{
    const {rows:[r]}=await sql<{invoiceId:string;shipmentId:string;customerId:string|null}>`select i.id as "invoiceId",s.id as "shipmentId",i.customer_id as "customerId" from delivery_sales_returns r join shipments s on s.id=r.shipment_id join delivery_invoices i on i.id=s.invoice_id where r.id=${id}`.execute(trx);
    if(!r)throw missing();({invoiceId,customerId}=r);
    // Same verified source, including movement lineage and delivered status, as posting.
    const source=await returnedSource(trx,r.shipmentId);
    if((await deliveryFinancialProof(trx,r.shipmentId)).debt>0n)throw codPending();
    remaining=new Map(source.map(l=>[l.id,l.remaining]));
  }
  const [returns,linesTable]=kind==='POS_RETURN'?['sales_pos_return_lines','sales_pos_invoice_lines']:['delivery_sales_return_lines','delivery_invoice_lines'];
  const {rows:sourceLines}=await sql<Line&{invoiceLineId:string}>`select l.product_id as "productId",l.unit_id as "unitId",r.quantity,r.invoice_line_id as "invoiceLineId" from ${sql.table(returns)} r join ${sql.table(linesTable)} l on l.id=r.invoice_line_id where r.return_id=${id} and l.invoice_id=${invoiceId} order by r.id`.execute(trx);
  if(!sourceLines.length||sourceLines.some(l=>!remaining.has(l.invoiceLineId)))throw unavailable();
  const lines:ReturnLine[]=sourceLines.map(l=>({...l,sourceQuantity:l.quantity,quantityRemaining:remaining.get(l.invoiceLineId)!,quantity:Math.min(l.quantity,remaining.get(l.invoiceLineId)!)})).filter(l=>l.quantity>0);
  if(!lines.length)throw exhausted();
  return {kind:'RETURN' as const,status:'DRAFT' as const,sourceId:id,invoiceId,customerId,lines,
    adjusted:lines.length!==sourceLines.length||lines.some(l=>l.quantity!==l.sourceQuantity)};
}
export async function copyDraft(db:Kysely<Schema>,kind:Kind,id:string,actor:Actor){
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>
    kind==='POS_RETURN'||kind==='DELIVERY_RETURN'?returnSeed(trx,kind,id):newSaleSeed(trx,kind,id,actor));
}

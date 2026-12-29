import {createHash,randomUUID} from 'node:crypto';
import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {nextDocumentCode} from '../../platform/document-codes.js';
import {Problem} from '../../platform/problem.js';
import type {SalesPricingSnapshot} from '../../platform/sales-pricing.js';
import {captureBookingPricing,type BookingSourceLine} from './booking-pricing.js';
import {bookingDeposits,availableDepositAmount} from '../cashbook/booking-deposits.js';
import {lockActiveCustomer} from './booking-customer.js';
const uuid=z.uuid().toLowerCase(),version=z.int().min(1).max(2147483646),reason=z.string().trim().min(1).max(500);
export const mergeBookingInput=z.strictObject({requestId:uuid,primaryId:uuid,sources:z.array(z.strictObject({id:uuid,expectedVersion:version})).min(2).max(20).refine(v=>new Set(v.map(s=>s.id)).size===v.length),confirmed:z.literal(true)}).refine(v=>v.sources.some(s=>s.id===v.primaryId));
export const finishBookingInput=z.strictObject({requestId:uuid,expectedVersion:version,reason,confirmed:z.literal(true)});
type Access={admin:boolean;viewOthers:boolean;contact?:boolean};
type Header={id:string;code:string;status:string;version:number;created_by:string;customer_id:string|null;customer_snapshot:{shippingAddress?:{id:string}}|null;origin_order_code:string|null;pricing_snapshot:SalesPricingSnapshot|null;note:string;booked_at:Date;expected_at:Date|null;price_list_id:string|null;price_list_name:string|null;seller_employee_id:string|null;seller_user_id:string|null;seller_name:string|null;completed_invoice_id:string|null;completed_delivery_invoice_id:string|null};
const conflict=()=>new Problem(409,'BOOKING_MERGE_CHANGED','Phiếu đặt đã thay đổi hoặc không đủ điều kiện gộp.');
const forbidden=()=>new Problem(403,'FORBIDDEN','Không có quyền xử lý phiếu đặt có lịch sử cọc hoặc phiếu của người khác.');
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export async function mergeBookings(db:Kysely<Schema>,actor:string,input:z.infer<typeof mergeBookingInput>,access:Access){
 const sources=[...input.sources].sort((a,b)=>a.id.localeCompare(b.id)),hash=digest(['merge',input.primaryId,sources]);
 return db.transaction().execute(async trx=>{
  await sql`select pg_advisory_xact_lock(hashtextextended(${'booking:'+actor+':'+input.requestId},0))`.execute(trx);
  const {rows:[old]}=await sql<{id:string;code:string;input_hash:string}>`select id,code,input_hash from bookings where created_by=${actor} and request_id=${input.requestId}`.execute(trx);
  if(old){if(old.input_hash!==hash)throw conflict();return {id:old.id,code:old.code,status:'OPEN' as const};}
  const {rows:headers}=await sql<Header>`select id,code,status,version,created_by,customer_id,customer_snapshot,origin_order_code,pricing_snapshot,note,booked_at,expected_at,price_list_id,price_list_name,seller_employee_id,seller_user_id,seller_name,completed_invoice_id,completed_delivery_invoice_id from bookings where id=any(${sources.map(s=>s.id)}::uuid[]) order by id for update`.execute(trx);
  if(headers.length!==sources.length||headers.some(h=>h.created_by!==actor&&!access.viewOthers))throw new Problem(404,'BOOKING_NOT_FOUND','Không tìm thấy phiếu đặt.');
  if(!access.admin&&headers.some(h=>h.created_by!==actor))throw forbidden();
  const primary=headers.find(h=>h.id===input.primaryId)!;
  if(primary.customer_snapshot?.shippingAddress&&!access.contact)throw forbidden();
  if(!primary.customer_id||headers.some(h=>h.status!=='OPEN'||h.version!==sources.find(s=>s.id===h.id)!.expectedVersion||h.origin_order_code!==null||h.completed_invoice_id!==null||h.completed_delivery_invoice_id!==null||h.customer_id!==primary.customer_id||JSON.stringify(h.customer_snapshot?.shippingAddress)!==JSON.stringify(primary.customer_snapshot?.shippingAddress)))throw conflict();
  await lockActiveCustomer(trx,primary.customer_id,false);
  // A previously canceled invoice is still historical evidence: only never-converted sources may merge.
  const {rows:[used]}=await sql<{exists:boolean}>`select exists(select 1 from delivery_invoices where booking_id=any(${sources.map(s=>s.id)}::uuid[]) union all select 1 from sales_pos_invoice_lines il join booking_lines l on l.id=il.booking_line_id where l.booking_id=any(${sources.map(s=>s.id)}::uuid[])) as "exists"`.execute(trx);
  if(used?.exists)throw conflict();
  const deposits=(await Promise.all(headers.map(h=>bookingDeposits(trx,h.id)))).flat();
  if(!access.admin&&deposits.length)throw forbidden();
  if(deposits.some(r=>BigInt(r.availableVnd)<0n)||new Set(deposits.filter(r=>BigInt(r.availableVnd)>0n).map(r=>r.accountId)).size>1)throw new Problem(409,'BOOKING_DEPOSIT_ACCOUNT','Các phiếu còn cọc phải cùng quỹ, không chuyển tiền giữa quỹ.');
  const {rows:lines}=await sql<(BookingSourceLine&{bookingId:string;sku:string;name:string;unitId:string;unitName:string;factor:number;note:string|null;position:number})>`select id as "bookingLineId",booking_id as "bookingId",product_id as "productId",quantity,unit_price_vnd::text as "unitPriceVnd",net_vnd::text as "netVnd",sku_snapshot sku,name_snapshot name,unit_id as "unitId",unit_snapshot as "unitName",unit_factor factor,line_note note,position from booking_lines where booking_id=any(${sources.map(s=>s.id)}::uuid[]) order by booking_id,position for share`.execute(trx);
  if(!lines.length||lines.length>100)throw new Problem(422,'BOOKING_MERGE_LIMIT','Phiếu gộp tối đa 100 dòng.');
  // Preserve the lock/idempotency ordering above; only the persisted presentation order changes.
  // Primary first, then the order staff sees in the booking list: booked date, then code.
  const others=headers.filter(h=>h.id!==primary.id).sort((a,b)=>a.booked_at.getTime()-b.booked_at.getTime()||a.code.localeCompare(b.code,'en',{numeric:true}));
  const orderedLines=[primary,...others].flatMap(h=>lines.filter(l=>l.bookingId===h.id));
  const mapped=orderedLines.map(source=>({source,lineId:randomUUID(),quantity:source.quantity,pricing:headers.find(h=>h.id===source.bookingId)!.pricing_snapshot}));
  const pricing=captureBookingPricing(mapped),oldTotal=lines.reduce((n,l)=>n+BigInt(l.netVnd??String(BigInt(l.quantity)*BigInt(l.unitPriceVnd))),0n);
  if(BigInt(pricing.payableVnd)!==oldTotal||availableDepositAmount(deposits)>oldTotal)throw conflict();
  const id=randomUUID(),code=await nextDocumentCode(trx,'DH'),at=new Date(),sameList=headers.every(h=>h.price_list_id===primary.price_list_id&&h.price_list_name===primary.price_list_name);
  await sql`insert into bookings(id,code,status,created_by,note,request_id,input_hash,customer_id,customer_snapshot,pricing_snapshot,seller_employee_id,seller_user_id,seller_name,price_list_id,price_list_name,expected_at,booked_at)
    values(${id},${code},'OPEN',${actor},${primary.note},${input.requestId},${hash},${primary.customer_id},${JSON.stringify(primary.customer_snapshot)}::jsonb,${JSON.stringify(pricing)}::jsonb,${primary.seller_employee_id},${primary.seller_user_id},${primary.seller_name},${sameList?primary.price_list_id:null},${sameList?primary.price_list_name:'Nhiều bảng giá'},${primary.expected_at},${primary.booked_at})`.execute(trx);
  for(const [position,l] of mapped.entries()){
    const r=l.source;await sql`insert into booking_lines(id,booking_id,product_id,unit_id,position,sku_snapshot,name_snapshot,unit_snapshot,quantity,unit_factor,unit_price_vnd,net_vnd,line_note)
      values(${l.lineId},${id},${r.productId},${r.unitId},${position},${r.sku},${r.name},${r.unitName},${r.quantity},${r.factor},${r.unitPriceVnd},${pricing.lines[position]!.netVnd},${r.note})`.execute(trx);
    await sql`insert into booking_merge_line_sources(new_line_id,original_line_id) values(${l.lineId},${r.bookingLineId})`.execute(trx);
  }
  for(const h of headers){await sql`update bookings set status='MERGED',version=version+1 where id=${h.id}`.execute(trx);await sql`insert into booking_merge_sources(source_id,target_id,actor_id,merged_at) values(${h.id},${id},${actor},${at})`.execute(trx);}
  for(const h of headers)await sql`select capture_print_snapshot('BOOKING',${h.id})`.execute(trx);
  await sql`select capture_print_snapshot('BOOKING',${id})`.execute(trx);
  await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:id,action:'booking.merged',details:JSON.stringify({sources:headers.map(h=>({id:h.id,code:h.code,version:h.version})),primaryId:primary.id,totalVnd:pricing.payableVnd,depositVnd:String(availableDepositAmount(deposits)),lineCount:lines.length})}).execute();
  return {id,code,status:'OPEN' as const};
 });
}
export async function finishBooking(db:Kysely<Schema>,actor:string,id:string,input:z.infer<typeof finishBookingInput>,access:Access){
 const hash=digest([id,input]);return db.transaction().execute(async trx=>{
  await sql`select pg_advisory_xact_lock(hashtextextended(${'booking-finish:'+actor+':'+input.requestId},0))`.execute(trx);
  const {rows:[old]}=await sql<{input_hash:string;result:{id:string;status:string;version:number}}>`select input_hash,result from booking_finish_requests where actor_id=${actor} and request_id=${input.requestId}`.execute(trx);
  if(old){if(old.input_hash!==hash)throw conflict();return old.result;}
  const {rows:[h]}=await sql<Header>`select id,code,status,version,created_by,origin_order_code,completed_invoice_id,completed_delivery_invoice_id from bookings where id=${id} for update`.execute(trx);
  if(!h||h.created_by!==actor&&!access.viewOthers)throw new Problem(404,'BOOKING_NOT_FOUND','Không tìm thấy phiếu đặt.');
  if(!access.admin&&h.created_by!==actor)throw forbidden();
  if(h.status!=='OPEN'||h.version!==input.expectedVersion||h.origin_order_code!==null||h.completed_invoice_id||h.completed_delivery_invoice_id)throw new Problem(409,'BOOKING_FINISH_SCOPE','Chỉ kết thúc phiếu thủ công đang mở chưa lập hóa đơn.');
  const deposits=await bookingDeposits(trx,id);if(!access.admin&&deposits.length)throw forbidden();
  await sql`update bookings set status='FINISHED',finished_at=now(),finished_by=${actor},finish_reason=${input.reason},version=version+1 where id=${id}`.execute(trx);
  const result={id,status:'FINISHED',version:h.version+1};
  await sql`insert into booking_finish_requests(booking_id,actor_id,request_id,input_hash,result) values(${id},${actor},${input.requestId},${hash},${JSON.stringify(result)}::jsonb)`.execute(trx);
  await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:id,action:'booking.finished',details:JSON.stringify({reason:input.reason,remainingDepositVnd:String(availableDepositAmount(deposits)),version:result.version})}).execute();
  return result;
 });
}

export const bookingDateInput=z.strictObject({requestId:uuid,expectedVersion:version,bookedDate:z.iso.date().refine(v=>v>='2000-01-01'),confirmed:z.literal(true)});
export async function changeBookingDate(db:Kysely<Schema>,actor:string,id:string,input:z.infer<typeof bookingDateInput>){
 if(input.bookedDate>new Date(Date.now()+7*3_600_000).toISOString().slice(0,10))throw new Problem(422,'BOOKING_DATE_INVALID','Không chọn ngày đặt trong tương lai.');
 const hash=digest(['booked-date',id,input]);return db.transaction().execute(async trx=>{
  await sql`select pg_advisory_xact_lock(hashtextextended(${'booking-finish:'+actor+':'+input.requestId},0))`.execute(trx);
  const {rows:[old]}=await sql<{input_hash:string;result:{id:string;version:number;bookedAt:string}}>`select input_hash,result from booking_finish_requests where actor_id=${actor} and request_id=${input.requestId}`.execute(trx);
  if(old){if(old.input_hash!==hash)throw conflict();return old.result;}
  const {rows:[h]}=await sql<{version:number;bookedAt:Date}>`select version,booked_at as "bookedAt" from bookings where id=${id} for update`.execute(trx);
  if(!h)throw new Problem(404,'BOOKING_NOT_FOUND','Không tìm thấy phiếu đặt.');
  if(h.version!==input.expectedVersion)throw new Problem(409,'BOOKING_VERSION_CONFLICT','Phiếu đặt đã thay đổi.');
  const {rows:[next]}=await sql<{version:number;bookedAt:Date}>`update bookings set booked_at=least(now(),(${input.bookedDate}::date+(booked_at at time zone 'Asia/Ho_Chi_Minh')::time) at time zone 'Asia/Ho_Chi_Minh'),version=version+1 where id=${id} returning booked_at as "bookedAt",version`.execute(trx);
  const result={id,version:next!.version,bookedAt:next!.bookedAt.toISOString()};await sql`insert into booking_finish_requests(booking_id,actor_id,request_id,input_hash,result) values(${id},${actor},${input.requestId},${hash},${JSON.stringify(result)}::jsonb)`.execute(trx);
  await trx.insertInto('audit_logs').values({actor_id:actor,entity_id:id,action:'booking.date_changed',details:JSON.stringify({before:h.bookedAt.toISOString(),after:result.bookedAt,version:result.version})}).execute();return result;
 });
}
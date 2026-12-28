import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {requireAdmin} from '../identity/permissions.js';
import {reportMaxRows,reportWindow,type ReportActor,type ReportInput} from './contract.js';
import {projectPartyGoods,type GroupFact} from './stage173-groups.js';

export async function readBookingReport(db:Kysely<Schema>,actor:ReportActor,input:ReportInput,at:Date){
 requireAdmin(actor);
 const {lower,upper}=reportWindow(input,at),sellers=input.sellerIds??(input.sellerId?[input.sellerId]:[]),statuses=input.bookingStatuses??['DRAFT','OPEN','COMPLETED'];
 const term=input.sku??'';
 return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
  await sql`set local statement_timeout='8s'`.execute(trx);
  const {rows}=await sql<GroupFact>`with recursive scoped(id) as (
   select id from categories where id=any(${input.categoryIds??[]}::uuid[])
   union select c.id from categories c join scoped p on p.id=c.parent_id
  ) select null as "partyId",null as "partyCode",null as "partyName",l.product_id as "productId",
    l.sku_snapshot sku,l.name_snapshot name,l.unit_id as "unitId",l.unit_snapshot unit,l.quantity::text,
    case when b.pricing_snapshot is null then (l.quantity::numeric*l.unit_price_vnd)::text
      when (select count(*) from jsonb_array_elements(b.pricing_snapshot->'lines') x where x->>'lineId'=l.product_id::text)=1 then
        (select case when x->>'merchandiseVnd' ~ '^[0-9]{1,18}$' and x->>'quantity'=l.quantity::text and x->>'unitPriceVnd'=l.unit_price_vnd::text
          and x->>'netVnd'=l.net_vnd::text then x->>'merchandiseVnd' end from jsonb_array_elements(b.pricing_snapshot->'lines') x where x->>'lineId'=l.product_id::text)
    end amount,b.created_at at,false returned
   from bookings b join booking_lines l on l.booking_id=b.id join products p on p.id=l.product_id
   where b.created_at>=${lower} and b.created_at<${upper} and b.status<>'CANCELLED' and b.status=any(${statuses}::text[])
    and (${input.customerId??null}::uuid is null or b.customer_id=${input.customerId??null}::uuid) and (${!input.customerWalkIn} or b.customer_id is null)
    and (${sellers.length===0} or b.seller_id=any(${sellers}::uuid[]))
    and (${!input.categoryIds?.length} or p.category_id in(select id from scoped))
    and (${term}='' or strpos(lower(l.sku_snapshot),lower(${term}))>0 or strpos(lower(l.name_snapshot),lower(${term}))>0)
    and (${input.expectedFrom??null}::date is null or exists(select 1 from shipments s where s.invoice_id=b.completed_delivery_invoice_id
      and s.expected_at>=${input.expectedFrom??null}::date::timestamp at time zone 'Asia/Ho_Chi_Minh'
      and s.expected_at<(${input.expectedTo??null}::date+1)::timestamp at time zone 'Asia/Ho_Chi_Minh'))
   limit ${reportMaxRows+1}`.execute(trx);
  if(rows.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ hoặc bộ lọc đặt hàng.');
  return projectPartyGoods(rows,'BOOKING');
 });
}

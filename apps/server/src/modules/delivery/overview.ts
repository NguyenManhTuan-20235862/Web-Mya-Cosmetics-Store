import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {fromDate,throughDate,type State} from './directory.js';

export const overviewQuery=z.strictObject({from:z.iso.date().optional(),to:z.iso.date().optional()})
  .refine(q=>!q.from||q.from<=(q.to??vnDay(new Date())),
    {path:['from'],message:'Từ ngày không được sau Đến ngày (mặc định là hôm nay).'});
const vnDay=(at:Date)=>new Date(at.getTime()+7*3600000).toISOString().slice(0,10);
export async function deliveryOverview(db:Kysely<Schema>,q:z.infer<typeof overviewQuery>) {
  const now=new Date(),to=q.to??vnDay(now),from=q.from??vnDay(new Date(fromDate(to).getTime()-6*86400000));
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const {rows}=await sql<{state:State;count:number;codVnd:string;shippingVnd:string}>`
      select s.state,count(*)::int as count,
        coalesce(sum(i.cod_vnd) filter(where s.state<>'CANCELLED'),0)::text as "codVnd",
        coalesce(sum(i.shipping_vnd) filter(where s.state<>'CANCELLED'),0)::text as "shippingVnd"
      from shipments s join delivery_invoices i on i.id=s.invoice_id
      where s.created_at>=${fromDate(from)} and s.created_at<${throughDate(to)} group by s.state order by s.state`.execute(trx);
    const {rows:[alerts]}=await sql<{failed:number;returnPending:number;late:number}>`
      select count(*) filter(where state in ('DELIVERY_RETRY','RETURN_PENDING','RETURNING','RETURN_RETRY'))::int as failed,
        count(*) filter(where state in ('RETURN_PENDING','RETURNING','RETURN_RETRY'))::int as "returnPending",
        count(*) filter(where state not in ('DELIVERED','RETURNED','CANCELLED') and expected_at<${now})::int as late
      from shipments`.execute(trx);
    return {from,to,asOf:now.toISOString(),rows,alerts:alerts!};
  });
}

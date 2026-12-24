import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {fromDate,throughDate,shipmentStates,stateLabel,type State} from './directory.js';
import {renderTableExport} from '../common-export/table-export.js';

export const overviewQuery=z.strictObject({from:z.iso.date().optional(),to:z.iso.date().optional()})
  .refine(q=>!q.from||q.from<=(q.to??vnDay(new Date())),
    {path:['from'],message:'Từ ngày không được sau Đến ngày (mặc định là hôm nay).'});
const vnDay=(at:Date)=>new Date(at.getTime()+7*3600000).toISOString().slice(0,10);
type OverviewRow={state:State;count:number;codVnd:string;shippingVnd:string};
const totalsOf=(rows:OverviewRow[])=>({
  count:rows.reduce((n,x)=>n+x.count,0),
  codVnd:String(rows.reduce((n,x)=>n+BigInt(x.codVnd),0n)),
  shippingVnd:String(rows.reduce((n,x)=>n+BigInt(x.shippingVnd),0n)),
});
async function overviewRows(db:Kysely<Schema>,from:string,to:string){
  return (await sql<OverviewRow>`
    select s.state,count(*)::int as count,
      coalesce(sum(i.cod_vnd) filter(where s.state<>'CANCELLED'),0)::text as "codVnd",
      coalesce(sum(i.shipping_vnd) filter(where s.state<>'CANCELLED'),0)::text as "shippingVnd"
    from shipments s join delivery_invoices i on i.id=s.invoice_id
    where s.created_at>=${fromDate(from)} and s.created_at<${throughDate(to)} group by s.state order by s.state`.execute(db)).rows;
}
function dateRange(q:z.infer<typeof overviewQuery>,now:Date){
  const to=q.to??vnDay(now),from=q.from??vnDay(new Date(fromDate(to).getTime()-6*86400000));
  return {from,to};
}
export async function deliveryOverview(db:Kysely<Schema>,q:z.infer<typeof overviewQuery>) {
  const now=new Date(),{from,to}=dateRange(q,now);
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const rows=await overviewRows(trx,from,to);
    // Alerts intentionally global backlog, independent of the table date range (DEL-001 §2).
    const {rows:[alerts]}=await sql<{failed:number;returnPending:number;late:number}>`
      select count(*) filter(where state in ('DELIVERY_RETRY','RETURN_PENDING','RETURNING','RETURN_RETRY'))::int as failed,
        count(*) filter(where state in ('RETURN_PENDING','RETURNING','RETURN_RETRY'))::int as "returnPending",
        count(*) filter(where state not in ('DELIVERED','RETURNED','CANCELLED') and expected_at<${now})::int as late
      from shipments`.execute(trx);
    return {from,to,asOf:now.toISOString(),rows,totals:totalsOf(rows),alerts:alerts!};
  });
}
export const overviewExportInput=z.discriminatedUnion('scope',[
  z.strictObject({format:z.enum(['xlsx','csv']),scope:z.literal('filtered'),filters:overviewQuery}),
  z.strictObject({format:z.enum(['xlsx','csv']),scope:z.literal('selected'),filters:overviewQuery,states:z.array(z.enum(shipmentStates)).min(1).max(shipmentStates.length).refine(xs=>new Set(xs).size===xs.length)}),
]);
export async function exportDeliveryOverview(db:Kysely<Schema>,actorId:string,input:z.infer<typeof overviewExportInput>){
  const {from,to}=dateRange(input.filters,new Date());
  const rows=await db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(trx=>overviewRows(trx,from,to));
  const selected=input.scope==='selected'?rows.filter(row=>input.states.includes(row.state)):rows;
  if(input.scope==='selected'&&selected.length!==input.states.length)throw new Problem(409,'DELIVERY_OVERVIEW_SELECTION_CHANGED','Danh sách trạng thái đã thay đổi.');
  const totals=totalsOf(selected);
  const file=await renderTableExport(input.format,['Trạng thái','Số vận đơn','COD dự kiến (đ)','Phí giao hàng (đ)'],
    [...selected.map(r=>[stateLabel[r.state],r.count,r.codVnd,r.shippingVnd]),['Tổng',totals.count,totals.codVnd,totals.shippingVnd]],
    'Tổng quan giao hàng',{decimalAmountColumns:[2,3],numericCsv:true});
  await db.insertInto('audit_logs').values({actor_id:actorId,entity_id:'00000000-0000-4000-8000-000000000081',action:'delivery.overview_export',
    details:JSON.stringify({format:input.format,scope:input.scope,from,to,count:selected.length})}).execute();
  return {...file,name:'TongQuanGiaoHang.'+input.format};
}

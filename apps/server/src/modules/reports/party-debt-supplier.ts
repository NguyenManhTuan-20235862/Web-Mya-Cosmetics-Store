import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {requireAdmin} from '../identity/permissions.js';
import {customerLedgerEvents,invalidCustomerDebtSources} from '../parties/customer-ledger-query.js';
import {reportMaxRows,reportWindow,type ReportInput,type ReportActor} from './contract.js';
import type {ReportProjection} from './snapshots.js';
import {goodsMatch} from './goods-search.js';
import {addKnown,known,knownText,moneyColumn,reportRowId,projectPartyGoods,type GroupFact} from './stage173-groups.js';

type Debt={id:string;code:string|null;label:string;at:Date;opening:string;increase:string;decrease:string;closing:string;verified:boolean};
type Purchases={id:string|null;code:string|null;label:string;at:Date;gross:string|null;returned:string|null};

/** Canonical signed ledger as used by the customer profile and supplier profile. */
export async function readPartyDebtReport(db:Kysely<Schema>,actor:ReportActor,input:ReportInput,at:Date):Promise<ReportProjection>{
 requireAdmin(actor);
 const {lower,upper}=reportWindow(input,at),supplier=input.report==='SUPPLIER_DEBT';
 return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
  await sql`set local statement_timeout='8s'`.execute(trx);await sql`set local jit=off`.execute(trx);
  const source=supplier?sql`select supplier_id party_id,posted_at at,amount_vnd amount from supplier_debt_ledger`:
   sql`select customer_id party_id,at,amount from (${customerLedgerEvents(input.customerId,true)}) e where customer_id is not null`;
  const parties=supplier?sql`select id,code,name from suppliers where (${!input.supplierIds?.length} or id=any(${input.supplierIds??[]}::uuid[]))`:
   sql`select id,code,name from customers where (${input.customerId??null}::uuid is null or id=${input.customerId??null}::uuid)`;
  // Period totals already consume the signed ledger. Verify only the resulting
  // parties against the same full-history source proof as directory balances.
  const invalid=supplier?sql`select id customer_id from parties where false`:
   invalidCustomerDebtSources(sql`select party_id from totals`);
  const {rows}=await sql<Debt>`with parties as materialized (${parties}), events as materialized (${source}),
   totals as (select e.party_id,coalesce(sum(amount) filter(where at<${lower}),0) opening,
    coalesce(sum(amount) filter(where at>=${lower} and amount>0),0) increase,
    coalesce(-sum(amount) filter(where at>=${lower} and amount<0),0) decrease,
    sum(amount) closing,greatest(max(at),${lower}) at from events e join parties p on p.id=e.party_id where at<${upper}
    group by e.party_id having sum(amount)<>0 or bool_or(at>=${lower})),
   invalid as materialized (${invalid})
   select p.id,p.code,p.name label,t.at,t.opening::text,t.increase::text,t.decrease::text,t.closing::text,(v.customer_id is null) verified
   from totals t join parties p on p.id=t.party_id left join invalid v on v.customer_id=p.id order by p.code,p.id limit ${reportMaxRows+1}`.execute(trx);
  if(rows.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ hoặc bộ lọc công nợ.');
  const sum=(field:'opening'|'increase'|'decrease'|'closing')=>knownText(rows.reduce<bigint|null>((n,r)=>addKnown(n,r.verified?BigInt(r[field]):null),0n))??'N/A';
  return {money:true,amountLabel:'Nợ cuối kỳ (VND)',columns:[moneyColumn('Nợ đầu kỳ (VND)'),moneyColumn('Tăng (VND)'),moneyColumn('Giảm (VND)')],
   stats:[{label:'Nợ đầu kỳ (VND)',value:sum('opening')},{label:'Tăng (VND)',value:sum('increase')},{label:'Giảm (VND)',value:sum('decrease')},{label:'Nợ cuối kỳ (VND)',value:sum('closing')}],
   notes:['Nợ cuối = nợ đầu + tăng − giảm. Phần tăng, giảm lấy từ cùng sổ công nợ với trang hồ sơ, không cộng lại phiếu thu/chi.', 'Nợ cuối tính đến hết kỳ, hoặc đến lúc lập nếu kỳ chưa kết thúc. N/A là chưa xác minh được nguồn. Không tự suy ra số dư đầu khi chuyển dữ liệu cũ sang.'],
   rows:rows.map(r=>({id:r.id,code:r.code??'',label:r.label,at:r.at.toISOString(),amountVnd:r.verified?r.closing:null,...(r.code?{source:{kind:supplier?'supplier' as const:'customer' as const,id:r.id}}:{}),values:r.verified?[r.opening,r.increase,r.decrease]:[null,null,null]}))};
 });
}
export async function readSupplierReport(db:Kysely<Schema>,actor:ReportActor,input:ReportInput,at:Date):Promise<ReportProjection>{
 requireAdmin(actor);
 const {lower,upper}=reportWindow(input,at);
 const ids=input.supplierIds??[];
 return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
  await sql`set local statement_timeout='8s'`.execute(trx);await sql`set local jit=off`.execute(trx);
  if(input.report==='SUPPLIER_GOODS'){
   const {rows}=await sql<GroupFact>`with recursive scoped(id) as (
     select id from categories where id=any(${input.categoryIds??[]}::uuid[])
     union select c.id from categories c join scoped p on p.id=c.parent_id
    ), receipt_amounts as materialized (
     -- Expand the immutable receipt snapshot once, not once per physical line.
     -- Missing, malformed or duplicate line IDs do not prove a monetary value.
     select r.id receipt_id,x->>'id' line_id,
      case when count(*)=1 then max(case when x->>'lineTotalMinor' ~ '^[0-9]{1,18}$' then x->>'lineTotalMinor' end) end amount
     from purchase_receipts r join documents d on d.receipt_id=r.id
     cross join lateral jsonb_array_elements(case when jsonb_typeof(d.snapshot->'lines')='array' then d.snapshot->'lines' else '[]'::jsonb end) x
     where r.status='COMPLETED' and r.completed_at>=${lower} and r.completed_at<${upper}
      and (${ids.length===0} or r.supplier_id=any(${ids}::uuid[]))
     group by r.id,x->>'id'
    ), events as (
     select r.supplier_id,l.product_id,l.sku_snapshot sku,l.name_snapshot name,l.unit_id,l.unit_name,l.quantity::text,a.amount,
      r.completed_at at,false returned
     from purchase_receipts r join purchase_receipt_lines l on l.receipt_id=r.id
     left join receipt_amounts a on a.receipt_id=r.id and a.line_id=l.id::text
     where r.status='COMPLETED' and r.completed_at>=${lower} and r.completed_at<${upper}
     union all select r.supplier_id,l.product_id,l.sku_snapshot,l.name_snapshot,l.unit_id,l.unit_name,l.quantity::text,l.net_minor::text,r.completed_at,true
     from purchase_returns r join purchase_return_lines l on l.return_id=r.id where r.status='RETURNED' and r.completed_at>=${lower} and r.completed_at<${upper}
    ) select e.supplier_id as "partyId",s.code as "partyCode",coalesce(s.name,'Chưa xác định NCC') as "partyName",e.product_id as "productId",e.sku,e.name,e.unit_id as "unitId",e.unit_name unit,e.quantity,e.amount,e.at,e.returned
    from events e left join suppliers s on s.id=e.supplier_id join products p on p.id=e.product_id
    where (${ids.length===0} or s.id=any(${ids}::uuid[]))
    and (${!input.categoryIds?.length} or p.category_id in(select id from scoped))
    and ${goodsMatch(input.sku,sql`e.sku`,sql`e.name`)}
    limit ${reportMaxRows+1}`.execute(trx);
   if(rows.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ hoặc bộ lọc hàng nhập.');
   return projectPartyGoods(rows,'SUPPLIER');
  }
  const {rows}=await sql<Purchases>`with events as (
    select r.supplier_id,r.completed_at at,case when d.snapshot->>'totalMinor' ~ '^[0-9]{1,18}$' then (d.snapshot->>'totalMinor')::numeric end amount,false returned
    from purchase_receipts r left join documents d on d.receipt_id=r.id where r.status='COMPLETED' and r.completed_at>=${lower} and r.completed_at<${upper}
    union all select r.supplier_id,r.completed_at,r.total_minor,true from purchase_returns r where r.status='RETURNED' and r.completed_at>=${lower} and r.completed_at<${upper}
   ), totals as (select supplier_id,max(at) at,
      case when count(*) filter(where not returned)=count(amount) filter(where not returned) then coalesce(sum(amount) filter(where not returned),0)::text end gross,
      case when count(*) filter(where returned)=count(amount) filter(where returned) then coalesce(sum(amount) filter(where returned),0)::text end returned
      from events where (${ids.length===0} or supplier_id=any(${ids}::uuid[])) group by supplier_id)
   select t.supplier_id id,s.code,coalesce(s.name,'Chưa xác định NCC') label,t.at,t.gross,t.returned from totals t left join suppliers s on s.id=t.supplier_id limit ${reportMaxRows+1}`.execute(trx);
  if(rows.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ hoặc bộ lọc nhà cung cấp.');
  const total=(k:'gross'|'returned')=>knownText(rows.reduce<bigint|null>((n,r)=>addKnown(n,known(r[k])),0n))??'N/A';
  return {money:true,amountLabel:'Nhập thuần (VND)',columns:[moneyColumn('Giá trị nhập (VND)'),moneyColumn('Giá trị trả (VND)')],
   stats:[{label:'Số nhà cung cấp',value:String(rows.length)},{label:'Giá trị nhập (VND)',value:total('gross')},{label:'Giá trị trả (VND)',value:total('returned')}],
   notes:['Chỉ phiếu nhập và phiếu trả đã hoàn thành trong kỳ (giờ Việt Nam). Thanh toán nhà cung cấp không làm thay đổi giá trị nhập. N/A khi chứng từ thiếu dữ liệu đã lưu.'],
   rows:rows.map(r=>({id:r.id??reportRowId('unknown-supplier'),code:r.code??'',label:r.label,at:r.at.toISOString(),amountVnd:r.gross===null||r.returned===null?null:String(BigInt(r.gross)-BigInt(r.returned)),...(r.id&&r.code?{source:{kind:'supplier' as const,id:r.id}}:{}),values:[r.gross,r.returned]}))};
 });
}

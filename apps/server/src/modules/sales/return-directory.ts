import {shipmentScope,shipmentOwner,invoiceOwner,type ScopedActor} from '../identity/sales-document-scope.js';
import {hasPermission} from '../identity/permissions.js';
import {sql,type Kysely,type RawBuilder} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {exportLimit,renderTableExport} from '../common-export/table-export.js';
import {and,boolParam,dateFields,exportFormat,fromDate,many,matches,indexedLineMatches,oneOf,pageFields,selectedIds,sourceKind,sourceLabels,stars,term,throughDate,uuidList,validDates} from './sales-directory-query.js';

// Only completed return documents are currently persisted. Processing/cancelled
// filters are supported for the list but cannot manufacture a draft or cancellation.
const statuses=['PROCESSING','COMPLETED','CANCELLED'] as const;
const returnFilters=z.strictObject({
  sellerId:z.uuid().optional(),sellerIds:uuidList,createdBy:z.uuid().optional(),creatorIds:uuidList,
  code:term,invoiceCode:term,product:term,customer:term,note:term,starred:boolParam,
  pendingRefund:boolParam,sourceKind:sourceKind.optional(),status:z.enum(statuses).optional(),statuses:many(z.enum(statuses)),
  ...dateFields,
});
export const salesReturnQuery=returnFilters.extend(pageFields).refine(validDates);
export const salesReturnExportInput=z.discriminatedUnion('scope',[
  z.strictObject({format:exportFormat,scope:z.literal('selected'),ids:selectedIds,filters:returnFilters.refine(validDates)}),
  z.strictObject({format:exportFormat,scope:z.literal('filtered'),filters:returnFilters.refine(validDates)}),
]);
type Head={sellerId:string|null;sellerName:string|null;id:string;code:string;invoiceId:string|null;invoiceCode:string;completedAt:Date;customerCode:string|null;
  customerName:string|null;customerId:string|null;returnValueVnd:string;paidRefundVnd:string|null;sourceKind:'POS'|'DELIVERY';returnKind:'CUSTOMER_RETURN'|'CARRIER_RETURN'|'QUICK_RETURN'|null;exchangeId:string|null;exchangeInvoiceId:string|null;exchangeInvoiceCode:string|null;exchangeCreditVnd:string|null;
  status:typeof statuses[number];createdBy:string;createdByName:string;note:string|null;metadataVersion:number;starred:boolean;
  shipmentId:string|null;pendingRefund:boolean};
type Payment={id:string;code:string;postedAt:Date;method:'CASH'|'BANK';amountVnd:string};
type Line={id:string;invoiceLineId:string;sku:string;name:string;unitName:string;factor:number;quantity:number;quantityBase:number;unitPriceVnd:string;netVnd:string};
type Totals={total:number;returnValueVnd:string;paidRefundVnd:string|null};

const posPayments=sql`from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id
  where e.return_id=r.id and e.amount_vnd<0 and not exists(select 1 from cashbook_cash_entries v where v.reverses_id=e.id)`;
const deliveryPayments=sql`from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id
  left join delivery_sales_return_disbursements d on d.voucher_id=e.id and d.return_id=e.delivery_sales_return_id left join sales_exchange_refunds_verified xr on xr.voucher_id=e.id and xr.delivery_return_id=e.delivery_sales_return_id
  where e.delivery_sales_return_id=r.id and e.amount_vnd<0 and e.entry_kind='DELIVERY_SALES_REFUND' and (d.voucher_id is not null or xr.voucher_id is not null)
    and not exists(select 1 from cashbook_cash_entries v where v.reverses_id=e.id)`;

// Apply the matching line set inside its own return source. A row-valued semijoin
// keeps the original invoice link proof and avoids an OR spanning both source branches.
const productCandidates=(query:string|undefined,kind:'POS'|'DELIVERY')=>{
  if(!query)return sql`true`;
  const lines=kind==='POS'?'sales_pos_invoice_lines':'delivery_invoice_lines',
    returned=kind==='POS'?'sales_pos_return_lines':'delivery_sales_return_lines';
  return sql`(r.id,i.id) in (
    select rl.return_id,l.invoice_id from ${sql.table(lines)} l join ${sql.table(returned)} rl on rl.invoice_line_id=l.id
    where ${indexedLineMatches(sql`l.sku`,query)} or ${indexedLineMatches(sql`l.name`,query)}
  )`;
};
const source=(query?:string,actor?:ScopedActor)=>sql`from (
  select 'POS'::text source_kind,null::text return_kind,'COMPLETED'::text status,r.id,r.code,i.id invoice_id,i.code invoice_code,
    r.completed_at recorded_at,i.customer_id,i.customer_snapshot->>'code' customer_code,i.customer_snapshot->>'name' customer_name,
    i.seller_id,i.seller_name,r.created_by,u.display_name created_by_name,r.refund_vnd return_value_vnd,
    case when r.refund_vnd=0 or exists(select 1 from sales_pos_return_postings p where p.return_id=r.id)
      then coalesce((select -sum(e.amount_vnd) ${posPayments}),0)
      else (select -sum(e.amount_vnd) ${posPayments}) end paid_refund_vnd,
    r.reason,exists(select 1 from sales_pos_return_postings p where p.return_id=r.id) has_posting,null::uuid shipment_id,coalesce((select refund_due_vnd from sales_pos_return_postings p where p.return_id=r.id),0) refund_due_vnd
    from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id join users u on u.id=r.created_by
    where ${productCandidates(query,'POS')} and ${actor&&invoiceOwner(actor)?sql`i.created_by=${actor.id}`:sql`true`}
  union all
  select 'DELIVERY',r.kind,'COMPLETED',r.id,r.code,i.id,i.code,r.posted_at,i.customer_id,i.customer_code,i.customer_name,
    i.seller_id,i.seller_name,r.actor_id,u.display_name,r.return_value_vnd,coalesce((select -sum(e.amount_vnd) ${deliveryPayments}),0),
    r.reason,true,s.id,r.refund_due_vnd from delivery_sales_returns r join shipments s on s.id=r.shipment_id
    join delivery_invoices i on i.id=s.invoice_id join users u on u.id=r.actor_id
    where ${productCandidates(query,'DELIVERY')} and ${actor?sql`${hasPermission(actor,'shipment.view')} and ${shipmentScope(shipmentOwner(actor))}`:sql`true`}
  union all
  select 'POS','QUICK_RETURN','COMPLETED',q.id,q.code,null::uuid,''::text,q.posted_at,null::uuid,null::text,null::text,null::uuid,null::text,
    q.actor_id,u.display_name,q.return_value_vnd,coalesce((select -sum(v.amount_vnd) from cashbook_cash_entries v where v.quick_return_id=q.id),0),
    q.reason,false,null::uuid,0::numeric
    from quick_sales_returns q join users u on u.id=q.actor_id
    where ${!actor||actor.role==='ADMIN'} and ${query?sql`exists(select 1 from quick_sales_return_lines l where l.return_id=q.id and (${indexedLineMatches(sql`l.sku`,query)} or ${indexedLineMatches(sql`l.name`,query)}))`:sql`true`}
) d left join sales_document_metadata m on m.directory='RETURN' and m.document_id=d.id
left join sales_exchanges ex on ex.pos_return_id=d.id or ex.delivery_return_id=d.id
left join sales_pos_invoices exchange_invoice on exchange_invoice.id=ex.new_invoice_id and ${actor&&invoiceOwner(actor)?sql`exchange_invoice.created_by=${actor.id}`:sql`true`}`;
const head=(actorId:string)=>sql`d.seller_id as "sellerId",d.seller_name as "sellerName",d.id,d.code,d.invoice_id as "invoiceId",
  d.invoice_code as "invoiceCode",d.recorded_at as "completedAt",d.customer_id as "customerId",d.customer_code as "customerCode",d.customer_name as "customerName",
  d.return_value_vnd::text as "returnValueVnd",d.paid_refund_vnd::text as "paidRefundVnd",d.source_kind as "sourceKind",d.return_kind as "returnKind",
  (d.refund_due_vnd>coalesce(d.paid_refund_vnd,0)) as "pendingRefund",d.status,d.created_by as "createdBy",d.created_by_name as "createdByName",d.shipment_id as "shipmentId",
  m.note,coalesce(m.version,0) as "metadataVersion",ex.id "exchangeId",exchange_invoice.id "exchangeInvoiceId",exchange_invoice.code "exchangeInvoiceCode",ex.credit_vnd::text "exchangeCreditVnd",${stars(actorId,'RETURN',sql`d.id`)} starred`;
const dto=(r:Head)=>{const {exchangeId,exchangeInvoiceId,exchangeInvoiceCode,exchangeCreditVnd,...base}=r;return {...base,completedAt:r.completedAt.toISOString(),...(exchangeId?{exchangeId,exchangeInvoiceId,exchangeInvoiceCode,exchangeCreditVnd}: {})};};

function filtersWhere(q:z.infer<typeof returnFilters>,actorId:string,ids?:readonly string[]) {
  const clauses:RawBuilder<unknown>[]=[sql`true`];
  if(q.from)clauses.push(sql`d.recorded_at>=${fromDate(q.from)}`);
  if(q.to)clauses.push(sql`d.recorded_at<${throughDate(q.to)}`);
  clauses.push(oneOf(sql`d.created_by`,[...(q.createdBy?[q.createdBy]:[]),...(q.creatorIds??[])],'uuid'));
  clauses.push(oneOf(sql`d.seller_id`,[...(q.sellerId?[q.sellerId]:[]),...(q.sellerIds??[])],'uuid'));
  if(q.sourceKind)clauses.push(sql`d.source_kind=${q.sourceKind}`);
  clauses.push(oneOf(sql`d.status`,[...(q.status?[q.status]:[]),...(q.statuses??[])]));
  if(q.starred!==undefined)clauses.push(sql`${stars(actorId,'RETURN',sql`d.id`)}=${q.starred}`);
  if(q.code)clauses.push(matches(sql`d.code`,q.code));
  if(q.invoiceCode)clauses.push(matches(sql`d.invoice_code`,q.invoiceCode));
  if(q.pendingRefund!==undefined)clauses.push(sql`(d.refund_due_vnd>coalesce(d.paid_refund_vnd,0))=${q.pendingRefund}`);
  if(q.note)clauses.push(matches(sql`m.note`,q.note));
  if(q.customer)clauses.push(sql`(${matches(sql`d.customer_code`,q.customer)} or ${matches(sql`d.customer_name`,q.customer)})`);
  if(ids)clauses.push(oneOf(sql`d.id`,ids,'uuid'));
  return sql`where ${and(clauses)}`;
}

export function listSalesReturns(db:Kysely<Schema>,q:z.infer<typeof salesReturnQuery>,actorId:string,actor?:ScopedActor) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    // JIT spends seconds compiling the refund proof; the same plan without it takes about 0.3s.
    await sql`set local jit=off`.execute(trx);
    const where=filtersWhere(q,actorId);
    const {rows}=await sql<Head>`select ${head(actorId)} ${source(q.product,actor)} ${where}
      order by d.recorded_at desc,d.id desc,d.source_kind limit ${q.pageSize} offset ${(q.page-1)*q.pageSize}`.execute(trx);
    const {rows:[count]}=await sql<Totals>`select count(*)::int as total,
      coalesce(sum(d.return_value_vnd) filter(where d.status<>'CANCELLED'),0)::text as "returnValueVnd",
      case when count(*) filter(where d.status<>'CANCELLED' and d.paid_refund_vnd is null)>0 then null
        else coalesce(sum(d.paid_refund_vnd) filter(where d.status<>'CANCELLED'),0)::text end as "paidRefundVnd"
      ${source(q.product,actor)} ${where}`.execute(trx);
    const {total,...totals}=count!;
    return {items:rows.map(row=>({...dto(row),...(actor?.role==='STAFF'?{paidRefundVnd:null}: {})})),total,totals:{...totals,...(actor?.role==='STAFF'?{paidRefundVnd:null}:{})},page:q.page,pageSize:q.pageSize};
  });
}
export async function exportSalesReturns(db:Kysely<Schema>,actorId:string,input:z.infer<typeof salesReturnExportInput>) {
  const rows=await db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    await sql`set local jit=off`.execute(trx);
    const where=filtersWhere(input.filters,actorId,input.scope==='selected'?input.ids:undefined);
    const {rows}=await sql<Head>`select ${head(actorId)} ${source(input.filters.product)} ${where}
      order by d.recorded_at desc,d.id desc,d.source_kind limit ${exportLimit+1}`.execute(trx);
    if(rows.length>exportLimit)throw new Problem(422,'EXPORT_LIMIT','Tối đa 50.000 dòng; hãy thu hẹp bộ lọc.');
    if(input.scope==='selected'&&rows.length!==input.ids.length)throw new Problem(409,'SALES_RETURN_SELECTION_CHANGED','Danh sách chọn đã thay đổi hoặc không được phép xem.');
    return rows;
  });
  const file=await renderTableExport(input.format,['Mã phiếu trả','Mã hóa đơn','Nguồn','Trạng thái','Ngày trả','Mã khách','Khách hàng','Người bán',
    'Người tạo','Giá trị trả VND','Đã hoàn VND','Ghi chú'],
    rows.map(r=>[r.code,r.invoiceCode,r.returnKind==='QUICK_RETURN'?'Trả nhanh':sourceLabels[r.sourceKind],r.status==='COMPLETED'?'Đã trả':r.status==='CANCELLED'?'Đã hủy':'Đang xử lý',
      r.completedAt,r.customerCode,r.customerName,r.sellerName,r.createdByName,r.returnValueVnd,r.paidRefundVnd,r.note]),
    'Trả hàng',{textColumns:[0,1,5],decimalAmountColumns:[9,10],numericCsv:true});
  await db.insertInto('audit_logs').values({actor_id:actorId,entity_id:'00000000-0000-4000-8000-000000000104',action:'sales.return_export',
    details:JSON.stringify({format:input.format,scope:input.scope,count:rows.length})}).execute();
  return {...file,name:'TraHangBan.'+input.format};
}
export async function salesReturnFilterOptions(db:Kysely<Schema>,actor?:ScopedActor) {
  const {rows:creators}=await sql<{id:string;name:string;active:boolean}>`select distinct d.created_by id,d.created_by_name name,
    (u.active and not exists(select 1 from employees e where e.user_id=u.id and not e.active)) active
    ${source(undefined,actor)} join users u on u.id=d.created_by order by name,id`.execute(db);
  return {creators};
}

export function readSalesReturn(db:Kysely<Schema>,id:string,actorId:string,kind?:z.infer<typeof sourceKind>,actor?:ScopedActor) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const {rows}=await sql<Head & {reason:string;hasPosting:boolean;refundRemainingVnd:string}>`select ${head(actorId)},d.reason,d.has_posting as "hasPosting",
      greatest(d.refund_due_vnd-coalesce(d.paid_refund_vnd,0),0)::text as "refundRemainingVnd" ${source(undefined,actor)}
      where d.id=${id} and (${kind??null}::text is null or d.source_kind=${kind??null})`.execute(trx);
    const row=rows[0];
    if(!row||rows.length!==1)throw new Problem(404,'SALES_RETURN_NOT_FOUND','Không tìm thấy phiếu trả hàng bán.');
    const {rows:lines}=row.returnKind==='QUICK_RETURN'?await sql<Line>`select l.id,l.id "invoiceLineId",l.sku,l.name,l.unit_name "unitName",l.factor,l.quantity,l.quantity_base "quantityBase",l.unit_refund_vnd::text "unitPriceVnd",l.net_vnd::text "netVnd" from quick_sales_return_lines l where l.return_id=${id} order by l.sku,l.id`.execute(trx):row.sourceKind==='POS'?await sql<Line>`select rl.id,l.id as "invoiceLineId",l.sku,l.name,l.unit_name as "unitName",
      l.unit_factor as factor,rl.quantity,rl.quantity_base as "quantityBase",l.unit_price_vnd::text as "unitPriceVnd",coalesce(rl.net_vnd,rl.quantity::numeric*l.unit_price_vnd)::text as "netVnd"
      from sales_pos_return_lines rl join sales_pos_invoice_lines l on l.id=rl.invoice_line_id
      where rl.return_id=${id} and l.invoice_id=${row.invoiceId} order by l.sku,l.unit_name,l.id`.execute(trx)
      :await sql<Line>`select rl.id,l.id as "invoiceLineId",l.sku,l.name,l.unit_name as "unitName",
      l.factor,rl.quantity,rl.quantity_base as "quantityBase",l.unit_price_vnd::text as "unitPriceVnd",rl.net_vnd::text as "netVnd"
      from delivery_sales_return_lines rl join delivery_invoice_lines l on l.id=rl.invoice_line_id
      where rl.return_id=${id} and l.invoice_id=${row.invoiceId} order by l.sku,l.unit_name,l.id`.execute(trx);
    const {rows:history}=row.returnKind==='QUICK_RETURN'?await sql<Payment>`select e.id,e.code,e.posted_at "postedAt",a.kind method,(-e.amount_vnd)::text "amountVnd" from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id where e.quick_return_id=${id}`.execute(trx):await sql<Payment>`select e.id,e.code,e.posted_at as "postedAt",a.kind as method,(-e.amount_vnd)::text as "amountVnd"
      from ${row.sourceKind==='POS'?sql`sales_pos_returns`:sql`delivery_sales_returns`} r
      cross join lateral (select e.id,e.code,e.posted_at,e.account_id,e.amount_vnd ${row.sourceKind==='POS'?posPayments:deliveryPayments}) e
      join cashbook_cash_accounts a on a.id=e.account_id where r.id=${id} order by e.posted_at,e.id`.execute(trx);
    const {refundRemainingVnd,...rest}=row;
    return {...dto(rest),...(actor?.role==='STAFF'?{paidRefundVnd:null}:{refundRemainingVnd}),lines,payments:(actor?.role==='STAFF'?[]:history).map(x=>({...x,postedAt:x.postedAt.toISOString()}))};
  });
}

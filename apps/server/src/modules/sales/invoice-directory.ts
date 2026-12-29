import {deliveryFinancialProofs,totalDeliveryReceivable} from '../financial-proof/delivery.js';
import {sql,type Kysely,type RawBuilder,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {exportLimit,renderTableExport} from '../common-export/table-export.js';
import {and,boolParam,dateFields,exportFormat,fromDate,many,matches,indexedLineMatches,oneOf,pageFields,selectedIds,sourceKind,sourceLabels,stars,term,throughDate,uuidList,validDates} from './sales-directory-query.js';

// Preserve the common search imports used in booking, shipment and other directories.
export {matches,searchTerm} from './sales-directory-query.js';

const statuses=['PROCESSING','COMPLETED','FAILED_DELIVERY','CANCELLED'] as const;
const shipmentStates=['PENDING','PICKING','PICKUP_RETRY','PICKED_UP','IN_TRANSIT','DELIVERY_RETRY','DELIVERED','RETURN_PENDING','RETURNING','RETURN_RETRY','RETURNED','CANCELLED'] as const;
const priceId=z.union([z.uuid(),z.literal('COMMON')]);
const province=z.string().regex(/^\d{2}$/u),ward=z.string().regex(/^\d{5}$/u);
const invoiceFilters=z.strictObject({
  sellerId:z.uuid().optional(),sellerIds:uuidList,code:term,bookingCode:term,product:term,customer:term,
  createdBy:z.uuid().optional(),creatorIds:uuidList,
  sourceKind:sourceKind.optional(),status:z.enum(statuses).optional(),statuses:many(z.enum(statuses)),
  hasReturn:boolParam,shipmentStates:many(z.enum(shipmentStates)),provinceCode:province.optional(),wardCode:ward.optional(),
  paymentMethods:many(z.enum(['CASH','BANK'])),priceListId:priceId.optional(),priceListIds:many(priceId),
  starred:boolParam,note:term,...dateFields,
});
export const invoiceQuery=invoiceFilters.extend({...pageFields,receivableTotal:boolParam}).refine(validDates);
export const invoiceExportInput=z.discriminatedUnion('scope',[
  z.strictObject({format:exportFormat,scope:z.literal('selected'),ids:selectedIds,filters:invoiceFilters.refine(validDates)}),
  z.strictObject({format:exportFormat,scope:z.literal('filtered'),filters:invoiceFilters.refine(validDates)}),
]);
export type InvoiceFilters=z.infer<typeof invoiceFilters>;
export type InvoiceDirectoryAccess={actorId:string;ownerId?:string|undefined;allowDelivery:boolean;deliveryOwner?:string|undefined;admin?:boolean;bookingLink:boolean;allowNote:boolean;allowReturnInfo:boolean;allowInactiveProducts?:boolean};

type Head={sellerId:string|null;sellerName:string|null;id:string;code:string;warehouseId:string;createdBy:string;createdByName:string;completedAt:Date;
  totalVnd:string;goodsVnd:string;shippingVnd:string;grossVnd:string|null;discountVnd:string|null;paidVnd:string|null;exchangeCreditVnd:string|null;customerId:string|null;customerCode:string|null;customerName:string|null;bookingCode:string|null;
  status:typeof statuses[number];sourceKind:'POS'|'DELIVERY';hasReturn:boolean|null;returnCodes:string[]|null;shipmentId:string|null;shipmentCode:string|null;shipmentState:typeof shipmentStates[number]|null;
  provinceCode:string|null;wardCode:string|null;paymentMethods:('CASH'|'BANK')[];priceListId:string|null;priceListName:string|null;note:string|null;metadataVersion:number;starred:boolean};
type Line={id:string;productId:string;currentSku:string|null;sku:string;name:string;unitName:string;factor:number;quantity:number;quantityBase:number;unitPriceVnd:string;originalUnitPriceVnd:string|null;netVnd:string;note:string|null};
type Store={name:string;address:string|null;phone:string|null};
type Totals={total:number;totalVnd:string;goodsVnd:string;shippingVnd:string;grossVnd:string|null;discountVnd:string|null;paidVnd:string|null};

// Derived facts a query really reads. Lists hold a year of invoices, so resolving payments,
// line sums and links for every row before paging is not affordable.
type MatchIds={POS:string[]|null;DELIVERY:string[]|null};
type Facts={ids?:readonly string[];payments?:boolean;gross?:boolean;booking?:boolean;returns?:boolean;matched?:MatchIds;restrictBroad?:boolean;receivable?:boolean};
const allFacts:Facts={payments:true,gross:true,booking:true,returns:true};
const matchLimit=1000;
const matchingProductQuery=(table:'sales_pos_invoice_lines'|'delivery_invoice_lines',product:string)=>sql`
  select distinct l.invoice_id from ${sql.table(table)} l
  where ${indexedLineMatches(sql`l.sku`,product)} or ${indexedLineMatches(sql`l.name`,product)}
`;
async function collectMatchingLines(db:Kysely<Schema>,access:InvoiceDirectoryAccess,product:string|undefined):Promise<MatchIds|undefined>{
  if(!product)return undefined;
  const probe=(table:'sales_pos_invoice_lines'|'delivery_invoice_lines',kind:'POS'|'DELIVERY')=>sql`
    select ${kind}::text as kind,found.invoice_id from (${matchingProductQuery(table,product)} limit ${matchLimit+1}) found
  `;
  const {rows}=await sql<{kind:'POS'|'DELIVERY';invoice_id:string}>`
    ${probe('sales_pos_invoice_lines','POS')}
    ${access.allowDelivery?sql`union all ${probe('delivery_invoice_lines','DELIVERY')}`:sql``}
  `.execute(db);
  const picked={POS:[] as string[],DELIVERY:[] as string[]};
  for(const row of rows)picked[row.kind].push(row.invoice_id);
  // Null is a query-planning signal, never a monetary value: broad matches use
  // the original grouped totals instead of transmitting thousands of IDs.
  return {POS:picked.POS.length>matchLimit?null:picked.POS,DELIVERY:picked.DELIVERY.length>matchLimit?null:picked.DELIVERY};
}
const matchingLines=(access:InvoiceDirectoryAccess,product:string|undefined,ids:MatchIds|undefined)=>{
  if(!ids||!product)return sql``;
  const source=(items:string[]|null,table:'sales_pos_invoice_lines'|'delivery_invoice_lines')=>items===null?sql`(${matchingProductQuery(table,product)})`:sql`materialized (select unnest(${items}::uuid[]) invoice_id)`;
  return sql`with matched_pos as ${source(ids.POS,'sales_pos_invoice_lines')}
    ${access.allowDelivery?sql`,matched_delivery as ${source(ids.DELIVERY,'delivery_invoice_lines')}`:sql``}`;
};
function directorySource(access:InvoiceDirectoryAccess,facts:Facts) {
  const only=(column:RawBuilder<unknown>,kind:'POS'|'DELIVERY',owner=false)=>sql`(
    ${facts.ids?sql`${column}=any(${facts.ids}::uuid[])`:sql`true`}
    and ${facts.matched&&(owner||facts.restrictBroad||facts.matched[kind]!==null)?sql`${column} in (select invoice_id from ${sql.table(kind==='POS'?'matched_pos':'matched_delivery')})`:sql`true`})`;
  const booking=access.bookingLink&&facts.booking,returns=access.allowReturnInfo&&facts.returns;
  // One grouped set per source instead of one lookup per invoice; ids narrow it to the page.
  const posPayments=sql`left join (
      select p.invoice_id,array_agg(distinct p.method order by p.method) methods,sum(p.amount) paid from (
        select e.invoice_id,a.kind method,e.amount_vnd amount from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id
          where e.invoice_id is not null and ${only(sql`e.invoice_id`,'POS')} and e.amount_vnd>0 and not exists(select 1 from cashbook_cash_entries v where v.reverses_id=e.id)
        ${access.allowDelivery?sql`union all select d.invoice_id,a.kind,d.amount_vnd from cashbook_deposit_allocations d join cashbook_cash_accounts a on a.id=d.account_id where ${only(sql`d.invoice_id`,'POS')}
        union all select d.invoice_id,a.kind,d.amount_vnd from customer_debt_allocations d join customer_debt_receipts r on r.id=d.receipt_id
          join cashbook_cash_accounts a on a.id=r.account_id join cashbook_cash_entries e on e.customer_debt_receipt_id=r.id
            and e.account_id=r.account_id and e.amount_vnd=r.amount_vnd where ${only(sql`d.invoice_id`,'POS')}
              and not exists(select 1 from customer_debt_receipt_reversals v where v.receipt_id=r.id)`:sql``}
      ) p group by p.invoice_id
    ) pay on pay.invoice_id=i.id`;
  const deliveryPayments=sql`left join (
      select p.invoice_id,array_agg(distinct p.method order by p.method) methods,sum(p.amount) paid from (
        select p.invoice_id,p.method,e.amount_vnd amount from delivery_invoice_payments p join cashbook_cash_entries e
          on e.delivery_invoice_payment_id=p.id and e.entry_kind='DELIVERY_INVOICE_PAYMENT' and e.account_id=p.account_id and e.amount_vnd=p.amount_vnd where ${only(sql`p.invoice_id`,'DELIVERY')}
        union all select a.invoice_id,f.kind,a.amount_vnd from cashbook_delivery_deposit_allocations a join cashbook_cash_accounts f on f.id=a.account_id
          join cashbook_cash_entries e on e.id=a.receipt_id and e.account_id=a.account_id and e.entry_kind='DEPOSIT' and e.amount_vnd>=a.amount_vnd where ${only(sql`a.invoice_id`,'DELIVERY')}
        union all select x.invoice_id,f.kind,e.amount_vnd from shipments x join delivery_cod_allocations a on a.shipment_id=x.id
          join cashbook_cash_entries e on e.delivery_cod_id=a.id and e.entry_kind='DELIVERY_COD'
          and e.amount_vnd=a.gross_vnd and e.account_id=a.account_id join cashbook_cash_accounts f on f.id=e.account_id where ${only(sql`x.invoice_id`,'DELIVERY')}
      ) p group by p.invoice_id
    ) pay on pay.invoice_id=i.id`;
  const gross=(table:string)=>sql`left join (select l.invoice_id,sum(l.quantity::numeric*l.unit_price_vnd) amount from ${sql.table(table)} l
      where ${only(sql`l.invoice_id`,table==='sales_pos_invoice_lines'?'POS':'DELIVERY')} group by l.invoice_id) lines on lines.invoice_id=i.id`;
  const hasDebt=facts.receivable?sql`recv.invoice_id is not null`:sql`exists(select 1 from sales_pos_receivables x where x.invoice_id=i.id)`;
  const methods=facts.payments?sql`coalesce(pay.methods,'{}'::text[])`:sql`'{}'::text[]`;
  const grossVnd=facts.gross?sql`lines.amount`:sql`null::numeric`;
  const owner=(kind:'POS'|'DELIVERY')=>sql`${kind==='DELIVERY'?sql`(${access.deliveryOwner??null}::uuid is null or i.created_by=${access.deliveryOwner??null} or s.assignee_id in(select id from employees where user_id=${access.deliveryOwner??null}))`:sql`(${access.ownerId??null}::uuid is null or i.created_by=${access.ownerId??null})`} and ${only(sql`i.id`,kind,true)}`;
  // Đơn giao chỉ hiện khi có quyền xem vận đơn, theo phạm vi deliveryOwner; quyền bán tại quầy không mở phần này (ADR 0022).
  return sql`from (
    select 'POS'::text source_kind,'COMPLETED'::text status,i.id,i.code,i.warehouse_id,i.created_by,u.display_name created_by_name,
      i.completed_at recorded_at,i.total_vnd,i.total_vnd goods_vnd,0::numeric shipping_vnd,
      i.customer_id,i.customer_snapshot->>'code' customer_code,i.customer_snapshot->>'name' customer_name,
      ${booking?sql`b.code`:sql`null::text`} booking_code,i.seller_id,i.seller_name,t.price_list_id,t.price_list_name,
      ${returns?sql`exists(select 1 from sales_pos_returns r where r.invoice_id=i.id)`:sql`null::boolean`} has_return,
      null::uuid shipment_id,null::text shipment_state,null::text province_code,null::text ward_code,
      ${methods} payment_methods,${grossVnd} gross_vnd,
      ${seesMoney(access)&&facts.payments?sql`case when pay.paid is not null or i.total_vnd=0 or ex.new_invoice_id is not null or ${hasDebt}
        then coalesce(pay.paid,0) end`:sql`null::numeric`} paid_vnd,
      ${returns?sql`array(select r.code from sales_pos_returns r where r.invoice_id=i.id order by r.completed_at,r.id)`:sql`null::text[]`} return_codes,
      null::text shipment_code,${facts.receivable?hasDebt:sql`false`} has_debt,${seesMoney(access)&&facts.payments?sql`ex.credit_vnd`:sql`null::numeric`} exchange_credit_vnd
      from sales_pos_invoices i join users u on u.id=i.created_by
      left join sales_pos_tenders t on t.invoice_id=i.id
      ${seesMoney(access)&&facts.payments?sql`left join sales_exchanges ex on ex.new_invoice_id=i.id`:sql``}
      ${facts.receivable?sql`left join sales_pos_receivables recv on recv.invoice_id=i.id`:sql``}
      ${booking?sql`left join lateral (select code from bookings where completed_invoice_id=i.id order by id limit 1) b on true`:sql``}
      ${facts.payments?posPayments:sql``} ${facts.gross?gross('sales_pos_invoice_lines'):sql``}
      where ${owner('POS')}
    ${access.allowDelivery?sql`union all
      select 'DELIVERY',i.status,i.id,i.code,i.warehouse_id,i.created_by,u.display_name,
        i.created_at,i.total_vnd,i.goods_vnd,i.shipping_vnd,i.customer_id,i.customer_code,i.customer_name,
        ${booking?sql`b.code`:sql`null::text`},i.seller_id,i.seller_name,i.price_list_id,i.price_list_name,
        ${returns?sql`exists(select 1 from delivery_sales_returns r where r.shipment_id=s.id)`:sql`null::boolean`},
        s.id,s.state,s.recipient_province_code,s.recipient_ward_code,
        ${methods},${grossVnd},
        ${seesMoney(access)&&facts.payments?sql`case when i.status='CANCELLED' then 0 else coalesce(pay.paid,0) end`:sql`null::numeric`},
        ${returns?sql`array(select r.code from delivery_sales_returns r where r.shipment_id=s.id order by r.posted_at,r.id)`:sql`null::text[]`},s.code,false,null::numeric
      from delivery_invoices i join users u on u.id=i.created_by left join shipments s on s.invoice_id=i.id
      ${booking?sql`left join bookings b on b.id=i.booking_id`:sql``}
      ${facts.payments?deliveryPayments:sql``} ${facts.gross?gross('delivery_invoice_lines'):sql``}
      where ${owner('DELIVERY')}
    `:sql``}
  ) d left join sales_document_metadata m on m.directory='INVOICE' and m.document_id=d.id`;
}
// Facts the predicate itself needs, whatever the caller selects.
const filterFacts=(q:InvoiceFilters):Facts=>({payments:!!q.paymentMethods?.length,booking:!!q.bookingCode,returns:q.hasReturn!==undefined});
function head(access:InvoiceDirectoryAccess) {
  return sql`d.seller_id as "sellerId",d.seller_name as "sellerName",d.id,d.code,d.warehouse_id as "warehouseId",
    d.created_by as "createdBy",d.created_by_name as "createdByName",d.recorded_at as "completedAt",
    d.total_vnd::text as "totalVnd",d.goods_vnd::text as "goodsVnd",d.shipping_vnd::text as "shippingVnd",d.gross_vnd::text as "grossVnd",
    (d.gross_vnd-d.goods_vnd)::text as "discountVnd",d.paid_vnd::text as "paidVnd",d.exchange_credit_vnd::text as "exchangeCreditVnd",d.customer_id as "customerId",
    d.customer_code as "customerCode",d.customer_name as "customerName",d.booking_code as "bookingCode",d.status,d.source_kind as "sourceKind",
    d.has_return as "hasReturn",d.return_codes as "returnCodes",d.shipment_id as "shipmentId",d.shipment_code as "shipmentCode",d.shipment_state as "shipmentState",d.province_code as "provinceCode",d.ward_code as "wardCode",
    d.payment_methods as "paymentMethods",d.price_list_id as "priceListId",d.price_list_name as "priceListName",
    case when ${access.allowNote} then m.note end note,coalesce(m.version,0) as "metadataVersion",${stars(access.actorId,'INVOICE',sql`d.id`)} starred`;
}

function filtersWhere(q:InvoiceFilters,access:InvoiceDirectoryAccess,ids?:readonly string[]) {
  const clauses:RawBuilder<unknown>[]=[sql`true`];
  if(q.from)clauses.push(sql`d.recorded_at>=${fromDate(q.from)}`);
  if(q.to)clauses.push(sql`d.recorded_at<${throughDate(q.to)}`);
  clauses.push(oneOf(sql`d.created_by`,[...(q.createdBy?[q.createdBy]:[]),...(q.creatorIds??[])],'uuid'));
  clauses.push(oneOf(sql`d.seller_id`,[...(q.sellerId?[q.sellerId]:[]),...(q.sellerIds??[])],'uuid'));
  if(q.sourceKind)clauses.push(sql`d.source_kind=${q.sourceKind}`);
  clauses.push(oneOf(sql`d.status`,[...(q.status?[q.status]:[]),...(q.statuses??[])]));
  if(q.hasReturn!==undefined)clauses.push(sql`d.has_return=${q.hasReturn}`);
  if(q.shipmentStates?.length)clauses.push(oneOf(sql`d.shipment_state`,q.shipmentStates));
  if(q.provinceCode)clauses.push(sql`d.province_code=${q.provinceCode}`);
  if(q.wardCode)clauses.push(sql`d.ward_code=${q.wardCode}`);
  if(q.paymentMethods?.length)clauses.push(sql`d.payment_methods && ${q.paymentMethods}::text[]`);
  // Legacy invoices without a saved price list snapshot are unknown, not the common list.
  const listId=sql`case when d.price_list_id is not null then d.price_list_id::text when d.price_list_name is not null then 'COMMON' end`;
  clauses.push(oneOf(sql`(${listId})`,[...(q.priceListId?[q.priceListId]:[]),...(q.priceListIds??[])]));
  if(q.starred!==undefined)clauses.push(sql`${stars(access.actorId,'INVOICE',sql`d.id`)}=${q.starred}`);
  if(q.code)clauses.push(matches(sql`d.code`,q.code));
  if(q.bookingCode)clauses.push(matches(sql`d.booking_code`,q.bookingCode));
  if(q.note)clauses.push(matches(sql`m.note`,q.note));
  if(q.customer)clauses.push(sql`(${matches(sql`d.customer_code`,q.customer)} or ${matches(sql`d.customer_name`,q.customer)})`);
  if(ids)clauses.push(oneOf(sql`d.id`,ids,'uuid'));
  return sql`where ${and(clauses)}`;
}

// Cùng công thức cho danh sách và chi tiết: nợ ghi lúc bán trừ hàng trả cấn nợ và tiền thu nợ còn hiệu lực.
const posReceivable=sql`(d.amount_vnd-coalesce((select sum(p.debt_offset_vnd) from sales_pos_return_postings p join sales_pos_returns r on r.id=p.return_id where r.invoice_id=i.id),0)
          -coalesce((select sum(a.amount_vnd) from customer_debt_allocations a where a.invoice_id=i.id
            and not exists(select 1 from customer_debt_receipt_reversals v where v.receipt_id=a.receipt_id)),0))::text`;
/** Còn phải thu của từng hóa đơn trong trang hoặc trong tệp xuất. Chưa đối chiếu được, đã hủy hoặc không phải Admin thì là null. */
const posReceivableAmount=(debt:string|null|undefined,row:Pick<Head,'paidVnd'|'totalVnd'|'exchangeCreditVnd'>)=>
  debt??(row.paidVnd!==null&&BigInt(row.paidVnd)+BigInt(row.exchangeCreditVnd??0)>=BigInt(row.totalVnd)?'0':null);
async function pageReceivables(trx:Transaction<Schema>,rows:Head[],access:InvoiceDirectoryAccess) {
  const found=new Map<string,string>();
  if(!seesMoney(access))return found;
  const pos=rows.filter(r=>r.sourceKind==='POS'),delivery=rows.filter(r=>r.sourceKind==='DELIVERY'&&r.status!=='CANCELLED'&&r.shipmentId);
  if(pos.length){
    const {rows:debts}=await sql<{id:string;amount:string}>`select i.id,${posReceivable} as amount
      from sales_pos_invoices i join sales_pos_receivables d on d.invoice_id=i.id where i.id=any(${pos.map(r=>r.id)}::uuid[])`.execute(trx);
    const owed=new Map(debts.map(d=>[d.id,d.amount]));
    for(const r of pos){
      // Bán thu đủ không ghi dòng nợ: chỉ coi là 0 khi tiền thu theo chứng từ đã đủ.
      const amount=posReceivableAmount(owed.get(r.id),r);
      if(amount!==null)found.set(r.id,amount);
    }
  }
  const proofs=await deliveryFinancialProofs(trx,delivery.map(r=>r.shipmentId!));
  for(const r of delivery){
    const proof=proofs.get(r.shipmentId!);
    if(proof)found.set(r.id,String(proof.debt));
  }
  return found;
}
type ReceivableKeys={debtIds:string[]|null;shipmentIds:string[]|null;unverified:number};
/** Gom khóa để cộng còn phải thu trên cả bộ lọc, đọc cùng lượt với các tổng khác. */
const receivableKeys=sql`array_agg(d.id) filter(where d.source_kind='POS' and d.has_debt) as "debtIds",
      array_agg(d.shipment_id) filter(where d.source_kind='DELIVERY' and d.status<>'CANCELLED' and d.shipment_id is not null) as "shipmentIds",
      (count(*) filter(where d.status<>'CANCELLED' and case when d.source_kind='POS'
        then coalesce(d.paid_vnd+coalesce(d.exchange_credit_vnd,0)<d.total_vnd,true) and not d.has_debt
        else d.shipment_id is null end))::int as unverified`;
/** Cùng quy tắc với pageReceivables. Chỉ cần một hóa đơn chưa đối chiếu được thì tổng là null, không cộng thiếu. */
async function totalReceivable(trx:Transaction<Schema>,keys:ReceivableKeys,access:InvoiceDirectoryAccess) {
  if(!seesMoney(access)||keys.unverified>0)return null;
  const delivery=await totalDeliveryReceivable(trx,keys.shipmentIds??[]);
  if(delivery===null)return null;
  let total=delivery;
  if(keys.debtIds?.length){
    const ids=keys.debtIds;
    const {rows:[pos]}=await sql<{amount:string}>`select (
      coalesce((select sum(d.amount_vnd) from sales_pos_receivables d where d.invoice_id=any(${ids}::uuid[])),0)
      -coalesce((select sum(p.debt_offset_vnd) from sales_pos_return_postings p join sales_pos_returns r on r.id=p.return_id where r.invoice_id=any(${ids}::uuid[])),0)
      -coalesce((select sum(a.amount_vnd) from customer_debt_allocations a where a.invoice_id=any(${ids}::uuid[])
        and not exists(select 1 from customer_debt_receipt_reversals v where v.receipt_id=a.receipt_id)),0)
    )::text amount`.execute(trx);
    total+=BigInt(pos!.amount);
  }
  return String(total);
}
/** Tiền đã thu và còn phải thu chỉ dành cho Admin; Staff xem được vận đơn vẫn không thấy hai số này. */
const seesMoney=(access:InvoiceDirectoryAccess)=>access.allowDelivery&&access.admin!==false;
const dto=(r:Head)=>{const {exchangeCreditVnd,...row}=r;return {...row,completedAt:r.completedAt.toISOString(),...(exchangeCreditVnd!==null?{exchangeCreditVnd}:{})};};
const totalsColumns=(access:InvoiceDirectoryAccess)=>sql`count(*)::int as total,
      coalesce(sum(d.total_vnd) filter(where d.status<>'CANCELLED'),0)::text as "totalVnd",
      coalesce(sum(d.goods_vnd) filter(where d.status<>'CANCELLED'),0)::text as "goodsVnd",
      coalesce(sum(d.shipping_vnd) filter(where d.status<>'CANCELLED'),0)::text as "shippingVnd",
      case when count(*) filter(where d.status<>'CANCELLED' and d.gross_vnd is null)>0 then null
        else coalesce(sum(d.gross_vnd) filter(where d.status<>'CANCELLED'),0)::text end as "grossVnd",
      case when count(*) filter(where d.status<>'CANCELLED' and d.gross_vnd is null)>0 then null
        else coalesce(sum(d.gross_vnd-d.goods_vnd) filter(where d.status<>'CANCELLED'),0)::text end as "discountVnd",
      case when not ${seesMoney(access)} or count(*) filter(where d.status<>'CANCELLED' and d.paid_vnd is null)>0 then null
        else coalesce(sum(d.paid_vnd) filter(where d.status<>'CANCELLED'),0)::text end as "paidVnd"`;
export function listInvoices(db:Kysely<Schema>,q:z.infer<typeof invoiceQuery>,access:InvoiceDirectoryAccess) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    // EXPLAIN on 40k invoices showed 666ms of JIT compilation alone for an
    // interactive total query. Avoid that cost in this transaction only.
    await sql`set local jit=off`.execute(trx);
    // Parallel workers each rebuilt the payment and line totals of all 30k POS invoices
    // (loops=3), so three processes did three times the work. One process is faster here.
    await sql`set local max_parallel_workers_per_gather=0`.execute(trx);
    // Đối chiếu từng vận đơn trên cả bộ lọc tốn thời gian: chỉ tính khi màn hình đang hiện cột này.
    const wantsReceivable=q.receivableTotal===true;
    const owed=async (keys:{[K in keyof ReceivableKeys]:ReceivableKeys[K]|undefined})=>wantsReceivable?{receivableVnd:await totalReceivable(trx,
      {debtIds:keys.debtIds??null,shipmentIds:keys.shipmentIds??null,unverified:keys.unverified??0},access)}:{};
    const matched=await collectMatchingLines(trx,access,q.product);
    const where=filtersWhere(q,access),needed={...filterFacts(q),...(matched?{matched}:{})};
    const broad=matched!==undefined&&(matched.POS===null||matched.DELIVERY===null);
    if(broad){
      // Resolve the broad matching set once, then reuse it for page keys and
      // totals (rather than doing the line-matching joins twice).
      const source=directorySource(access,{...needed,payments:needed.payments||seesMoney(access),gross:true,restrictBroad:true,receivable:wantsReceivable});
      type Key=Pick<Head,'id'|'sourceKind'>;
      const {rows:[count]}=await sql<Totals&Partial<ReceivableKeys>&{keys:Key[]}>`${matchingLines(access,q.product,matched)}, filtered as materialized (
        select d.id,d.source_kind,d.recorded_at,d.status,d.total_vnd,d.goods_vnd,d.shipping_vnd,d.gross_vnd,d.paid_vnd,d.exchange_credit_vnd,d.shipment_id,d.has_debt
        ${source} ${where}
      ) select ${totalsColumns(access)}${wantsReceivable?sql`,${receivableKeys}`:sql``},
        (select coalesce(jsonb_agg(jsonb_build_object('id',k.id,'sourceKind',k.source_kind) order by k.recorded_at desc,k.id desc,k.source_kind),'[]'::jsonb)
          from (select id,source_kind,recorded_at from filtered order by recorded_at desc,id desc,source_kind limit ${q.pageSize} offset ${(q.page-1)*q.pageSize}) k) keys
        from filtered d`.execute(trx);
      const {total,keys,debtIds,shipmentIds,unverified,...totals}=count!;
      const {rows:heads}=keys.length?await sql<Head>`select ${head(access)} ${directorySource(access,{...allFacts,ids:keys.map(k=>k.id)})}`.execute(trx):{rows:[]};
      const rows=keys.map(k=>heads.find(h=>h.id===k.id&&h.sourceKind===k.sourceKind)!);
      const receivables=await pageReceivables(trx,rows,access);
      return {items:rows.map(r=>({...dto(r),receivableVnd:receivables.get(r.id)??null})),total,totals:{...totals,...await owed({debtIds,shipmentIds,unverified})},page:q.page,pageSize:q.pageSize};
    }
    // Choose the page first, then resolve payments, links and line sums for those rows only.
    const {rows:keys}=await sql<Pick<Head,'id'|'sourceKind'>>`${matchingLines(access,q.product,matched)} select d.id,d.source_kind as "sourceKind" ${directorySource(access,needed)} ${where}
      order by d.recorded_at desc,d.id desc,d.source_kind limit ${q.pageSize} offset ${(q.page-1)*q.pageSize}`.execute(trx);
    const {rows:heads}=keys.length?await sql<Head>`select ${head(access)} ${directorySource(access,{...allFacts,ids:keys.map(k=>k.id)})}`.execute(trx):{rows:[]};
    const rows=keys.map(k=>heads.find(h=>h.id===k.id&&h.sourceKind===k.sourceKind)!);
    const source=directorySource(access,{...needed,payments:needed.payments||seesMoney(access),gross:true,receivable:wantsReceivable});
    const {rows:[count]}=await sql<Totals&Partial<ReceivableKeys>>`${matchingLines(access,q.product,matched)} select ${totalsColumns(access)}${wantsReceivable?sql`,${receivableKeys}`:sql``}
      ${source} ${where}`.execute(trx);
    const {total,debtIds,shipmentIds,unverified,...totals}=count!;
    const receivables=await pageReceivables(trx,rows,access);
    return {items:rows.map(r=>({...dto(r),receivableVnd:receivables.get(r.id)??null})),total,totals:{...totals,...await owed({debtIds,shipmentIds,unverified})},page:q.page,pageSize:q.pageSize};
  });
}
export async function exportInvoices(db:Kysely<Schema>,input:z.infer<typeof invoiceExportInput>,access:InvoiceDirectoryAccess) {
  const {rows,receivables}=await db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const matched=await collectMatchingLines(trx,access,input.filters.product);
    const where=filtersWhere(input.filters,access,input.scope==='selected'?input.ids:undefined);
    const {rows}=await sql<Head>`${matchingLines(access,input.filters.product,matched)} select ${head(access)} ${directorySource(access,{...allFacts,...(matched?{matched}:{}),...(input.scope==='selected'?{ids:input.ids}:{})})} ${where}
      order by d.recorded_at desc,d.id desc,d.source_kind limit ${exportLimit+1}`.execute(trx);
    if(rows.length>exportLimit)throw new Problem(422,'EXPORT_LIMIT','Tối đa 50.000 dòng; hãy thu hẹp bộ lọc.');
    if(input.scope==='selected'&&rows.length!==input.ids.length)throw new Problem(409,'INVOICE_SELECTION_CHANGED','Danh sách chọn đã thay đổi hoặc không được phép xem.');
    return {rows,receivables:await pageReceivables(trx,rows,access)};
  });
  const file=await renderTableExport(input.format,['Mã hóa đơn','Nguồn','Trạng thái','Ghi nhận','Mã khách','Khách hàng','Người bán','Người tạo',
    'Tiền hàng trước giảm VND','Giảm giá VND','Tiền hàng VND','Phí giao VND','Tổng tiền VND',...(seesMoney(access)?['Đã thu theo chứng từ VND','Còn phải thu VND']:[]),'Bảng giá',...(access.bookingLink?['Mã phiếu đặt']:[]),...(access.allowNote?['Ghi chú']:[])],
    rows.map(r=>[r.code,sourceLabels[r.sourceKind],statusLabels[r.status],r.completedAt,r.customerCode,r.customerName,r.sellerName,r.createdByName,
      r.grossVnd,r.discountVnd,r.goodsVnd,r.shippingVnd,r.totalVnd,...(seesMoney(access)?[r.paidVnd,receivables.get(r.id)??null]:[]),r.priceListName,...(access.bookingLink?[r.bookingCode]:[]),...(access.allowNote?[r.note]:[])]),
    'Hóa đơn',{textColumns:[0,4,...(access.bookingLink?[seesMoney(access)?16:14]:[])],decimalAmountColumns:[8,9,10,11,12,...(seesMoney(access)?[13,14]:[])],numericCsv:true});
  await db.insertInto('audit_logs').values({actor_id:access.actorId,entity_id:'00000000-0000-4000-8000-000000000104',action:'sales.invoice_export',
    details:JSON.stringify({format:input.format,scope:input.scope,count:rows.length})}).execute();
  return {...file,name:'HoaDon.'+input.format};
}
const statusLabels:Record<Head['status'],string>={PROCESSING:'Đang xử lý',COMPLETED:'Hoàn thành',FAILED_DELIVERY:'Không giao được',CANCELLED:'Đã hủy'};

export function invoiceFilterOptions(db:Kysely<Schema>,access:InvoiceDirectoryAccess) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const source=directorySource(access,{});
    const {rows:creators}=await sql<{id:string;name:string;active:boolean}>`select distinct d.created_by id,d.created_by_name name,
      (u.active and not exists(select 1 from employees e where e.user_id=u.id and not e.active)) active
      ${source} join users u on u.id=d.created_by order by name,id`.execute(trx);
    const {rows:priceLists}=await sql<{id:string;name:string;active:boolean}>`select id,name,active from (
      select distinct on (coalesce(d.price_list_id::text,'COMMON')) coalesce(d.price_list_id::text,'COMMON') id,d.price_list_name name,
        (d.price_list_id is null or (p.active and now()>=p.starts_at and now()<p.ends_at)) active
        ${source} left join sale_price_lists p on p.id=d.price_list_id where d.price_list_name is not null
        order by coalesce(d.price_list_id::text,'COMMON'),d.recorded_at desc,d.id desc
      ) options order by name,id`.execute(trx);
    return {creators,priceLists};
  });
}

export function readInvoice(db:Kysely<Schema>,id:string,access:InvoiceDirectoryAccess,kind?:z.infer<typeof sourceKind>) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const {rows}=await sql<Head>`select ${head(access)} ${directorySource(access,{...allFacts,ids:[id]})} where d.id=${id}
      and (${kind??null}::text is null or d.source_kind=${kind??null})`.execute(trx);
    const row=rows[0];
    if(!row||rows.length!==1)throw new Problem(404,'INVOICE_NOT_FOUND','Không tìm thấy hóa đơn.');
    if(row.sourceKind==='POS'){
      const {rows:lines}=await sql<Line>`select l.id,l.product_id as "productId",case when p.active or ${access.allowInactiveProducts===true} then p.sku end as "currentSku",l.sku,l.name,l.unit_name as "unitName",l.unit_factor as factor,
        quantity,quantity_base as "quantityBase",unit_price_vnd::text as "unitPriceVnd",l.original_unit_price_vnd::text as "originalUnitPriceVnd",coalesce(net_vnd,quantity::numeric*unit_price_vnd)::text as "netVnd",
        case when ${access.allowNote} then line_note end note
        from sales_pos_invoice_lines l left join products p on p.id=l.product_id where l.invoice_id=${id} order by (select b.position from booking_merge_line_sources m join booking_lines b on b.id=m.new_line_id where m.new_line_id=l.booking_line_id) nulls last,l.sku,l.unit_name,l.id`.execute(trx);
      const {rows:[extra]}=await sql<{receivableVnd:string|null;store:Store|null}>`
        select ${posReceivable} as "receivableVnd",
          case when p.invoice_id is not null then jsonb_build_object('name',p.name,'address',p.address,'phone',p.phone) end as store
        from sales_pos_invoices i left join sales_pos_receivables d on d.invoice_id=i.id left join sales_pos_print_profiles p on p.invoice_id=i.id where i.id=${id}`.execute(trx);
      return {...dto(row),lines,...extra!,receivableVnd:seesMoney(access)?posReceivableAmount(extra!.receivableVnd,row):null};
    }
    const {rows:lines}=await sql<Line>`select l.id,l.product_id as "productId",case when p.active or ${access.allowInactiveProducts===true} then p.sku end as "currentSku",l.sku,l.name,l.unit_name as "unitName",l.factor,
      quantity,quantity_base as "quantityBase",unit_price_vnd::text as "unitPriceVnd",l.original_unit_price_vnd::text as "originalUnitPriceVnd",coalesce(net_vnd,quantity::numeric*unit_price_vnd)::text as "netVnd",line_note note
      from delivery_invoice_lines l left join products p on p.id=l.product_id where l.invoice_id=${id} order by (select b.position from booking_merge_line_sources m join booking_lines b on b.id=m.new_line_id where m.new_line_id=l.booking_line_id) nulls last,l.sku,l.unit_name,l.id`.execute(trx);
    const {rows:[profile]}=await sql<{store:Store|null}>`select case when jsonb_typeof(snapshot->'brand')='object' then
      jsonb_build_object('name',snapshot#>>'{brand,name}','address',snapshot#>>'{brand,addressLine}','phone',snapshot#>>'{brand,phone}') end store
      from print_documents where kind='DELIVERY_INVOICE' and source_id=${id} order by source_version,format limit 1`.execute(trx);
    // Null rather than inventing debt if legacy shipment sources cannot be verified.
    let receivableVnd:string|null=null;
    if(seesMoney(access)&&row.shipmentId&&row.status!=='CANCELLED'){
      const proof=(await deliveryFinancialProofs(trx,[row.shipmentId])).get(row.shipmentId);
      if(proof)receivableVnd=String(proof.debt);
    }
    return {...dto(row),lines,store:profile?.store??null,receivableVnd};
  });
}

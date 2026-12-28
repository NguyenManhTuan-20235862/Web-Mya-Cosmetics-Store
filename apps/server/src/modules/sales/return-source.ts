import {salesRefundForQuantity} from '../../platform/sales-pricing.js';
import {sql,type Kysely,type Transaction} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';

const uuid=z.uuid().toLowerCase();
export const returnLines=z.array(z.strictObject({invoiceLineId:uuid,quantity:z.number().int().min(1).max(2147483647)}))
  .min(1).max(100).refine(lines=>new Set(lines.map(l=>l.invoiceLineId)).size===lines.length);
export type ReturnLines=z.infer<typeof returnLines>;
type DB=Transaction<Schema>;
type Invoice={id:string;code:string;warehouseId:string;totalVnd:string;customerId:string|null;debtCustomerId:string|null;
  cashId:string|null;bankId:string|null;cashVnd:string;bankVnd:string;originalDebtVnd:string;depositVnd:string;bookingId:string|null;exchangeCreditVnd:string};
type Line={invoiceLineId:string;sku:string;name:string;unitName:string;productId:string;factor:number;quantitySold:number;
  unitPriceVnd:string;netVnd:string;soldBase:number;returnedBase:string;returnedUnits:string;damagedUnits:string;movementId:string|null;cost:string|null};

const invalid=()=>new Problem(409,'SALES_RETURN_SOURCE_UNVERIFIED','Hóa đơn hoặc dòng xuất gốc chưa đủ dữ liệu để trả.');

export async function posReturnSource(trx:DB,id:string,lock=false) {
  // Direct POS and completed manual bookings share original invoice and stock movement lineage.
  const {rows:[invoice]}=await sql<Invoice>`select i.id,i.code,i.total_vnd::text as "totalVnd",i.warehouse_id as "warehouseId",
    i.customer_id as "customerId",d.customer_id as "debtCustomerId",i.cash_account_id as "cashId",t.bank_account_id as "bankId",
    coalesce(t.cash_vnd,(select sum(e.amount_vnd) from cashbook_cash_entries e where e.invoice_id=i.id),0)::text as "cashVnd",
    coalesce(t.bank_vnd,0)::text as "bankVnd",coalesce(d.amount_vnd,0)::text as "originalDebtVnd",
    coalesce((select credit_vnd from sales_exchanges x where x.new_invoice_id=i.id),0)::text as "exchangeCreditVnd",b.id as "bookingId",coalesce((select sum(a.amount_vnd) from cashbook_deposit_allocations a where a.invoice_id=i.id),0)::text as "depositVnd"
    from sales_pos_invoices i left join sales_pos_tenders t on t.invoice_id=i.id left join sales_pos_receivables d on d.invoice_id=i.id
    left join bookings b on b.completed_invoice_id=i.id
    where i.id=${id} and (t.invoice_id is not null or b.id is not null)
      and (b.id is null or (b.status='COMPLETED' and b.origin_order_code is null and b.customer_id is not distinct from i.customer_id))
      and (b.id is not null or not exists(select 1 from cashbook_deposit_allocations a where a.invoice_id=i.id))
    ${lock?sql`for update of i`:sql``}`.execute(trx);
  if(!invoice) throw invalid();
  if(invoice.debtCustomerId!==null&&invoice.debtCustomerId!==invoice.customerId) throw invalid();
  const {rows}=await sql<Line>`select l.id as "invoiceLineId",l.sku,l.name,l.unit_name as "unitName",l.product_id as "productId",
    l.unit_factor as factor,l.quantity as "quantitySold",l.quantity_base as "soldBase",l.unit_price_vnd::text as "unitPriceVnd",coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd)::text as "netVnd",
    m.id as "movementId",m.unit_cost::text as cost,
    coalesce((select sum(x.delta) from stock_movements x where x.source_movement_id=m.id),0)::text as "returnedBase",
    coalesce((select sum(rl.quantity) from sales_pos_return_lines rl where rl.invoice_line_id=l.id),0)::text as "returnedUnits",
    coalesce((select sum(rl.quantity) from sales_pos_return_lines rl where rl.invoice_line_id=l.id and not rl.sellable),0)::text as "damagedUnits"
    from sales_pos_invoice_lines l left join stock_movements m on m.document_id=l.invoice_id and m.line_id=l.id
      and m.kind='POS_SALE' and m.document_type='POS_INVOICE' and m.warehouse_id=${invoice.warehouseId}
      and m.product_id=l.product_id and m.delta=-l.quantity_base
    where l.invoice_id=${id} order by l.id`.execute(trx);
  if(!rows.length||new Set(rows.map(l=>l.invoiceLineId)).size!==rows.length||
    rows.reduce((value,l)=>value+BigInt(l.netVnd),0n)!==BigInt(invoice.totalVnd)) throw invalid();
  return {invoice,lines:rows.map(l=>{
    if(l.movementId===null||l.cost===null) throw invalid();
    const base=BigInt(l.returnedBase),units=BigInt(l.returnedUnits),factor=BigInt(l.factor);
    // Refuse inconsistent history rather than granting a second return allowance.
    if(base<0n||base>BigInt(l.soldBase)||base!==(units-BigInt(l.damagedUnits))*factor) throw invalid();
    return {...l,movementId:l.movementId,quantityRemaining:l.quantitySold-Number(units)};
  })};
}

export function returnOptions(db:Kysely<Schema>,id:string) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const {invoice,lines}=await posReturnSource(trx,id);
    return {invoiceId:invoice.id,invoiceCode:invoice.code,lines:lines.map(l=>({
      invoiceLineId:l.invoiceLineId,sku:l.sku,name:l.name,unitName:l.unitName,factor:l.factor,
      quantitySold:l.quantitySold,quantityRemaining:l.quantityRemaining,unitPriceVnd:l.unitPriceVnd,netVnd:l.netVnd,
    }))};
  });
}

export function calculateReturn(source:Awaited<ReturnType<typeof posReturnSource>>,requested:ReturnLines) {
  const byId=new Map(source.lines.map(l=>[l.invoiceLineId,l]));
  let value=0n;
  const lines=requested.map(item=>{
    const line=byId.get(item.invoiceLineId);
    if(!line) throw new Problem(422,'SALES_RETURN_LINE_INVALID','Dòng hàng không thuộc hóa đơn gốc.');
    if(item.quantity>line.quantityRemaining) throw new Problem(409,'SALES_RETURN_EXCEEDS_SOURCE','Số lượng trả vượt lượng còn lại của dòng bán.');
    const netVnd=salesRefundForQuantity({quantity:line.quantitySold,netVnd:line.netVnd},line.quantitySold-line.quantityRemaining,item.quantity);
    value+=BigInt(netVnd);
    return {...item,productId:line.productId,quantityBase:item.quantity*line.factor,sourceMovementId:line.movementId,netVnd};
  });
  return {value,lines};
}

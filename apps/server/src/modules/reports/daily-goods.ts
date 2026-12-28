import {sql,type Transaction} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {dailyInvoiceFilter,creatorFilter,canLinkInvoice,type DailyFilters} from './daily-filters.js';
import {reportMaxRows,type ReportActor} from './contract.js';
import type {ReportProjection} from './snapshots.js';

type Line={id:string;code:string;at:Date;kind:string;sku:string;name:string;productId:string;units:string;amount:string;cost:string|null;sourceId:string;sourceKind:'invoice'|'sales-return'|'shipment';creator:string};
const scaled=(cost:string)=>BigInt(cost.replace('.',''));
const decimal=(value:bigint)=> {
  const sign=value<0n?'-':'',digits=(value<0n?-value:value).toString().padStart(7,'0');
  return sign+digits.slice(0,-6)+'.'+digits.slice(-6);
};

export async function readDailyGoods(trx:Transaction<Schema>,scope:{owner:string|null;money:boolean},admin:boolean,
  lower:Date,upper:Date,at:Date,sku:string|undefined,filters:DailyFilters={},actor?:ReportActor):Promise<ReportProjection>{
  const {owner,money}=scope;
  const {rows}=await sql<Line>`
    with events as (
      select l.id,i.code,i.completed_at as at,'Bán tại quầy'::text as kind,l.sku,l.name,l.product_id,i.warehouse_id,
        l.quantity_base::bigint as units,coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd) as amount,
        i.id as document_id,l.id as line_id,'POS_SALE'::text as movement_kind,'POS_INVOICE'::text as document_type,null::uuid as source_id,i.id source_doc,'invoice'::text source_kind,i.created_by creator,true sellable
      from sales_pos_invoices i join sales_pos_invoice_lines l on l.invoice_id=i.id
      where i.completed_at>=${lower} and i.completed_at<${upper} and (${owner}::uuid is null or i.created_by=${owner}) and ${dailyInvoiceFilter(filters,'POS',sql`i.created_by`,at)}
      union all
      select rl.id,r.code,r.completed_at,'Trả hàng bán',l.sku,l.name,l.product_id,i.warehouse_id,
        -rl.quantity_base::bigint,-coalesce(rl.net_vnd,rl.quantity::numeric*l.unit_price_vnd),r.id,rl.id,'SALES_RETURN','SALES_RETURN',rl.source_movement_id,r.id,'sales-return',r.created_by,rl.sellable
      from sales_pos_returns r join sales_pos_return_lines rl on rl.return_id=r.id
      join sales_pos_invoice_lines l on l.id=rl.invoice_line_id and l.invoice_id=r.invoice_id
      join sales_pos_invoices i on i.id=l.invoice_id
      where r.completed_at>=${lower} and r.completed_at<${upper} and (${owner}::uuid is null or r.created_by=${owner}) and ${dailyInvoiceFilter(filters,'POS',sql`r.created_by`,at)}
      union all
      select l.id,i.code,i.created_at,'Bán giao hàng',l.sku,l.name,l.product_id,i.warehouse_id,
        l.quantity_base::bigint,coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd),h.id,l.id,'PICKUP','SHIPMENT',null::uuid,h.id,'shipment',i.created_by,true
      from delivery_invoices i join shipments h on h.invoice_id=i.id join delivery_invoice_lines l on l.invoice_id=i.id
      where i.created_at>=${lower} and i.created_at<${upper} and i.status<>'CANCELLED'
        and (${owner}::uuid is null or i.created_by=${owner}) and ${dailyInvoiceFilter(filters,'DELIVERY',sql`i.created_by`,at)}
      union all
      select x.source_movement_id,h.code,r.received_at,'Chuyển hoàn',l.sku,l.name,l.product_id,i.warehouse_id,
        -x.good_quantity::bigint*l.factor,-round(coalesce(l.net_vnd,l.quantity::numeric*l.unit_price_vnd)*x.good_quantity/l.quantity),h.id,l.id,'DELIVERY_RETURN','SHIPMENT',x.source_movement_id,h.id,'shipment',r.actor_id,true
      from shipment_returns r join shipments h on h.id=r.shipment_id join delivery_invoices i on i.id=h.invoice_id
      join shipment_return_items x on x.shipment_id=r.shipment_id
      join delivery_invoice_lines l on l.id=x.invoice_line_id and l.invoice_id=i.id
      where r.received_at>=${lower} and r.received_at<${upper} and i.status<>'CANCELLED' and x.good_quantity>0
        and (${owner}::uuid is null or r.actor_id=${owner}) and ${dailyInvoiceFilter(filters,'DELIVERY',sql`r.actor_id`,at)}
        and not exists(select 1 from delivery_sales_returns dr where dr.shipment_id=r.shipment_id and dr.kind='CARRIER_RETURN')
      union all
      select x.id,r.code,r.posted_at,'Trả hàng giao',l.sku,l.name,l.product_id,i.warehouse_id,
        -x.quantity_base::bigint,-x.net_vnd,case when r.kind='CARRIER_RETURN' then h.id else r.id end,
        case when r.kind='CARRIER_RETURN' then l.id else x.id end,'DELIVERY_RETURN','SHIPMENT',x.source_movement_id,h.id,'shipment',r.actor_id,x.sellable
      from delivery_sales_returns r join delivery_sales_return_lines x on x.return_id=r.id join shipments h on h.id=r.shipment_id
      join delivery_invoices i on i.id=h.invoice_id join delivery_invoice_lines l on l.id=x.invoice_line_id and l.invoice_id=i.id
      where r.posted_at>=${lower} and r.posted_at<${upper} and (${owner}::uuid is null or r.actor_id=${owner}) and ${dailyInvoiceFilter(filters,'DELIVERY',sql`r.actor_id`,at)}
      union all select l.id,q.code,q.posted_at,'Trả nhanh',l.sku,l.name,l.product_id,q.warehouse_id,
        -l.quantity_base::bigint,-l.net_vnd,q.id,l.id,'QUICK_RETURN','QUICK_RETURN',null::uuid,q.id,'sales-return',q.actor_id,l.sellable
      from quick_sales_returns q join quick_sales_return_lines l on l.return_id=q.id where q.posted_at>=${lower} and q.posted_at<${upper} and ${admin}
        and ${!filters.customerId&&!filters.sellerId&&!filters.sellerIds?.length&&(!filters.saleMethod||filters.saleMethod==='POS')} and ${creatorFilter(filters,sql`q.actor_id`)}
        and (${filters.paymentMethod??null}::text is null or exists(select 1 from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id where e.quick_return_id=q.id and a.kind=${filters.paymentMethod??null}))
    )
    select e.id,e.code,e.at,e.kind,e.sku,e.name,e.product_id as "productId",e.units::text as units,e.amount::text as amount,cost.value as cost,e.source_doc "sourceId",e.source_kind "sourceKind",e.creator
    from events e left join lateral (
      select case when ${admin} and not e.sellable then '0.000000' when count(*)=1 then (min(m.unit_cost)*e.units)::text end as value
      from stock_movements m where ${admin} and m.document_type=e.document_type and m.kind=e.movement_kind
        and m.document_id=e.document_id and m.line_id=e.line_id and m.warehouse_id=e.warehouse_id and m.product_id=e.product_id
        and m.delta=-e.units and m.source_movement_id is not distinct from e.source_id and m.occurred_at<${at}
    ) cost on true where (${sku??null}::text is null or lower(e.sku)=lower(${sku??null}))
    limit ${reportMaxRows+1}`.execute(trx);

  if(rows.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ hoặc lọc theo mã SKU.');
  const groups=new Map<string,{sku:string;latest:number;units:bigint}>();
  let totalCost:bigint|null=0n, total=0n;
  for(const row of rows) {
    const g=groups.get(row.productId);
    const latest=+row.at;
    const choose=!g||latest>g.latest||(latest===g.latest&&row.sku<g.sku);
    groups.set(row.productId,{sku:choose?row.sku:g.sku,latest:choose?latest:g.latest,units:(g?.units??0n)+BigInt(row.units)});
    total+=BigInt(row.amount);
    if(admin)totalCost=row.cost===null||totalCost===null?null:totalCost+scaled(row.cost);
  }
  if(groups.size>1000)throw new Problem(422,'REPORT_TOO_LARGE','Có hơn 1.000 SKU. Thu hẹp kỳ hoặc lọc theo mã SKU.');
  const labels=new Map<string,number>();
  const stats=[...groups.values()].sort((a,b)=>a.sku.localeCompare(b.sku,'vi')||String(a.units).localeCompare(String(b.units)))
    .map(g=>{const n=(labels.get(g.sku)??0)+1;labels.set(g.sku,n);
      return {label:'Bán ròng · '+g.sku+(n===1?'':' ('+n+')'),value:g.units.toString()};});
  if(admin)stats.unshift(
    {label:'Giá vốn ròng (VND)',value:totalCost===null?'N/A':decimal(totalCost)},
    {label:'Lợi nhuận gộp (VND)',value:totalCost===null?'N/A':decimal(total*1_000_000n-totalCost)},
  );
  return {money,columns:[{label:'SKU',money:false},{label:'Tên hàng trên chứng từ',money:false},
    {label:'SL ròng (đơn vị cơ sở)',money:false,numeric:true},...(admin?[{label:'Giá vốn (VND)',money:false,numeric:true}]:[])],
    stats,notes:['Số lượng ròng quy về đơn vị cơ sở theo từng SKU, không cộng gộp các mặt hàng khác nhau.',
      'Hóa đơn tính theo ngày bán. Hàng chuyển hoàn chỉ trừ số lượng thực nhận tốt đã ghi nhận.',
      ...(admin?['Giá vốn dùng biến động kho đúng dòng chứng từ; N/A khi chưa xuất kho hoặc chưa có nguồn khớp.']:[]),
      ...(owner?['Chỉ gồm chứng từ do tài khoản này tạo.']:[])],
    rows:rows.map(row=>({id:row.id,code:row.code,label:row.kind,at:row.at.toISOString(),amountVnd:money?row.amount:null,
      values:[row.sku,row.name,row.units,...(admin?[row.cost]:[])],
      ...((row.sourceKind==='invoice'?!!actor&&canLinkInvoice(actor,row.creator):admin)?{source:{kind:row.sourceKind,id:row.sourceId}}:{})}))};
}

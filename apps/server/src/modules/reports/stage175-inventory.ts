import {sql,type Kysely} from 'kysely';
import type {Schema,StockMovementKind} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {requireAdmin} from '../identity/permissions.js';
import {readShipmentLedgerSources} from '../inventory/shipment-ledger-source.js';
import {reportMaxRows,reportWindow,type ReportActor,type ReportInput} from './contract.js';
import {goodsMatch} from './goods-search.js';
import type {ReportProjection,ReportSource} from './snapshots.js';

type StockSummary={productId:string;sku:string;name:string;unitId:string|null;unit:string|null;opening:string;received:string;issued:string;closing:string;avgCost:string|null;value:string|null;verified:boolean};
type StockDetail={id:string;sku:string;name:string;unit:string|null;warehouse:string;kind:StockMovementKind;documentId:string;documentCode:string|null;sourceKind:ReportSource['kind']|null;sourceId:string|null;version:number;before:number;after:number;delta:number;at:Date};
const labels={
 RECEIPT:'Nhập hàng',STOCKTAKE:'Kiểm kho',POS_SALE:'Bán tại quầy',PICKUP:'Lấy hàng giao',
 SALES_RETURN:'Trả hàng bán',PURCHASE_RETURN:'Trả hàng nhập',DELIVERY_RETURN:'Chuyển hoàn',OPENING:'Tồn đầu kỳ',QUICK_RETURN:'Trả nhanh',
} satisfies Record<StockMovementKind,string>;
const numeric=(label:string)=>({label,money:false,numeric:true});
const text=(label:string)=>({label,money:false});
const unitName=(unit:string|null)=>unit??'Chưa ghi nhận';
const missingSource=(skus:readonly string[])=>new Problem(409,'REPORT_SOURCE_UNVERIFIED','Sổ kho không khớp số dư hoặc thứ tự thời điểm ở mã '+skus.slice(0,5).join(', ')
 +(skus.length>5?' và '+(skus.length-5)+' mã khác':'')+'; cần đối soát trước khi lập báo cáo.');
const tooLarge=()=>new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ hoặc bộ lọc hàng hóa.');
const byProduct=(input:ReportInput)=>sql`with recursive categories_in_scope(id) as (
 select id from categories where id=any(${input.categoryIds??[]}::uuid[])
 union select c.id from categories c join categories_in_scope parent on c.parent_id=parent.id
 ), eligible as materialized (
 select p.id,p.sku,p.name,p.created_at,p.base_unit_id,u.name unit
 from products p left join units u on u.id=p.base_unit_id
 where (${!input.categoryIds?.length} or p.category_id in(select id from categories_in_scope))
   and ${goodsMatch(input.sku,sql`p.sku`,sql`p.name`)}
 )`;

/**
 * Use only the immutable physical ledger to reconstruct historical quantities
 * and costs. Current balances are a consistency proof, not a source of past
 * quantities or cost. A cutoff must be a complete prefix of ledger versions;
 * otherwise an apparently valid partial sum could conceal a temporal gap.
 */
async function readStockSummary(db:Kysely<Schema>,input:ReportInput,lower:Date,upper:Date,period:boolean){
 const {rows}=await sql<StockSummary>`
 ${byProduct(input)}, events as materialized (
  select m.warehouse_id,m.product_id,
   count(*) whole_count,coalesce(sum(m.delta),0) whole_delta,
   count(*) filter(where m.occurred_at<${upper}) close_count,
   coalesce(max(m.balance_version) filter(where m.occurred_at<${upper}),0) close_version,
   coalesce(sum(m.delta) filter(where m.occurred_at<${upper}),0) closing,
   count(*) filter(where m.occurred_at<${lower}) open_count,
   coalesce(max(m.balance_version) filter(where m.occurred_at<${lower}),0) open_version,
   coalesce(sum(m.delta) filter(where m.occurred_at<${lower}),0) opening,
   coalesce(sum(m.delta) filter(where m.occurred_at>=${lower} and m.occurred_at<${upper} and m.delta>0),0) received,
   coalesce(-sum(m.delta::bigint) filter(where m.occurred_at>=${lower} and m.occurred_at<${upper} and m.delta<0),0) issued
  from stock_movements m join eligible p on p.id=m.product_id
  group by m.warehouse_id,m.product_id
 ), states as materialized (
  select b.product_id,b.warehouse_id,coalesce(e.close_version,0) close_version,
   coalesce(e.closing,0) closing,coalesce(e.opening,0) opening,coalesce(e.received,0) received,coalesce(e.issued,0) issued,
   c.avg_cost_after cost,
   (b.version=coalesce(e.whole_count,0) and b.on_hand=coalesce(e.whole_delta,0)
     and (b.version=0 or (f.id is not null and f.quantity_after=b.on_hand and f.avg_cost_after is not distinct from b.avg_cost))
     and coalesce(e.close_count,0)=coalesce(e.close_version,0) and coalesce(e.closing,0)=coalesce(c.quantity_after,0)
     and (not ${period} or (coalesce(e.open_count,0)=coalesce(e.open_version,0) and coalesce(e.opening,0)=coalesce(o.quantity_after,0)
        and coalesce(e.opening,0)+coalesce(e.received,0)-coalesce(e.issued,0)=coalesce(e.closing,0)))) verified
  from stock_balances b join eligible p on p.id=b.product_id
  left join events e on e.warehouse_id=b.warehouse_id and e.product_id=b.product_id
  left join stock_movements c on c.warehouse_id=b.warehouse_id and c.product_id=b.product_id and c.balance_version=e.close_version
  left join stock_movements o on o.warehouse_id=b.warehouse_id and o.product_id=b.product_id and o.balance_version=e.open_version
  left join stock_movements f on f.warehouse_id=b.warehouse_id and f.product_id=b.product_id and f.balance_version=b.version
 )
 select p.id "productId",p.sku,p.name,p.base_unit_id "unitId",p.unit,
  coalesce(sum(s.opening),0)::text opening,coalesce(sum(s.received),0)::text received,
  coalesce(sum(s.issued),0)::text issued,coalesce(sum(s.closing),0)::text closing,
  case when count(distinct s.cost)=1 and count(*) filter(where s.close_version>0 and s.cost is null)=0
   then min(s.cost)::text end "avgCost",
  case when count(*) filter(where s.closing<>0 and s.cost is null)>0 then null
   else round(coalesce(sum(s.closing::numeric*s.cost),0),6)::text end value,
  coalesce(bool_and(s.verified),true) verified
 from eligible p left join states s on s.product_id=p.id
 group by p.id,p.sku,p.name,p.base_unit_id,p.unit,p.created_at
 -- A product with no movement does not acquire a historical existence merely
 -- because it is present in today's catalog; a real opening is proof of existence.
 having p.created_at<${upper} or coalesce(sum(s.close_version),0)>0
 order by p.sku,p.id limit ${reportMaxRows+1}`.execute(db);
 if(rows.length>reportMaxRows)throw tooLarge();
 const broken=rows.filter(r=>!r.verified).map(r=>r.sku);
 if(broken.length)throw missingSource(broken);
 return rows;
}

function unitsOf(rows:readonly StockSummary[]){
 const groups=new Map<string,StockSummary[]>();
 for(const r of rows)if(r.unitId&&r.unit){const group=groups.get(r.unitId)??[];group.push(r);groups.set(r.unitId,group);}
 return groups;
}
function inventoryStats(rows:readonly StockSummary[],period:boolean){
 const stats=[{label:'Số SKU',value:String(rows.length)}];
 if(!period)stats.push(
  {label:'SKU tồn âm',value:String(rows.filter(r=>BigInt(r.closing)<0n).length)},
  {label:'SKU thiếu giá vốn',value:String(rows.filter(r=>r.value===null).length)},
 );
 for(const group of unitsOf(rows).values()){
  const sum=(key:'opening'|'received'|'issued'|'closing')=>String(group.reduce((a,r)=>a+BigInt(r[key]),0n)),u=group[0]!.unit!;
  if(period)stats.push({label:'Tồn đầu · '+u,value:sum('opening')},{label:'Nhập · '+u,value:sum('received')},
   {label:'Xuất · '+u,value:sum('issued')},{label:'Tồn cuối · '+u,value:sum('closing')});
  else stats.push({label:'Tồn · '+u,value:sum('closing')});
 }
 return stats;
}
function inventoryTop(rows:readonly StockSummary[]){
 const top:NonNullable<ReportProjection['quantityTop']>[number][]=[];
 for(const [unitId,group] of unitsOf(rows)){
  top.push(...group.sort((a,b)=>BigInt(a.closing)>BigInt(b.closing)?-1:BigInt(a.closing)<BigInt(b.closing)?1:
    a.sku.localeCompare(b.sku,'vi')||a.productId.localeCompare(b.productId)).slice(0,10)
   .map(r=>({label:r.sku+' · '+r.name,unit:r.unit!,unitKey:unitId,quantity:r.closing})));
 }
 return top;
}

/** A link is evidence of a matching source identity, never a requirement to
 * include a physical stock movement. Missing legacy document codes get the
 * original recorded UUID, not a guessed document or an invented code. */
async function readStockDetails(db:Kysely<Schema>,actor:ReportActor,input:ReportInput,lower:Date,upper:Date){
 const {rows}=await sql<StockDetail>`
 ${byProduct(input)}, chosen as materialized (
  select m.id,m.product_id,m.warehouse_id,m.kind,m.document_id,m.line_id,m.document_type,m.source_movement_id,m.receipt_line_id,
   m.balance_version,m.quantity_before,m.quantity_after,m.delta,m.occurred_at,
   p.sku,p.name,p.unit,w.name warehouse
  from stock_movements m join eligible p on p.id=m.product_id join warehouses w on w.id=m.warehouse_id
  where m.occurred_at>=${lower} and m.occurred_at<${upper}
  order by m.occurred_at,p.sku,p.id,m.warehouse_id,m.balance_version,m.id limit ${reportMaxRows+1}
 )
 select m.id,m.sku,m.name,m.unit,m.warehouse,m.kind,m.document_id "documentId",m.balance_version version,
  m.quantity_before before,m.quantity_after after,m.delta,m.occurred_at at,
  coalesce(receipt.code,stocktake.code,invoice.code,salet.code,pret.code,quick.code) "documentCode",
  case when receipt.id is not null then 'purchase-receipt' when stocktake.id is not null then 'stocktake'
    when invoice.id is not null then 'invoice' when salet.id is not null or quick.id is not null then 'sales-return'
    when pret.id is not null then 'purchase-return' end "sourceKind",
  coalesce(receipt.id,stocktake.id,invoice.id,salet.id,pret.id,quick.id) "sourceId"
 from chosen m
 left join purchase_receipt_lines rl on m.kind='RECEIPT' and m.document_type='PURCHASE_RECEIPT' and rl.id=m.receipt_line_id
   and rl.id=m.line_id and rl.receipt_id=m.document_id and rl.product_id=m.product_id and rl.quantity_base=m.delta
 left join purchase_receipts receipt on receipt.id=rl.receipt_id and receipt.warehouse_id=m.warehouse_id and receipt.status='COMPLETED'
 left join stocktake_lines sl on m.kind='STOCKTAKE' and m.document_type='STOCKTAKE' and sl.id=m.line_id and sl.stocktake_id=m.document_id and sl.product_id=m.product_id
 left join stocktakes stocktake on stocktake.id=sl.stocktake_id and stocktake.warehouse_id=m.warehouse_id and stocktake.status='BALANCED'
 left join sales_pos_invoice_lines il on m.kind='POS_SALE' and m.document_type='POS_INVOICE' and il.id=m.line_id and il.invoice_id=m.document_id and il.product_id=m.product_id and -il.quantity_base=m.delta
 left join sales_pos_invoices invoice on invoice.id=il.invoice_id and invoice.warehouse_id=m.warehouse_id
 left join sales_pos_return_lines tl on m.kind='SALES_RETURN' and m.document_type='SALES_RETURN' and tl.id=m.line_id and tl.return_id=m.document_id
   and tl.source_movement_id=m.source_movement_id and tl.quantity_base=m.delta
 left join sales_pos_invoice_lines original on original.id=tl.invoice_line_id and original.product_id=m.product_id
 left join sales_pos_invoices original_invoice on original_invoice.id=original.invoice_id and original_invoice.warehouse_id=m.warehouse_id
 left join sales_pos_returns salet on salet.id=tl.return_id and salet.invoice_id=original_invoice.id
 left join purchase_return_lines pl on m.kind='PURCHASE_RETURN' and m.document_type='PURCHASE_RETURN' and pl.id=m.line_id and pl.return_id=m.document_id and pl.product_id=m.product_id
   and pl.source_movement_id=m.source_movement_id and -pl.quantity_base=m.delta
 left join purchase_returns pret on pret.id=pl.return_id and pret.warehouse_id=m.warehouse_id and pret.status='RETURNED'
 left join quick_sales_return_lines ql on m.kind='QUICK_RETURN' and m.document_type='QUICK_RETURN' and ql.id=m.line_id and ql.return_id=m.document_id
   and ql.product_id=m.product_id and ql.quantity_base=m.delta and ql.sellable
 left join quick_sales_returns quick on quick.id=ql.return_id and quick.warehouse_id=m.warehouse_id
 order by m.occurred_at,m.sku,m.product_id,m.warehouse_id,m.balance_version,m.id`.execute(db);
 if(rows.length>reportMaxRows)throw tooLarge();
 const shipments=await readShipmentLedgerSources(db,actor,rows.filter(r=>r.kind==='PICKUP'||r.kind==='DELIVERY_RETURN').map(r=>r.id));
 return rows.map(r=>{
  const s=shipments.get(r.id),source=s?{kind:'shipment' as const,id:s.id}:r.sourceKind&&r.sourceId?{kind:r.sourceKind,id:r.sourceId}:undefined;
  return {id:r.id,code:s?.code??r.documentCode??(r.kind==='OPENING'?labels.OPENING:r.documentId),label:r.sku+' · '+r.name,at:r.at.toISOString(),amountVnd:null,
   ...(source?{source}:{}),values:[unitName(r.unit),r.warehouse,labels[r.kind],String(r.version),String(r.before),String(Math.max(r.delta,0)),String(Math.max(-r.delta,0)),String(r.after)]};
 });
}

export async function readInventoryReport(db:Kysely<Schema>,actor:ReportActor,input:ReportInput,at:Date):Promise<ReportProjection>{
 requireAdmin(actor);
 const {lower,upper}=reportWindow(input,at),valueMode=input.report==='GOODS_STOCK_VALUE',detailMode=input.report==='GOODS_STOCK_DETAIL';
 return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
  await sql`set local statement_timeout='8s'`.execute(trx);await sql`set local jit=off`.execute(trx);
  const facts=await readStockSummary(trx,input,lower,upper,!valueMode),stats=inventoryStats(facts,!valueMode);
  const anchor=new Date(+upper-1).toISOString();
  const commonNotes=['Số lượng tính theo đơn vị cơ sở của từng mã hàng, không cộng chung các đơn vị khác nhau. Gồm cả hàng ngừng kinh doanh.',
   'Chỉ lấy số đã ghi sổ kho; phiếu tạm, phiếu đặt và thanh toán không làm đổi tồn.'];
  if(detailMode)return {money:false,columns:[text('ĐVT cơ sở'),text('Kho'),text('Loại chứng từ'),numeric('Lần ghi sổ'),
   numeric('Tồn trước'),numeric('Nhập'),numeric('Xuất'),numeric('Tồn sau')],stats,
   notes:[...commonNotes,'Xếp theo thời điểm ghi sổ; cùng thời điểm thì theo mã hàng, kho và lần ghi sổ. Tồn đầu kỳ không có chứng từ; chứng từ thiếu mã thì ghi ID nguồn.'],
   rows:await readStockDetails(trx,actor,input,lower,upper)};
  const quantityTop=inventoryTop(facts);
  if(valueMode)return {money:true,amountLabel:'Giá trị kho (VND)',columns:[text('ĐVT cơ sở'),numeric('Tồn'),{label:'Giá vốn cuối kỳ (VND)',money:true,numeric:true}],stats,quantityTop,
   notes:[...commonNotes,'Tính đến hết ngày cuối kỳ, hoặc đến lúc lập nếu ngày đó chưa hết. Dùng giá vốn sau lần ghi sổ cuối cùng trước thời điểm này; tồn âm vẫn được tính.',
    'Tổng giá trị cộng số tiền chính xác đến 6 chữ số thập phân, không làm tròn từng mã hàng. Còn tồn mà thiếu giá vốn thì hiện N/A, không coi là 0. Các kho có giá vốn khác nhau thì không tự tính giá bình quân. Hết tồn thì giá trị là 0.'],
   rows:facts.map(r=>({id:r.productId,code:r.sku,label:r.name,at:anchor,amountVnd:r.value,unit:unitName(r.unit),source:{kind:'product',id:r.productId},values:[unitName(r.unit),r.closing,r.avgCost]}))};
  return {money:false,columns:[text('ĐVT cơ sở'),numeric('Tồn đầu'),numeric('Nhập'),numeric('Xuất'),numeric('Tồn cuối')],stats,quantityTop,
   notes:[...commonNotes,'Tồn đầu là tồn ngay trước khi bắt đầu kỳ. Nhập là tổng lượng tăng, xuất là tổng lượng giảm trong kỳ; kiểm kho chỉ tính phần chênh lệch. Tồn cuối = tồn đầu + nhập − xuất.'],
   rows:facts.map(r=>({id:r.productId,code:r.sku,label:r.name,at:anchor,amountVnd:null,unit:unitName(r.unit),source:{kind:'product',id:r.productId},values:[unitName(r.unit),r.opening,r.received,r.issued,r.closing]}))};
 });
}

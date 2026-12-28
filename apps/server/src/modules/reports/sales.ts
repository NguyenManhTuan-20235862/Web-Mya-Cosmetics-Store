import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {requireAdmin} from '../identity/permissions.js';
import {invoiceSettlement} from '../cashbook/invoice-settlement.js';
import {verifiedPosDebtAllocations} from '../cashbook/pos-debt-receipts.js';
import {deliveryTenderEvents} from '../cashbook/delivery-revenue.js';
import {reportMaxRows,reportWindow,type ReportActor,type ReportInput} from './contract.js';
import type {ReportProjection} from './snapshots.js';
import {reportRowId} from './stage173-groups.js';
import {pendingPickupNotes,salesEvents,salesCostCtes,decimal,micros,margin} from './sales-proof.js';
import {readSalesDiscounts} from './sales-discounts.js';

type Source={partyLinkId:string|null;partyId:string|null;partyCode:string|null;partyName:string|null;id:string;code:string;at:Date;kind:string;amount:string;collected:string|null;due:string|null;cost:string|null;offset:string|null;refund:string|null;refundRemaining:string|null;seller:string|null;sourceId:string;sourceKind:'invoice'|'shipment'|'sales-return'};
type PartySource=Pick<Source,'partyLinkId'|'partyId'|'partyCode'|'partyName'|'at'|'kind'|'amount'|'cost'>&{shipmentId:string|null};
const moneyColumn=(label:string)=>({label,money:true});
const decimalColumn=(label:string)=>({label,money:false,numeric:true});
export async function readSalesReport(db:Kysely<Schema>,actor:ReportActor,input:ReportInput,at:Date):Promise<ReportProjection>{
 requireAdmin(actor);
 const mode=String(input.report),customer=mode.startsWith('CUSTOMER_'),employee=mode.startsWith('EMPLOYEE_')||mode==='SALES_EMPLOYEES';
 if(mode==='SALES_DISCOUNTS')return readSalesDiscounts(db,actor,input,at);if(!['SALES_TIME','SALES_GROSS_PROFIT','SALES_RETURNS','CUSTOMER_SALES','CUSTOMER_PROFIT','EMPLOYEE_SALES','EMPLOYEE_PROFIT','SALES_EMPLOYEES'].includes(mode))throw new Problem(422,'REPORT_MODE_INVALID','Chế độ báo cáo bán hàng không hợp lệ.');
 const profit=mode==='SALES_GROSS_PROFIT'||mode.endsWith('_PROFIT'),returns=mode==='SALES_RETURNS';
 const {lower,upper}=reportWindow(input,at),sellers=input.sellerIds??(input.sellerId?[input.sellerId]:[]),creators=input.creatorIds??(input.creatorId?[input.creatorId]:[]);
 return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
  await sql`set local statement_timeout = '8s'`.execute(trx);
  // 31-day source proof still hit the app timeout with JIT enabled after removing
  // the repeated scan; the identical plan without JIT took <0.4s on the fixture.
  await sql`set local jit=off`.execute(trx);
  const selection=sql`with events as materialized (${salesEvents(lower,upper,returns)}), selected as materialized (
   select * from events e where (${input.customerId??null}::uuid is null or e.customer_id=${input.customerId??null}::uuid) and (${!input.customerWalkIn} or e.customer_id is null)
   and (${sellers.length===0} or e.seller_id=any(${sellers}::uuid[])) and (${creators.length===0} or e.actor_id=any(${creators}::uuid[]))
   and (${input.saleMethod??null}::text is null or case when e.kind in ('POS','POS_RETURN','QUICK_RETURN') then 'POS' else 'DELIVERY' end=${input.saleMethod??null})
   limit ${reportMaxRows+1}
  )`;
  // Party totals are sale-date events, not collection/debt/refund projections.
  // Keep the exact source selection/cost proof and skip all financial joins
  // whose columns are not used by the grouped report.
  if(customer||employee){
    const parties=customer?sql`e.customer_id as "partyId",c.id as "partyLinkId",c.code as "partyCode",case when e.customer_id is null then 'Khách lẻ' else coalesce(c.name,'Chưa xác định') end as "partyName"`
      :sql`coalesce(emp.id,e.seller_id) as "partyId",emp.id as "partyLinkId",emp.code as "partyCode",coalesce(emp.display_name,u.display_name,e.seller_name,'Chưa xác định') as "partyName"`;
    const partyJoin=customer?sql`left join customers c on c.id=e.customer_id`:sql`left join employees emp on (emp.id=e.seller_id or emp.user_id=e.seller_id) left join users u on u.id=e.seller_id`;
    const {rows}=await sql<PartySource>`${selection}${profit?sql`, ${salesCostCtes(at,true)}`:sql``}
      select e.at,e.kind,e.shipment_id as "shipmentId",e.amount::text as amount,${parties},${profit?sql`ct.cost::text`:sql`null::text`} as cost
      from selected e ${partyJoin} ${profit?sql`left join cost_totals ct on ct.event_id=e.id`:sql``}`.execute(trx);
    if(rows.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ báo cáo bán hàng.');
    const report=projectPartySales(rows,profit,customer);
    return profit?{...report,notes:[...await pendingPickupNotes(trx,rows.filter(r=>r.kind==='DELIVERY'&&r.cost===null).map(r=>r.shipmentId),at),...report.notes]}:report;
  }
  const {rows}=await sql<Source>`${selection}, settled as materialized (${invoiceSettlement} where i.id in (select id from selected where kind='POS')),
  pos_alloc as materialized (select invoice_id,sum(amount_vnd) amount from (${verifiedPosDebtAllocations(at)}) allocations where invoice_id in (select id from selected where kind='POS') group by invoice_id),
  delivery_paid as materialized (select invoice_id,sum(amount) amount,sum(cash_amount) gross,bool_and(valid) valid from (${deliveryTenderEvents(new Date(0),at,undefined,{lower,upper})}) t where invoice_id in(select id from selected where kind='DELIVERY') group by invoice_id),
  ${salesCostCtes(at,profit)} select e.id,e.code,e.at,e.kind,e.amount::text as amount,
   case when ${customer} then e.customer_id when ${employee} then coalesce(emp.id,e.seller_id) end as "partyId",
   case when ${customer} then c.id when ${employee} then emp.id end as "partyLinkId",
   case when ${customer} then c.code when ${employee} then emp.code end as "partyCode",
   case when ${customer} then case when e.customer_id is null then 'Khách lẻ' else coalesce(c.name,'Chưa xác định') end when ${employee} then coalesce(emp.display_name,u.display_name,e.seller_name,'Chưa xác định') end as "partyName",e.seller_name as seller,e.source_kind as "sourceKind",e.source_id as "sourceId",ct.cost::text as cost,
   case when e.kind='POS' and s.balanced and coalesce(po.amount,0)+coalesce(pa.amount,0)<=coalesce(d.amount_vnd,0) then (e.amount-coalesce(d.amount_vnd,0)+coalesce(pa.amount,0)-coalesce((select x.credit_vnd from sales_exchanges x where x.new_invoice_id=e.id),0))::text
    when e.kind='DELIVERY' and coalesce(dp.valid,true) and proof.amount=coalesce(dp.gross,0) and proof.amount<=i.total_vnd-coalesce(dro.amount,0) then coalesce(dp.amount,0)::text end collected,
   case when e.kind='POS' and s.balanced and coalesce(po.amount,0)+coalesce(pa.amount,0)<=coalesce(d.amount_vnd,0) then (coalesce(d.amount_vnd,0)-coalesce(po.amount,0)-coalesce(pa.amount,0))::text
    when e.kind='DELIVERY' and coalesce(dp.valid,true) and proof.amount=coalesce(dp.gross,0) and proof.amount<=i.total_vnd-coalesce(dro.amount,0) then greatest(e.amount-coalesce(dro.amount,0)-coalesce(dp.amount,0),0)::text end due,
   case when p.return_id is not null then p.debt_offset_vnd::text when dr.id is not null then dr.debt_offset_vnd::text when e.kind='QUICK_RETURN' then '0' when e.kind='LEGACY_CARRIER' then (-e.amount)::text end as "offset",
   case when p.return_id is not null and rp.valid and rp.amount<=p.refund_due_vnd then rp.amount::text when dr.id is not null and rd.valid and rd.amount<=dr.refund_due_vnd then rd.amount::text when e.kind='QUICK_RETURN' then coalesce(qp.amount,0)::text when e.kind='LEGACY_CARRIER' then '0' end refund,
   case when p.return_id is not null and rp.valid and rp.amount<=p.refund_due_vnd then (p.refund_due_vnd-rp.amount)::text when dr.id is not null and rd.valid and rd.amount<=dr.refund_due_vnd then (dr.refund_due_vnd-rd.amount)::text when e.kind='QUICK_RETURN' then (-e.amount-coalesce(qp.amount,0))::text when e.kind='LEGACY_CARRIER' then '0' end "refundRemaining"
   from selected e left join lateral (select -sum(v.amount_vnd) amount from cashbook_cash_entries v where v.quick_return_id=e.id and v.posted_at<${at}) qp on e.kind='QUICK_RETURN' left join customers c on c.id=e.customer_id and ${customer} left join employees emp on (emp.id=e.seller_id or emp.user_id=e.seller_id) and ${employee} left join users u on u.id=e.seller_id and ${employee} left join cost_totals ct on ct.event_id=e.id left join settled s on s.id=e.id left join sales_pos_receivables d on d.invoice_id=s.id left join pos_alloc pa on pa.invoice_id=s.id
   left join lateral (select sum(p.debt_offset_vnd) amount from sales_pos_returns r join sales_pos_return_postings p on p.return_id=r.id where r.invoice_id=s.id and r.completed_at<${at}) po on true
   left join delivery_invoices i on i.id=e.id and e.kind='DELIVERY' left join delivery_paid dp on dp.invoice_id=i.id
   left join lateral (select coalesce(sum(x.debt_offset_vnd),0)+coalesce((select old.cod_reduction_vnd from shipment_returns old where old.shipment_id=e.shipment_id and old.received_at<${at} and not exists(select 1 from delivery_sales_returns y where y.shipment_id=e.shipment_id and y.kind='CARRIER_RETURN')),0) amount from delivery_sales_returns x where e.kind='DELIVERY' and x.shipment_id=e.shipment_id and x.posted_at<${at}) dro on e.kind='DELIVERY'
   left join lateral (select case when coalesce(sum(src.amount_vnd) filter(where src.source_kind='COD'),0)=coalesce((select sum(a.gross_vnd) from delivery_cod_allocations a join delivery_cod_batches batch on batch.id=a.batch_id where a.shipment_id=e.shipment_id and batch.posted_at<${at}),0) and coalesce(sum(src.amount_vnd) filter(where src.source_kind='DEPOSIT'),0)=i.deposit_vnd and coalesce(sum(src.amount_vnd) filter(where src.source_kind='PREPAYMENT'),0)=i.prepaid_vnd then coalesce(sum(src.amount_vnd),0) end amount from delivery_refund_sources src join cashbook_cash_entries v on v.id=src.receipt_id where e.kind='DELIVERY' and src.shipment_id=e.shipment_id and v.posted_at<${at} and (src.source_kind<>'DEPOSIT' or exists(select 1 from cashbook_delivery_deposit_allocations a where a.invoice_id=i.id and a.receipt_id=src.receipt_id and a.amount_vnd=src.amount_vnd and a.posted_at<${at} and (a.released_at is null or a.released_at>=${at})))) proof on e.kind='DELIVERY'
   left join sales_pos_return_postings p on p.return_id=e.id and e.kind='POS_RETURN'
   left join delivery_sales_returns dr on dr.id=e.id and e.kind='DELIVERY_RETURN'
   left join lateral (select coalesce(-sum(v.amount_vnd),0) amount,coalesce(bool_and(v.amount_vnd<0 and (xr.voucher_id is not null or (x.voucher_id is not null and src.receipt_id is not null)) and not exists(select 1 from cashbook_cash_entries z where z.reverses_id=v.id)),true) valid from cashbook_cash_entries v left join sales_pos_return_disbursements x on x.voucher_id=v.id and x.return_id=e.id left join sales_pos_refund_sources src on src.receipt_id=x.receipt_id and src.invoice_id=e.invoice_id left join sales_exchange_refunds_verified xr on xr.voucher_id=v.id and xr.pos_return_id=e.id where e.kind='POS_RETURN' and v.return_id=e.id and v.posted_at<${at}) rp on e.kind='POS_RETURN'
   left join lateral (select coalesce(-sum(v.amount_vnd),0) amount,coalesce(bool_and(v.amount_vnd<0 and (xr.voucher_id is not null or (x.voucher_id is not null and src.source_id is not null)) and not exists(select 1 from cashbook_cash_entries z where z.reverses_id=v.id)),true) valid from cashbook_cash_entries v left join delivery_sales_return_disbursements x on x.voucher_id=v.id and x.return_id=e.id left join delivery_refund_origins src on src.shipment_id=e.shipment_id and src.source_id=coalesce(x.receipt_id,x.carrier_shortfall_id) left join sales_exchange_refunds_verified xr on xr.voucher_id=v.id and xr.delivery_return_id=e.id where e.kind='DELIVERY_RETURN' and v.delivery_sales_return_id=e.id and v.posted_at<${at}) rd on e.kind='DELIVERY_RETURN'`.execute(trx);
  if(rows.length>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ báo cáo bán hàng.');
  const cols=returns?[moneyColumn('Giảm công nợ (VND)'),moneyColumn('Đã hoàn (VND)'),moneyColumn('Còn phải hoàn (VND)'),{label:'Người bán gốc',money:false}]:[moneyColumn('Đã thu tiền hàng (VND)'),moneyColumn('Còn phải thu tiền hàng (VND)'),...(profit?[decimalColumn('Giá vốn ròng (VND)'),decimalColumn('Lợi nhuận gộp (VND)'),decimalColumn('Tỷ suất gộp (%)')]:[])];
  const labels:Record<string,string>={POS:'Hóa đơn tại quầy',DELIVERY:'Hóa đơn giao hàng',POS_RETURN:'Trả hàng bán',DELIVERY_RETURN:'Trả hàng giao',LEGACY_CARRIER:'Chuyển hoàn',QUICK_RETURN:'Trả nhanh'};
  let sales=0n,cost:bigint|null=0n;const projected=rows.map(r=>{const revenue=BigInt(r.amount);sales+=revenue;const c=r.cost===null?null:micros(r.cost),g=c===null?null:revenue*1_000_000n-c;if(cost!==null)cost=c===null?null:cost+c;
   return {id:r.id,code:r.code,label:labels[r.kind]!,at:r.at.toISOString(),amountVnd:returns?String(-revenue):r.amount,source:{kind:r.sourceKind,id:r.sourceId},values:returns?[r.offset,r.refund,r.refundRemaining,r.seller??'Chưa ghi nhận']:[r.collected,r.due,...(profit?[c===null?null:decimal(c),g===null?null:decimal(g),margin(revenue,g)]:[])]};});
  const gross=cost===null?null:sales*1_000_000n-cost;
  const pending=profit?await pendingPickupNotes(trx,rows.filter(r=>r.kind==='DELIVERY'&&r.cost===null).map(r=>r.sourceId),at):[];
  return {money:true,amountLabel:returns?'Giá trị hàng trả (VND)':'Doanh thu thuần (VND)',columns:cols,rows:projected,notes:[...pending,'Theo ngày ghi nhận hóa đơn/phiếu trả (giờ Việt Nam); không tính phí giao hàng thu khách.','Đã thu và còn phải thu theo nguồn tiền xác minh đến lúc lập báo cáo; không trừ phiếu hoàn thực chi vào khoản đã thu của hóa đơn; không tính phần bù đổi hàng như tiền mới thu.',...(profit?['Giá vốn theo biến động kho gốc; thiếu giá vốn hoặc chưa xuất kho hiển thị N/A, không thay bằng 0. Biểu đồ là doanh thu thuần; lợi nhuận gộp không trừ chi phí vận hành.']:[]),...(returns?['Giá trị trả hàng, giảm công nợ và hoàn tiền thực chi là ba khoản riêng; không gồm trả nhà cung cấp. Phần bù hàng đổi không tạo thêm tiền thu/chi.']:[])],...(profit?{stats:[{label:'Giá vốn ròng (VND)',value:cost===null?'N/A':decimal(cost)},{label:'Lợi nhuận gộp (VND)',value:gross===null?'N/A':decimal(gross)},{label:'Tỷ suất gộp (%)',value:margin(sales,gross)??'N/A'}]}:{})} as ReportProjection;
 });
}


// Same source event selection/cost proof as SALES_TIME/SALES_GROSS_PROFIT.
// Never attribute a return to the clerk processing it.
function projectPartySales(rows:readonly PartySource[],profit:boolean,customer:boolean):ReportProjection{
 const groups=new Map<string,{linkId:string|null;code:string;label:string;at:Date;sales:bigint;returns:bigint;cost:bigint|null}>();
 let revenue=0n,totalSales=0n,totalReturns=0n,totalCost:bigint|null=0n;
 for(const r of rows){
   const key=r.partyId??(customer?'walk-in':'unknown-seller');
   const group=groups.get(key)??{linkId:r.partyLinkId,code:r.partyCode??'',label:r.partyName??(customer?'Khách lẻ':'Chưa xác định'),at:r.at,sales:0n,returns:0n,cost:0n};
   if(group.at<r.at){group.at=r.at;group.label=r.partyName??group.label;}
   const amount=BigInt(r.amount),c=r.cost===null?null:micros(r.cost);
   if(r.kind==='POS'||r.kind==='DELIVERY'){group.sales+=amount;totalSales+=amount;}else{group.returns-=amount;totalReturns-=amount;}
   if(profit){group.cost=group.cost===null||c===null?null:group.cost+c;totalCost=totalCost===null||c===null?null:totalCost+c;}
   revenue+=amount;groups.set(key,group);
 }
 const net=(g:{sales:bigint;returns:bigint})=>g.sales-g.returns;
 const totalProfit=totalCost===null?null:revenue*1_000_000n-totalCost;
 const moneyText=(v:bigint|null)=>v===null?'N/A':decimal(v);
 return {money:true,amountLabel:'Doanh thu thuần (VND)',...(profit?{topLabel:'Lợi nhuận gộp (VND)'}:{}),columns:[moneyColumn('Doanh thu (VND)'),moneyColumn('Giá trị trả (VND)'),...(profit?[decimalColumn('Giá vốn ròng (VND)'),decimalColumn('Lợi nhuận gộp (VND)'),decimalColumn('Tỷ suất gộp (%)')]:[])],
   notes:['Theo ngày bán và ngày ghi nhận trả (giờ Việt Nam), không tính phí giao hoặc thực thu.',customer?'Khách lẻ gộp một dòng.':'Hàng trả tính cho người bán trên hóa đơn gốc, không phải người nhận trả.',...(profit?['N/A: thiếu giá vốn lịch sử hoặc chưa xuất kho; không coi là 0.']:[])],
   stats:[{label:customer?'Số khách':'Số người bán',value:String(groups.size)},{label:'Doanh thu (VND)',value:String(totalSales)},{label:'Giá trị trả (VND)',value:String(totalReturns)},...(profit?[{label:'Giá vốn ròng (VND)',value:moneyText(totalCost)},{label:'Lợi nhuận gộp (VND)',value:moneyText(totalProfit)},{label:'Tỷ suất gộp (%)',value:margin(revenue,totalProfit)??'N/A'}]:[])],
   rows:[...groups].sort(([a,x],[b,y])=>net(x)>net(y)?-1:net(x)<net(y)?1:x.code.localeCompare(y.code,'vi')||a.localeCompare(b)).map(([key,g])=>{
     const amount=net(g),gross=g.cost===null?null:amount*1_000_000n-g.cost;
     return {id:reportRowId(key),code:g.code,label:g.label,at:g.at.toISOString(),amountVnd:String(amount),...(g.linkId&&g.code?{source:{kind:customer?'customer' as const:'employee' as const,id:g.linkId}}:{}),...(profit?{topAmount:gross===null?null:decimal(gross)}:{}),values:[String(g.sales),String(g.returns),...(profit?[g.cost===null?null:decimal(g.cost),gross===null?null:decimal(gross),margin(amount,gross)]:[])]};
   })};
}

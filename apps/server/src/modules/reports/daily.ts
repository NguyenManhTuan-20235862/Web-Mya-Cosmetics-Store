import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {invoiceSettlement} from '../cashbook/invoice-settlement.js';
import {reportMaxRows,reportScope,reportWindow,type ReportActor,type ReportInput} from './contract.js';
import {verifiedPosDebtAllocations} from '../cashbook/pos-debt-receipts.js';
import {deliveryTenderEvents} from '../cashbook/delivery-revenue.js';
import {readDailyCash} from './daily-cash.js';
import {readDailyGoods} from './daily-goods.js';
import {dailyInvoiceFilter,creatorFilter,canLinkInvoice,type DailyFilters} from './daily-filters.js';
import {forbidden} from '../identity/permissions.js';
import type {ReportProjection} from './snapshots.js';

type DailySourceRow={id:string;code:string;label:string;at:Date;amountVnd:string;collected:string|null;due:string|null;shipping:string|null;carrierFee:string|null;codGross:string|null;sourceId:string;sourceKind:'invoice'|'sales-return'|'shipment';creator:string};
const moneyColumns=[
  {label:'Đã thu tiền hàng (VND)',money:true},{label:'Còn phải thu tiền hàng (VND)',money:true},
  {label:'Phí giao đã thu (VND)',money:true},{label:'Phí hãng đã chi (VND)',money:true},{label:'COD gross thực nhận (VND)',money:true},
];

export async function readDailyReport(db:Kysely<Schema>,actor:ReportActor,input:ReportInput,at:Date):Promise<ReportProjection> {
  const {owner,money}=reportScope(actor,input.report);
  const filters:DailyFilters=input;
  if(filters.paymentMethod&&!money)throw forbidden();
  const {lower,upper}=reportWindow(input,at);
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    await sql`set local statement_timeout = '8s'`.execute(trx);
    if(input.report==='DAILY_CASH')return readDailyCash(trx,owner,lower,upper,filters,actor.role==='ADMIN');
    if(input.report==='DAILY_GOODS')return readDailyGoods(trx,{owner,money},actor.role==='ADMIN',lower,upper,at,input.sku,filters,actor);
    const {rows}=await sql<DailySourceRow>`
      with pos as materialized (
        select i.id,i.created_by,i.code,i.completed_at,i.total_vnd
        from sales_pos_invoices i where i.completed_at>=${lower} and i.completed_at<${upper}
          and (${owner}::uuid is null or i.created_by=${owner}) and ${dailyInvoiceFilter(filters,'POS',sql`i.created_by`,at)}
      ), settled as (
        ${invoiceSettlement}
        where ${money} and i.id in (select id from pos)
      ), delivery_goods_paid as materialized (
        select invoice_id,sum(amount) amount,sum(cash_amount) gross,bool_and(valid) valid from (${deliveryTenderEvents(new Date(0),at,undefined,{lower,upper})}) eligible where ${money} group by invoice_id
      )
      select id,code,label,at,"amountVnd",collected,due,shipping,"carrierFee","codGross","sourceId","sourceKind",creator from (
        select i.id,i.code,'Hóa đơn tại quầy'::text as label,i.completed_at as at,i.total_vnd::text as "amountVnd",
          case when s.balanced and coalesce(off.amount,0)+coalesce(paid.amount,0)<=coalesce(d.amount_vnd,0)
            then (i.total_vnd-coalesce(d.amount_vnd,0)+coalesce(paid.amount,0)-coalesce((select x.credit_vnd from sales_exchanges x where x.new_invoice_id=i.id),0))::text end as collected,
          case when s.balanced and coalesce(off.amount,0)+coalesce(paid.amount,0)<=coalesce(d.amount_vnd,0)
            then (coalesce(d.amount_vnd,0)-coalesce(off.amount,0)-coalesce(paid.amount,0))::text end as due,
          null::text shipping,null::text "carrierFee",null::text "codGross",i.id "sourceId",'invoice'::text "sourceKind",i.created_by creator
        from pos i left join settled s on s.id=i.id
        left join sales_pos_receivables d on s.id=d.invoice_id
        left join lateral (
          select sum(p.debt_offset_vnd) as amount from sales_pos_returns r
          join sales_pos_return_postings p on p.return_id=r.id
          where r.invoice_id=s.id and r.completed_at < ${at}
        ) off on true
        left join lateral (
          select sum(a.amount_vnd) as amount from (${verifiedPosDebtAllocations(at)}) a where a.invoice_id=s.id
        ) paid on true
        union all
        select r.id,r.code,'Phiếu trả hàng bán',r.completed_at,(-r.refund_vnd)::text,null,null,null,null,null,r.id,'sales-return',r.created_by
        from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id where r.completed_at>=${lower} and r.completed_at<${upper}
          and (${owner}::uuid is null or r.created_by=${owner}) and ${dailyInvoiceFilter(filters,'POS',sql`r.created_by`,at)}
        union all
        select i.id,i.code,'Hóa đơn giao hàng',i.created_at,i.goods_vnd::text,
          case when ${money} and coalesce(goods_paid.valid,true) and paid.amount=coalesce(goods_paid.gross,0) and paid.amount<=i.total_vnd-coalesce(r.cod_reduction_vnd,0) then coalesce(goods_paid.amount,0)::text end,
          case when ${money} and coalesce(goods_paid.valid,true) and paid.amount=coalesce(goods_paid.gross,0) and paid.amount<=i.total_vnd-coalesce(r.cod_reduction_vnd,0) then greatest(i.goods_vnd-coalesce(r.cod_reduction_vnd,0)-coalesce(goods_paid.amount,0),0)::text end,
          case when ${money} and coalesce(goods_paid.valid,true) and paid.amount=coalesce(goods_paid.gross,0) then (paid.amount-coalesce(goods_paid.amount,0))::text end,
          case when ${money} and coalesce(goods_paid.valid,true) and paid.amount=coalesce(goods_paid.gross,0) then cod.fee::text end,
          case when ${money} and coalesce(goods_paid.valid,true) and paid.amount=coalesce(goods_paid.gross,0) then cod.gross::text end,h.id,'shipment',i.created_by
        from delivery_invoices i join shipments h on h.invoice_id=i.id
        left join lateral (select coalesce(sum(x.debt_offset_vnd),0)+coalesce((select old.cod_reduction_vnd from shipment_returns old where old.shipment_id=h.id and old.received_at<${at} and not exists(select 1 from delivery_sales_returns y where y.shipment_id=h.id and y.kind='CARRIER_RETURN')),0) as cod_reduction_vnd
          from delivery_sales_returns x where x.shipment_id=h.id and x.posted_at<${at}) r on true
        left join lateral (
          select case when
            coalesce(sum(src.amount_vnd) filter(where src.source_kind='COD'),0)=coalesce((select sum(a.gross_vnd)
              from delivery_cod_allocations a join delivery_cod_batches b on b.id=a.batch_id where a.shipment_id=h.id and b.posted_at<${at}),0)
            and coalesce(sum(src.amount_vnd) filter(where src.source_kind='DEPOSIT'),0)=i.deposit_vnd
            and coalesce(sum(src.amount_vnd) filter(where src.source_kind='PREPAYMENT'),0)=i.prepaid_vnd
            then coalesce(sum(src.amount_vnd),0) end as amount
          from delivery_refund_sources src join cashbook_cash_entries e on e.id=src.receipt_id
          where ${money} and src.shipment_id=h.id and e.posted_at<${at} and (
            src.source_kind<>'DEPOSIT' or exists(select 1 from cashbook_delivery_deposit_allocations a
              where a.invoice_id=i.id and a.receipt_id=src.receipt_id and a.amount_vnd=src.amount_vnd
                and a.posted_at<${at} and (a.released_at is null or a.released_at>=${at})))
        ) paid on true
        left join delivery_goods_paid goods_paid on goods_paid.invoice_id=i.id
        left join lateral (select coalesce(sum(a.fee_vnd),0) fee,coalesce(sum(a.gross_vnd),0) gross from delivery_cod_allocations a join delivery_cod_batches b on b.id=a.batch_id where a.shipment_id=h.id and b.posted_at<${at}) cod on true
        where i.status<>'CANCELLED' and i.created_at>=${lower} and i.created_at<${upper}
          and (${owner}::uuid is null or i.created_by=${owner}) and ${dailyInvoiceFilter(filters,'DELIVERY',sql`i.created_by`,at)}
        union all
        select h.id,h.code,'Chuyển hoàn giao hàng',r.received_at,(-r.cod_reduction_vnd)::text,null,null,null,null,null,h.id,'shipment',r.actor_id
        from shipment_returns r join shipments h on h.id=r.shipment_id join delivery_invoices i on i.id=h.invoice_id
        where i.status<>'CANCELLED' and r.received_at>=${lower} and r.received_at<${upper}
          and (${owner}::uuid is null or r.actor_id=${owner}) and ${dailyInvoiceFilter(filters,'DELIVERY',sql`r.actor_id`,at)}
          and not exists(select 1 from delivery_sales_returns x where x.shipment_id=r.shipment_id and x.kind='CARRIER_RETURN')
        union all
        select r.id,r.code,'Trả hàng giao',r.posted_at,(-r.return_value_vnd)::text,null,null,null,null,null,h.id,'shipment',r.actor_id
        from delivery_sales_returns r join shipments h on h.id=r.shipment_id join delivery_invoices i on i.id=h.invoice_id where r.posted_at>=${lower} and r.posted_at<${upper}
          and (${owner}::uuid is null or r.actor_id=${owner}) and ${dailyInvoiceFilter(filters,'DELIVERY',sql`r.actor_id`,at)}
        union all select q.id,q.code,'Trả nhanh',q.posted_at,(-q.return_value_vnd)::text,null,null,null,null,null,q.id,'sales-return',q.actor_id
        from quick_sales_returns q where q.posted_at>=${lower} and q.posted_at<${upper} and ${actor.role==='ADMIN'}
          and ${!filters.customerId&&!filters.sellerId&&!filters.sellerIds?.length&&(!filters.saleMethod||filters.saleMethod==='POS')}
          and ${creatorFilter(filters,sql`q.actor_id`)}
          and (${filters.paymentMethod??null}::text is null or exists(select 1 from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id where e.quick_return_id=q.id and a.kind=${filters.paymentMethod??null}))
      ) source limit ${reportMaxRows+1}`.execute(trx);
    return {columns:money?moneyColumns:[],money,notes:[
      'Doanh thu theo ngày ghi nhận; không phải tiền thực thu trong kỳ. Phí giao hàng không tính vào doanh thu.',
      'Đã thu là tiền hàng đã phân bổ trên hóa đơn đến lúc lập báo cáo (kể cả thu nợ đã phân bổ); không trừ khoản hoàn tiền trên phiếu trả. Tiền hàng giao được tách theo tỷ lệ tích lũy; nguồn chưa đối soát hiển thị N/A.',
      ...(owner?['Chỉ gồm chứng từ do tài khoản này tạo.']:[]),
    ],rows:rows.map(row=>({id:row.id,code:row.code,label:row.label,at:row.at.toISOString(),
      amountVnd:money?row.amountVnd:null,values:money?[row.collected,row.due,row.shipping,row.carrierFee,row.codGross]:[],
      ...((row.sourceKind==='invoice'?canLinkInvoice(actor,row.creator):actor.role==='ADMIN')?{source:{kind:row.sourceKind,id:row.sourceId}}:{})}))};
  });
}

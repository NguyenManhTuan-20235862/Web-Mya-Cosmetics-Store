import {sql,type Transaction} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
const bad=()=>new Problem(409,'DELIVERY_RETURN_FINANCE_UNVERIFIED','Chưa đối chiếu được nguồn tiền của hàng giao.');
type Source={id:string;code:string;accountId:string;amountVnd:string;method:'CASH'|'BANK';kind:'COD'|'DEPOSIT'|'PREPAYMENT'};
type Invoice={total:string;goods:string;shipping:string;deposit:string;prepaid:string;cod:string;gross:string;offset:string;legacy:string;carrierShortfall:string;shortfallId:string|null;shipmentCode:string};
function prove(invoice:Invoice,sources:Source[]) {
  const sum=(kind:string)=>sources.filter(s=>s.kind===kind).reduce((n,s)=>n+BigInt(s.amountVnd),0n);
  const debt=BigInt(invoice.cod)-BigInt(invoice.gross);
  if(debt<0n||BigInt(invoice.goods)+BigInt(invoice.shipping)!==BigInt(invoice.total)||sum('COD')!==BigInt(invoice.gross)||sum('DEPOSIT')!==BigInt(invoice.deposit)||sum('PREPAYMENT')!==BigInt(invoice.prepaid)||
      BigInt(invoice.total)-BigInt(invoice.deposit)-BigInt(invoice.prepaid)-BigInt(invoice.offset)-BigInt(invoice.legacy)!==BigInt(invoice.cod)||new Set(sources.map(r=>r.id)).size!==sources.length)return undefined;
  const carrierDebt=BigInt(invoice.carrierShortfall)>0n?debt:0n;
  if(carrierDebt>BigInt(invoice.carrierShortfall))return undefined;
  return {debt:debt-carrierDebt,carrierDebt,sources,invoice};
}
/** Đối chiếu nhiều vận đơn trong một lượt. Vận đơn không đối chiếu được thì không có trong kết quả. */
export async function deliveryFinancialProofs(trx:Transaction<Schema>,shipmentIds:readonly string[]) {
  const proofs=new Map<string,NonNullable<ReturnType<typeof prove>>>();
  if(!shipmentIds.length)return proofs;
  const {rows:invoices}=await sql<Invoice&{shipmentId:string}>`
    select s.id as "shipmentId",i.total_vnd::text as total,i.goods_vnd::text as goods,i.shipping_vnd::text as shipping,i.deposit_vnd::text as deposit,coalesce(to_jsonb(i)->>'prepaid_vnd','0') as prepaid,i.cod_vnd::text as cod,
      coalesce((select sum(a.gross_vnd) from delivery_cod_allocations a where a.shipment_id=s.id),0)::text as gross,
      coalesce((select sum(r.debt_offset_vnd) from delivery_sales_returns r where r.shipment_id=s.id),0)::text as "offset",
      coalesce((select r.cod_reduction_vnd from shipment_returns r where r.shipment_id=s.id and not exists(select 1 from delivery_sales_returns x where x.shipment_id=s.id and x.kind='CARRIER_RETURN')),0)::text as legacy
    ,coalesce((select d.amount_vnd from delivery_carrier_shortfalls d where d.shipment_id=s.id),0)::text as "carrierShortfall",(select d.id from delivery_carrier_shortfalls d where d.shipment_id=s.id) as "shortfallId",s.code as "shipmentCode"
    from shipments s join delivery_invoices i on i.id=s.invoice_id where s.id=any(${shipmentIds}::uuid[])`.execute(trx);
  const {rows:sources}=await sql<Source&{shipmentId:string}>`select src.shipment_id as "shipmentId",e.id,e.code,e.account_id as "accountId",src.amount_vnd::text as "amountVnd",f.kind as method,src.source_kind as kind
    from delivery_refund_sources src join cashbook_cash_entries e on e.id=src.receipt_id join cashbook_cash_accounts f on f.id=e.account_id
    where src.shipment_id=any(${shipmentIds}::uuid[]) order by e.id`.execute(trx);
  const received=new Map<string,Source[]>();
  for(const {shipmentId,...source} of sources)received.set(shipmentId,[...(received.get(shipmentId)??[]),source]);
  for(const {shipmentId,...invoice} of invoices){
    const proof=prove(invoice,received.get(shipmentId)??[]);
    if(proof)proofs.set(shipmentId,proof);
  }
  return proofs;
}
export async function deliveryFinancialProof(trx:Transaction<Schema>,shipmentId:string) {
  const proof=(await deliveryFinancialProofs(trx,[shipmentId])).get(shipmentId);
  if(!proof)throw bad();
  return proof;
}

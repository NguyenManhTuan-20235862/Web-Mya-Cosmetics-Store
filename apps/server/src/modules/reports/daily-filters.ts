import {sql,type RawBuilder} from 'kysely';
import {invoiceSettlement} from '../cashbook/invoice-settlement.js';
import {verifiedPosDebtAllocations} from '../cashbook/pos-debt-receipts.js';
import type {ReportActor,ReportInput} from './contract.js';
import {hasPermission} from '../identity/permissions.js';

export type DailyFilters=Pick<ReportInput,'customerId'|'sellerId'|'creatorId'|'sellerIds'|'creatorIds'|'paymentMethod'|'saleMethod'>;
const ids=(list:string[]|undefined,one:string|undefined)=>list??(one?[one]:[]);
export function creatorFilter(filters:DailyFilters,creator:RawBuilder<unknown>){
 const selected=ids(filters.creatorIds,filters.creatorId);
 return selected.length?sql`${creator}=any(${selected}::uuid[])`:sql`true`;
}
export function dailyInvoiceFilter(f:DailyFilters,kind:'POS'|'DELIVERY',creator:RawBuilder<unknown>,at:Date){
 const seller=ids(f.sellerIds,f.sellerId);
 return sql`${!f.saleMethod||f.saleMethod===kind}
 and (${f.customerId??null}::uuid is null or i.customer_id=${f.customerId??null})
 and ${seller.length?sql`i.seller_id=any(${seller}::uuid[])`:sql`true`}
 and ${creatorFilter(f,creator)}
 and ${!f.paymentMethod?sql`true`:kind==='POS'?sql`exists(
 select 1 from (${invoiceSettlement}) s where s.id=i.id and s.balanced
 ) and exists(select 1 from cashbook_cash_accounts a where a.kind=${f.paymentMethod} and (
 exists(select 1 from sales_pos_refund_sources d join cashbook_cash_entries e on e.id=d.receipt_id where d.invoice_id=i.id and d.account_id=a.id and e.posted_at<${at} and (d.source_kind='DIRECT' or (d.source_kind='DEPOSIT' and exists(select 1 from cashbook_deposit_allocations x where x.invoice_id=i.id and x.receipt_id=d.receipt_id and x.posted_at<${at}))))
 or exists(select 1 from (${verifiedPosDebtAllocations(at)}) d where d.invoice_id=i.id and d.account_id=a.id)
 ))`:sql`exists(select 1 from delivery_refund_sources d join cashbook_cash_accounts a on a.id=d.account_id
 join cashbook_cash_entries e on e.id=d.receipt_id where d.shipment_id=h.id and a.kind=${f.paymentMethod} and e.posted_at<${at}
 and (d.source_kind<>'DEPOSIT' or exists(select 1 from cashbook_delivery_deposit_allocations x where x.invoice_id=i.id and x.receipt_id=d.receipt_id and x.posted_at<${at} and (x.released_at is null or x.released_at>=${at}))))
 and exists(select 1 from delivery_refund_sources d join cashbook_cash_entries e on e.id=d.receipt_id
 where d.shipment_id=h.id and e.posted_at<${at}
 having coalesce(sum(d.amount_vnd) filter(where d.source_kind='COD'),0)=
 (select coalesce(sum(x.gross_vnd),0) from delivery_cod_allocations x join delivery_cod_batches b on b.id=x.batch_id where x.shipment_id=h.id and b.posted_at<${at})
 and coalesce(sum(d.amount_vnd) filter(where d.source_kind='PREPAYMENT'),0)=i.prepaid_vnd
 and coalesce(sum(d.amount_vnd) filter(where d.source_kind='DEPOSIT'),0)=i.deposit_vnd)`}`;
}
export function canLinkInvoice(actor:ReportActor,creator:string){
 return actor.role==='ADMIN'||(['invoice.view','product.view','product.saleprice.view','customer.view','finance.revenue.view'].every(p=>hasPermission(actor,p))&&(creator===actor.id||hasPermission(actor,'invoice.view.others')));
}

import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {matches,searchTerm} from '../sales/invoice-directory.js';

export const codOptionsQuery=z.strictObject({q:searchTerm.default('')});
export async function codOptions(db:Kysely<Schema>,q:string) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    const accounts=await sql<{id:string;name:string;kind:string}>`
      select id,name,kind from cashbook_cash_accounts where active order by kind,is_default desc,name,id limit 100`.execute(trx);
    const eligible=await sql<{id:string;code:string;invoiceCode:string;version:number;remainingVnd:string;carrierDebtVnd:string}>`
      select s.id,s.code,i.code as "invoiceCode",s.version,(i.cod_vnd-coalesce(a.amount,0))::text as "remainingVnd",
        case when exists(select 1 from delivery_carrier_shortfalls d where d.shipment_id=s.id) then (i.cod_vnd-coalesce(a.amount,0))::text else '0' end as "carrierDebtVnd"
      from shipments s join delivery_invoices i on i.id=s.invoice_id
      left join lateral(select sum(gross_vnd) amount from delivery_cod_allocations where shipment_id=s.id) a on true
      where s.state='DELIVERED' and i.status='COMPLETED' and i.cod_vnd>coalesce(a.amount,0)
        and ${q?sql`(${matches(sql`s.code`,q)} or ${matches(sql`i.code`,q)})`:sql`true`}
      order by s.created_at desc,s.id desc limit 50`.execute(trx);
    return {accounts:accounts.rows,shipments:eligible.rows};
  });
}

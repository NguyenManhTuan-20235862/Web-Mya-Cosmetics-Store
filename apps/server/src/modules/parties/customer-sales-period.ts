import {sql,type Kysely} from 'kysely';
import {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem,parse} from '../../platform/problem.js';
import {reportInput,reportWindow,reportMaxRows} from '../reports/contract.js';
import {salesEvents} from '../reports/sales-proof.js';

const dates=z.strictObject({from:z.iso.date(),to:z.iso.date()});
export async function customerSalesPeriod(db:Kysely<Schema>,id:string,query:unknown,asOf=new Date()){
  const input=parse(reportInput,{report:'CUSTOMER_SALES',customerId:id,...parse(dates,query)});
  const {lower,upper}=reportWindow(input,asOf);
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    await sql`set local statement_timeout = '8s'`.execute(trx);
    await sql`set local jit=off`.execute(trx);
    const customer=await trx.selectFrom('customers').select('id').where('id','=',id).executeTakeFirst();
    if(!customer)throw new Problem(404,'CUSTOMER_NOT_FOUND','Không tìm thấy khách hàng.');
    const {rows:[row]}=await sql<{count:number;gross:string;returned:string;net:string}>`
      with events as materialized (${salesEvents(lower,upper)}), selected as (
        select kind,amount from events where customer_id=${id}::uuid limit ${reportMaxRows+1}
      ) select count(*)::int count,
        coalesce(sum(amount) filter(where kind in ('POS','DELIVERY')),0)::text gross,
        coalesce(-sum(amount) filter(where kind not in ('POS','DELIVERY')),0)::text returned,
        coalesce(sum(amount),0)::text net
      from selected`.execute(trx);
    if(!row||row.count>reportMaxRows)throw new Problem(422,'REPORT_TOO_LARGE','Thu hẹp kỳ báo cáo bán hàng.');
    return {from:input.from,to:input.to,grossVnd:row.gross,returnedVnd:row.returned,netVnd:row.net};
  });
}

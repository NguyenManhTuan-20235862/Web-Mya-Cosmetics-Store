import {sql,type Transaction} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {nextDocumentCode} from '../../platform/document-codes.js';
import {assertCanSpend,lockCashFunds} from './workflow.js';

// Records an external refund already confirmed by the admin. Does not move bank funds.
export async function recordSalesRefund(trx:Transaction<Schema>,actor:string,returnId:string,accountId:string,amount:bigint,note:string) {
  const fund=(await lockCashFunds(trx,[accountId])).get(accountId)!;
  await assertCanSpend(trx,accountId,amount);
  const code=await nextDocumentCode(trx,'PC');
  const {rows:[entry]}=await sql<{id:string;code:string}>`
    insert into cashbook_cash_entries(account_id,code,amount_vnd,return_id,created_by,posted_at,account_name_snapshot,note)
    values(${accountId},${code},${String(-amount)},${returnId},${actor},now(),${fund.name},${note}) returning id,code
  `.execute(trx);
  return entry!;
}

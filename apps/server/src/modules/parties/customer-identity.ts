import {sql,type Kysely } from 'kysely';
import type { Schema } from '../../platform/db.js';

// An explicit duplicate check is advisory; family members may share the same number.
// Only a future authorized handler may call it; return a boolean, not another customer's identity.
export async function hasDuplicateCustomerPhone(
  db: Kysely<Schema>, phone: string, excludeCustomerId?: string,
) {
  let query = db.selectFrom('customers').select('id')
    .where(eb => eb.or([eb(canonicalPhoneSql('primary_phone'), '=', canonicalCustomerPhone(phone)), eb(canonicalPhoneSql('secondary_phone'), '=', canonicalCustomerPhone(phone))]));
  if (excludeCustomerId) query = query.where('id', '!=', excludeCustomerId);
  return Boolean(await query.limit(1).executeTakeFirst());
}

export function canonicalCustomerPhone(phone:string){
 const value=phone.trim().replace(/[ .()\-]/gu,'');
 return /^0[35789][0-9]{8}$/u.test(value)?'+84'+value.slice(1):value;
}
export function canonicalPhoneSql(column:string){
 const normalized=sql`regexp_replace(${sql.ref(column)}, '[ .()-]', '', 'g')`;
 return sql<string>`case when ${normalized} ~ '^0[35789][0-9]{8}$' then '+84'||substr(${normalized},2) else ${normalized} end`;
}

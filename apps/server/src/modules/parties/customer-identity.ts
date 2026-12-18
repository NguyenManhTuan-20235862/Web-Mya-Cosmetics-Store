import type { Kysely } from 'kysely';
import type { Schema } from '../../platform/db.js';

// An explicit duplicate check is advisory; family members may share the same number.
// Only a future authorized handler may call it; return a boolean, not another customer's identity.
export async function hasDuplicateCustomerPhone(
  db: Kysely<Schema>, phone: string, excludeCustomerId?: string,
) {
  let query = db.selectFrom('customers').select('id')
    .where(eb => eb.or([eb('primary_phone', '=', phone), eb('secondary_phone', '=', phone)]));
  if (excludeCustomerId) query = query.where('id', '!=', excludeCustomerId);
  return Boolean(await query.limit(1).executeTakeFirst());
}

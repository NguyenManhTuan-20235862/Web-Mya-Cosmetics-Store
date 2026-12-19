import type { Kysely, Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

const requiredKeys = ['primaryPhone', 'email', 'gender', 'birthDate', 'profileAddress', 'facebook'] as const;
type Key = typeof requiredKeys[number];
const labels: Record<Key, string> = {
  primaryPhone: 'Điện thoại chính', email: 'Email', gender: 'Giới tính', birthDate: 'Ngày sinh', profileAddress: 'Địa chỉ hồ sơ', facebook: 'Facebook',
};
export const customerPolicyInput = z.strictObject({
  expectedVersion: z.number().int().min(1).max(2147483647),
  required: z.array(z.enum(requiredKeys)).max(requiredKeys.length).refine(fields => new Set(fields).size === fields.length),
});
function policyRow(db: Kysely<Schema>) {
  return db.selectFrom('customer_profile_policy').select(['required_fields as required', 'version']).where('singleton', '=', true);
}
export async function readCustomerPolicy(db: Kysely<Schema>) {
  const row = await policyRow(db).executeTakeFirstOrThrow();
  return { version: row.version, required: requiredKeys.filter(key => row.required.includes(key)) };
}
export async function checkCustomerPolicy(trx: Transaction<Schema>, supplied: Record<Key, unknown>) {
  const { required } = await policyRow(trx).forShare().executeTakeFirstOrThrow();
  const missing = requiredKeys.filter(key => required.includes(key) && !supplied[key]);
  if (missing.length) throw new Problem(422, 'CUSTOMER_REQUIRED_FIELDS', 'Thông tin bắt buộc: ' + missing.map(key => labels[key]).join(', ') + '.');
}
export async function updateCustomerPolicy(db: Kysely<Schema>, actorId: string, input: z.infer<typeof customerPolicyInput>) {
  return db.transaction().execute(async trx => {
    const old = await policyRow(trx).forUpdate().executeTakeFirstOrThrow();
    if (old.version !== input.expectedVersion) throw new Problem(409, 'CUSTOMER_POLICY_CHANGED', 'Thiết lập đã đổi. Hãy tải lại.');
    const required = requiredKeys.filter(key => input.required.includes(key));
    if (required.length === old.required.length && required.every(key => old.required.includes(key))) return { required, version: old.version };
    const version = old.version + 1;
    await trx.updateTable('customer_profile_policy').set({ version, required_fields: required }).where('singleton', '=', true).execute();
    await trx.insertInto('audit_logs').values({ actor_id: actorId, action: 'customer.policy_changed',
      entity_id: '00000000-0000-4000-8000-000000000045', details: JSON.stringify({ before: old.required, after: required, version }) }).execute();
    return { required, version };
  });
}

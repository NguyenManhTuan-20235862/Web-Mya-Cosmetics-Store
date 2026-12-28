import { createHash } from 'node:crypto';
import { sql, type Kysely, type Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { nextDocumentCode } from '../../platform/document-codes.js';
import { Problem } from '../../platform/problem.js';
import { hasDuplicateCustomerPhone, canonicalCustomerPhone } from './customer-identity.js';
import { provinceCodeInput, wardCodeInput } from '../administrative-areas/catalog.js';
import { checkCustomerPolicy } from './customer-policy.js';
import { hasValidProfileAddress, saveCustomerProfileAddress, validateCustomerArea } from './customer-profile-address.js';
import { readCustomer } from './customers.js';

export const customerVersion = z.number().int().min(1).max(2147483647);
export const customerPhone = z.string().trim().regex(/^\+?[0-9]{7,15}$/u, 'Số điện thoại không hợp lệ');
export const customerText = (max: number) => z.string().trim().min(1).max(max)
  .refine(v => !v.includes(String.fromCharCode(0)), 'Văn bản không hợp lệ');
const profile = {
  name: customerText(150), primaryPhone: customerPhone.nullable().optional(), secondaryPhone: customerPhone.nullable().optional(),
  email: z.email().max(254).nullable().optional(), gender: z.enum(['FEMALE', 'MALE', 'OTHER']).nullable().optional(),
  birthDate: z.iso.date().refine(v => v >= '1900-01-01' && v <= new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short',
  }).format(), 'Ngày sinh không hợp lệ').nullable().optional(),
  facebook: customerText(254).nullable().optional(), notes: customerText(1000).nullable().optional(),
  profileAddress: z.strictObject({ addressLine: customerText(500), provinceCode: provinceCodeInput, wardCode: wardCodeInput }).optional(),
  allowSharedPhone: z.boolean().default(false),
};
export const createCustomerInput = z.strictObject({ ...profile, requestId: z.uuid().toLowerCase() });
export const updateCustomerInput = z.strictObject({ ...profile, expectedVersion: customerVersion,
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9._-]{0,49}$/u).optional(),
});
type Input = z.infer<typeof createCustomerInput> | z.infer<typeof updateCustomerInput>;
type Trx = Transaction<Schema>;

function toFields(input: Input) {
  return { name: input.name, primary_phone: input.primaryPhone ?? null, secondary_phone: input.secondaryPhone ?? null,
    email: input.email ?? null, gender: input.gender ?? null, birth_date: input.birthDate ?? null,
    facebook: input.facebook ?? null, notes: input.notes ?? null };
}
export async function auditCustomer(trx: Trx, actorId: string, action: string, id: string, details: object) {
  await trx.insertInto('audit_logs').values({ actor_id: actorId, action, entity_id: id, details: JSON.stringify(details) }).execute();
}

export async function lockCustomer(trx: Trx, id: string, expectedVersion: number) {
  const row = await trx.selectFrom('customers').select(['id', 'code', 'name', 'active', 'version', 'primary_phone', 'secondary_phone',
    'email', 'gender', 'birth_date', 'facebook', 'notes']).where('id', '=', id).forNoKeyUpdate().executeTakeFirst();
  if (!row) throw new Problem(404, 'CUSTOMER_NOT_FOUND', 'Không tìm thấy khách hàng.');
  if (row.version !== expectedVersion) throw new Problem(409, 'CUSTOMER_CHANGED', 'Hồ sơ đã đổi. Hãy tải lại trước khi lưu.');
  return row;
}

async function checkShared(trx: Trx, phones: readonly (string | null)[], allowed: boolean, id?: string) {
  for (const phone of [...new Set(phones.filter((value): value is string => value !== null).map(canonicalCustomerPhone))].sort()) {
    await sql`select pg_advisory_xact_lock(hashtextextended(${'customer:phone:' + canonicalCustomerPhone(phone)}, 0::bigint))`.execute(trx);
    if (!allowed && await hasDuplicateCustomerPhone(trx, phone, id)) {
      throw new Problem(409, 'CUSTOMER_PHONE_SHARED', 'Số điện thoại đã được dùng. Xác nhận nếu hai khách dùng chung số.');
    }
  }
}

function customerPolicyFields(input: Input, profileAddress: boolean) {
  return { primaryPhone: input.primaryPhone, email: input.email, gender: input.gender,
    birthDate: input.birthDate, facebook: input.facebook, profileAddress };
}

export async function createCustomer(db: Kysely<Schema>, actorId: string, input: z.infer<typeof createCustomerInput>) {
  return db.transaction().execute(trx=>createCustomerInTransaction(trx,actorId,input));
}

export async function createCustomerInTransaction(trx:Trx,actorId:string,input:z.infer<typeof createCustomerInput>){
  const record=toFields(input);
  const signature = createHash('sha256').update(JSON.stringify(input.profileAddress ? [record, input.profileAddress] : record)).digest('hex');
    await sql`select pg_advisory_xact_lock(hashtextextended(${'customer:request:' + actorId + ':' + input.requestId}, 0::bigint))`.execute(trx);
    const prior = await trx.selectFrom('customers').select(['id', 'create_request_hash'])
      .where('created_by', '=', actorId).where('create_request_id', '=', input.requestId).executeTakeFirst();
    if (prior) {
      if (prior.create_request_hash !== signature) throw new Problem(409, 'CUSTOMER_REQUEST_CONFLICT', 'Lượt gửi đã dùng cho nội dung khác.');
      return readCustomer(trx, prior.id, true);
    }
    if (input.profileAddress) validateCustomerArea(input.profileAddress.provinceCode, input.profileAddress.wardCode);
    await checkCustomerPolicy(trx, customerPolicyFields(input, Boolean(input.profileAddress)));
    await checkShared(trx, [record.primary_phone, record.secondary_phone], input.allowSharedPhone);
    // Use the same counter lock when editing a code, so creation cannot race manual renames.
    let code = await nextDocumentCode(trx, 'KH');
    for (let attempts = 0; attempts < 1000; attempts++) {
      if (code.length > 50) throw new Problem(409, 'CUSTOMER_CODE_CONFLICT', 'Cần đối soát bộ đếm mã khách hàng.');
      const match = await trx.selectFrom('customers').select('id').where(sql<string>`lower(code)`, '=', code.toLowerCase()).executeTakeFirst();
      if (!match) {
        const { id } = await trx.insertInto('customers').values({ ...record, code, created_by: actorId,
          create_request_id: input.requestId, create_request_hash: signature }).returning('id').executeTakeFirstOrThrow();
        if (input.profileAddress) await saveCustomerProfileAddress(trx, id, input.profileAddress);
        await auditCustomer(trx, actorId, 'customer.create', id, { version: 1, hasProfileAddress: Boolean(input.profileAddress) });
        return readCustomer(trx, id, true);
      }
      code = await nextDocumentCode(trx, 'KH');
    }
    throw new Problem(409, 'CUSTOMER_CODE_CONFLICT', 'Cần đối soát bộ đếm mã khách hàng.');
}

export async function updateCustomer(db: Kysely<Schema>, actorId: string, id: string, input: z.infer<typeof updateCustomerInput>) {
  return db.transaction().execute(async trx => {
    const old = await lockCustomer(trx, id, input.expectedVersion);
    const merged = {
      ...input,
      primaryPhone: input.primaryPhone === undefined ? old.primary_phone : input.primaryPhone,
      secondaryPhone: input.secondaryPhone === undefined ? old.secondary_phone : input.secondaryPhone,
      email: input.email === undefined ? old.email : input.email, gender: input.gender === undefined ? old.gender : input.gender,
      birthDate: input.birthDate === undefined ? old.birth_date : input.birthDate,
      facebook: input.facebook === undefined ? old.facebook : input.facebook, notes: input.notes === undefined ? old.notes : input.notes,
    };
    const record = toFields(merged);
    if (input.profileAddress) validateCustomerArea(input.profileAddress.provinceCode, input.profileAddress.wardCode);
    await checkCustomerPolicy(trx, customerPolicyFields(merged, Boolean(input.profileAddress) || await hasValidProfileAddress(trx, id)));
    await checkShared(trx, [record.primary_phone !== old.primary_phone ? record.primary_phone : null,
      record.secondary_phone !== old.secondary_phone ? record.secondary_phone : null], input.allowSharedPhone, id);
    const code = input.code ?? old.code;
    if (code !== old.code) {
      await trx.selectFrom('document_counters').select('last_number').where('prefix', '=', 'KH').forUpdate().executeTakeFirstOrThrow();
      const match = await trx.selectFrom('customers').select('id').where(sql<string>`lower(code)`, '=', code.toLowerCase())
        .where('id', '!=', id).executeTakeFirst();
      if (match) throw new Problem(409, 'CUSTOMER_CODE_CONFLICT', 'Mã khách hàng đã được sử dụng.');
    }
    const next = { ...record, code };
    const changed = (Object.keys(next) as Array<keyof typeof next>).filter(key => next[key] !== old[key]);
    if (changed.length || input.profileAddress) {
      if (input.profileAddress) await saveCustomerProfileAddress(trx, id, input.profileAddress);
      await trx.updateTable('customers').set({ ...next, version: old.version + 1 }).where('id', '=', id).execute();
      await auditCustomer(trx, actorId, 'customer.update', id, { fields: input.profileAddress ? [...changed, 'profileAddress'] : changed, beforeVersion: old.version, afterVersion: old.version + 1 });
    }
    return readCustomer(trx, id, true);
  });
}

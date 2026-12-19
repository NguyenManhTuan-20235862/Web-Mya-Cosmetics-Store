import { z } from 'zod';
import type { Kysely, Transaction } from 'kysely';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { administrativeAreaNames, hasProvince, provinceCodeInput, wardBelongsTo, wardCodeInput } from '../administrative-areas/catalog.js';
import { auditCustomer, customerPhone, customerText, customerVersion, lockCustomer } from './customer-profile.js';

const location = {
  addressLine: customerText(500), provinceCode: provinceCodeInput, wardCode: wardCodeInput,
};
const profileAddress = z.strictObject({ ...location, purpose: z.literal('PROFILE'), expectedVersion: customerVersion });
const shipping = z.strictObject({ ...location, purpose: z.literal('SHIPPING'), expectedVersion: customerVersion,
  addressId: z.uuid().optional(), label: customerText(150), recipient: customerText(150), phone: customerPhone,
  active: z.boolean(), isDefault: z.boolean(),
});
export const customerAddressInput = z.discriminatedUnion('purpose', [profileAddress, shipping])
  .refine(input => input.purpose !== 'SHIPPING' || input.active || !input.isDefault, 'Địa chỉ ngừng sử dụng không thể là mặc định.');
export const customerStatusInput = z.strictObject({ active: z.boolean(), expectedVersion: customerVersion });
type Input = z.infer<typeof customerAddressInput>;
type Trx = Transaction<Schema>;

export function validateCustomerArea(provinceCode: string, wardCode: string) {
  if (!hasProvince(provinceCode) || !wardBelongsTo(wardCode, provinceCode)) {
    throw new Problem(422, 'CUSTOMER_ADDRESS_AREA', 'Phường/Xã không thuộc Tỉnh/Thành phố đã chọn.');
  }
}

export async function readCustomerAddresses(db: Kysely<Schema>, id: string) {
  return db.transaction().setAccessMode('read only').setIsolationLevel('repeatable read').execute(async trx => {
    const customer = await trx.selectFrom('customers').select('version').where('id', '=', id).executeTakeFirst();
    if (!customer) throw new Problem(404, 'CUSTOMER_NOT_FOUND', 'Không tìm thấy khách hàng.');
    const addresses = await trx.selectFrom('customer_addresses')
      .select(['id', 'purpose', 'label', 'recipient', 'phone', 'address_line as addressLine', 'province_code as provinceCode',
        'ward_code as wardCode', 'active', 'is_default as isDefault', 'created_at as createdAt'])
      .where('customer_id', '=', id).where(eb => eb.or([
        eb('purpose', '=', 'SHIPPING'), eb.and([eb('purpose', '=', 'PROFILE'), eb('active', '=', true)]),
      ])).orderBy('is_default', 'desc').orderBy('created_at', 'desc').orderBy('id', 'desc').limit(101).execute();
    return { version: customer.version, items: addresses.map(row => ({ ...row, ...administrativeAreaNames(row.provinceCode, row.wardCode) })) };
  });
}

async function saveShipping(trx: Trx, id: string, input: z.infer<typeof shipping>) {
  if (input.addressId) {
    const address = await trx.selectFrom('customer_addresses').select('id').where('customer_id', '=', id)
      .where('purpose', '=', 'SHIPPING').where('id', '=', input.addressId).executeTakeFirst();
    if (!address) throw new Problem(404, 'CUSTOMER_ADDRESS_NOT_FOUND', 'Không tìm thấy địa chỉ nhận hàng.');
  } else {
    const { total } = await trx.selectFrom('customer_addresses').select(eb => eb.fn.countAll<string>().as('total'))
      .where('customer_id', '=', id).where('purpose', '=', 'SHIPPING').executeTakeFirstOrThrow();
    if (Number(total) >= 100) throw new Problem(422, 'CUSTOMER_ADDRESS_LIMIT', 'Tối đa 100 địa chỉ nhận hàng cho một hồ sơ.');
  }
  if (input.isDefault) {
    await trx.updateTable('customer_addresses').set({ is_default: false }).where('customer_id', '=', id)
      .where('purpose', '=', 'SHIPPING').where('is_default', '=', true).execute();
  }
  const values = { label: input.label, recipient: input.recipient, phone: input.phone, address_line: input.addressLine,
    province_code: input.provinceCode, ward_code: input.wardCode, active: input.active, is_default: input.isDefault };
  if (input.addressId) {
    await trx.updateTable('customer_addresses').set(values).where('customer_id', '=', id)
      .where('purpose', '=', 'SHIPPING').where('id', '=', input.addressId).execute();
    return input.addressId;
  }
  return (await trx.insertInto('customer_addresses').values({ ...values, customer_id: id, purpose: 'SHIPPING' }).returning('id').executeTakeFirstOrThrow()).id;
}

export async function saveCustomerProfileAddress(trx: Trx, id: string, input: Pick<z.infer<typeof profileAddress>, 'addressLine' | 'provinceCode' | 'wardCode'>) {
  const previous = await trx.selectFrom('customer_addresses').select('id').where('customer_id', '=', id)
    .where('purpose', '=', 'PROFILE').where('active', '=', true).executeTakeFirst();
  const locationFields = { address_line: input.addressLine, province_code: input.provinceCode, ward_code: input.wardCode };
  if (previous) {
    await trx.updateTable('customer_addresses').set(locationFields).where('id', '=', previous.id).execute();
    return previous.id;
  }
  return (await trx.insertInto('customer_addresses').values({ ...locationFields, customer_id: id, purpose: 'PROFILE',
    label: 'Địa chỉ hồ sơ' }).returning('id').executeTakeFirstOrThrow()).id;
}

export async function saveCustomerAddress(db: Kysely<Schema>, actorId: string, id: string, input: Input) {
  validateCustomerArea(input.provinceCode, input.wardCode);
  return db.transaction().execute(async trx => {
    const customer = await lockCustomer(trx, id, input.expectedVersion);
    const addressId = input.purpose === 'SHIPPING' ? await saveShipping(trx, id, input) : await saveCustomerProfileAddress(trx, id, input);
    await trx.updateTable('customers').set({ version: customer.version + 1 }).where('id', '=', id).execute();
    await auditCustomer(trx, actorId, 'customer.address_saved', id, { addressId, purpose: input.purpose,
      afterVersion: customer.version + 1, ...(input.purpose === 'SHIPPING' ? { active: input.active, isDefault: input.isDefault } : {}) });
    return { id: addressId, version: customer.version + 1 };
  });
}

export async function changeCustomerStatus(db: Kysely<Schema>, actorId: string, id: string, input: z.infer<typeof customerStatusInput>) {
  return db.transaction().execute(async trx => {
    const old = await lockCustomer(trx, id, input.expectedVersion);
    if (old.active === input.active) return { id, active: old.active, version: old.version };
    const version = old.version + 1;
    await trx.updateTable('customers').set({ active: input.active, version }).where('id', '=', id).execute();
    await auditCustomer(trx, actorId, 'customer.status_changed', id, { before: old.active, after: input.active, version });
    return { id, active: input.active, version };
  });
}

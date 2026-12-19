import type { Transaction } from 'kysely';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { hasProvince, wardBelongsTo } from '../administrative-areas/catalog.js';

export type ProfileLocation = { addressLine: string; provinceCode: string; wardCode: string };
export function validateCustomerArea(provinceCode: string, wardCode: string) {
  if (!hasProvince(provinceCode) || !wardBelongsTo(wardCode, provinceCode)) {
    throw new Problem(422, 'CUSTOMER_ADDRESS_AREA', 'Phường/Xã không thuộc Tỉnh/Thành phố đã chọn.');
  }
}

export async function hasValidProfileAddress(trx: Transaction<Schema>, id: string) {
  const address = await trx.selectFrom('customer_addresses').select(['province_code', 'ward_code'])
    .where('customer_id', '=', id).where('purpose', '=', 'PROFILE').where('active', '=', true).executeTakeFirst();
  return Boolean(address?.province_code && address.ward_code && wardBelongsTo(address.ward_code, address.province_code));
}

export async function saveCustomerProfileAddress(trx: Transaction<Schema>, id: string, input: ProfileLocation) {
  validateCustomerArea(input.provinceCode, input.wardCode);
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

import type { Transaction } from 'kysely';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { administrativeAreaNames, wardBelongsTo } from '../administrative-areas/catalog.js';

export type CustomerAccess = { canViewCustomer?: boolean; canViewContact?: boolean };
export type CustomerSnapshot = {
  id: string; code: string; name: string; primaryPhone?: string | null;
  shippingAddress?: { id: string; label: string; recipient: string; phone: string; addressLine: string; province: string; ward: string };
};

export function requireCustomerAccess(access: CustomerAccess, shipping: boolean) {
  if (!access.canViewCustomer || (shipping && !access.canViewContact)) {
    throw new Problem(403, 'FORBIDDEN', 'Bạn không có quyền dùng thông tin khách hàng này.');
  }
}

export async function lockActiveCustomer(trx: Transaction<Schema>, id: string, includePhone: boolean) {
  const customer = await trx.selectFrom('customers').select(['id', 'code', 'name'])
    .$if(includePhone, q => q.select('primary_phone as primaryPhone'))
    .where('id', '=', id).where('active', '=', true).forShare().executeTakeFirst();
  if (!customer) throw new Problem(409, 'BOOKING_CUSTOMER_UNAVAILABLE', 'Khách hàng không tồn tại hoặc đã ngừng hoạt động.');
  return customer;
}

export async function bookingCustomerSnapshot(trx: Transaction<Schema>, id: string, addressId?: string): Promise<CustomerSnapshot> {
  const customer = await lockActiveCustomer(trx, id, true);
  if (!addressId) return customer;
  const address = await trx.selectFrom('customer_addresses')
    .select(['id', 'label', 'recipient', 'phone', 'address_line as addressLine', 'province_code', 'ward_code'])
    .where('customer_id', '=', id).where('id', '=', addressId)
    .where('active', '=', true).where('purpose', '=', 'SHIPPING').forShare().executeTakeFirst();
  const { province, ward } = administrativeAreaNames(address?.province_code ?? null, address?.ward_code ?? null);
  if (!address?.recipient || !address.phone || !province || !ward || !address.ward_code || !address.province_code ||
      !wardBelongsTo(address.ward_code, address.province_code)) {
    throw new Problem(409, 'BOOKING_ADDRESS_UNAVAILABLE', 'Địa chỉ nhận hàng không còn hợp lệ. Hãy chọn lại.');
  }
  return { ...customer, shippingAddress: { id: address.id, label: address.label, recipient: address.recipient,
    phone: address.phone, addressLine: address.addressLine, province, ward } };
}

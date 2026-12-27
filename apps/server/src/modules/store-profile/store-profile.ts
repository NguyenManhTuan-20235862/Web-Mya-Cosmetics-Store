import type { Kysely, Selectable } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { hasProvince, provinceCodeInput, wardBelongsTo, wardCodeInput } from '../administrative-areas/catalog.js';

export const storeProfileId = '00000000-0000-4000-8000-000000000001';
export function assertStoreProfileVersion(actual: number, expected: number) {
  if (actual !== expected) {
    throw new Problem(409, 'STORE_PROFILE_VERSION_CONFLICT', 'Hồ sơ đã được cập nhật ở phiên khác. Hãy tải bản mới trước khi lưu.');
  }
}
const validPhone = /^(?:0|\+84)(?:[35789][0-9]{8}|2[0-9]{9})$/u;
const strip = (value: string) => value.trim().normalize('NFC');
const safeText = (limit: number) => z.string().max(limit).regex(/^[^\p{Cc}]*$/u, 'Không nhập ký tự điều khiển.');
const optionalText = (limit: number) => z.string().transform(strip).pipe(safeText(limit)).nullable()
  .transform(value => value || null);
const phoneInput = optionalText(32).transform(value => value?.replace(/[ .-]/gu, '') ?? null)
  .refine(value => value === null || validPhone.test(value), 'Nhập số điện thoại Việt Nam bắt đầu bằng 0 hoặc +84.')
  .transform(value => value?.replace(/^\+84/u, '0') ?? null);
export const storeProfilePatch = z.strictObject({
  expectedVersion: z.number().int().min(1).max(2_147_483_647),
  name: z.string().transform(strip).pipe(safeText(150).min(1)).optional(),
  phone: phoneInput.optional(),
  addressLine: optionalText(500).optional(),
  provinceCode: provinceCodeInput.nullable().optional(),
  wardCode: wardCodeInput.nullable().optional(),
}).refine(input => Object.keys(input).length > 1, 'Cần ít nhất một trường hồ sơ để cập nhật.');

type ProfileRow = Selectable<Schema['store_profile']>;
const fields = (row: ProfileRow) => ({
  name: row.name, phone: row.phone, addressLine: row.address_line, provinceCode: row.province_code, wardCode: row.ward_code,
});
export function storeProfileResponse(row: ProfileRow, accessUrl: string) {
  return { ...fields(row), countryCode: 'VN' as const, accessUrl, logo: row.logo_asset_id ? { id: row.logo_asset_id } : null, version: row.version, updatedAt: row.updated_at.toISOString() };
}
// Only the presence of a detailed pickup address is needed by POS. Keep the profile itself Admin-only.
export async function hasPickupAddress(db: Kysely<Schema>) {
  const row = await db.selectFrom('store_profile').select('address_line').where('id', '=', storeProfileId).executeTakeFirst();
  return Boolean(row?.address_line?.trim());
}
// Report headers expose only the store name, not the Admin-only profile fields.
export async function readStoreName(db: Kysely<Schema>) {
  const row = await db.selectFrom('store_profile').select('name').where('id', '=', storeProfileId).executeTakeFirstOrThrow();
  return row.name;
}
export async function readStoreProfile(db: Kysely<Schema>, accessUrl: string) {
  const row = await db.selectFrom('store_profile').selectAll().where('id', '=', storeProfileId).executeTakeFirstOrThrow();
  return storeProfileResponse(row, accessUrl);
}

export async function updateStoreProfile(db: Kysely<Schema>, actorId: string, accessUrl: string, input: z.output<typeof storeProfilePatch>) {
  return db.transaction().execute(async trx => {
    const initial = await trx.selectFrom('store_profile').selectAll().where('id', '=', storeProfileId).forUpdate().executeTakeFirstOrThrow();
    assertStoreProfileVersion(initial.version, input.expectedVersion);
    const province = input.provinceCode !== undefined ? input.provinceCode : initial.province_code;
    if (province !== null && !hasProvince(province)) throw new Problem(422, 'INVALID_PROVINCE', 'Tỉnh/Thành phố không có trong danh mục.');
    const ward = input.wardCode !== undefined ? input.wardCode
      : initial.ward_code && province && wardBelongsTo(initial.ward_code, province) ? initial.ward_code : null;
    if (ward !== null && (province === null || !wardBelongsTo(ward, province))) {
      throw new Problem(422, 'INVALID_WARD', 'Phường/Xã phải thuộc Tỉnh/Thành phố đã chọn.');
    }
    const next = {
      name: input.name ?? initial.name,
      phone: input.phone !== undefined ? input.phone : initial.phone,
      address_line: input.addressLine !== undefined ? input.addressLine : initial.address_line,
      province_code: province, ward_code: ward,
    };
    if (Object.entries(next).every(([key, value]) => initial[key as keyof typeof next] === value)) {
      return storeProfileResponse(initial, accessUrl);
    }
    const saved = await trx.updateTable('store_profile').set({
      ...next, version: initial.version + 1, updated_at: new Date(),
    }).where('id', '=', storeProfileId).returningAll().executeTakeFirstOrThrow();
    await trx.insertInto('audit_logs').values({
      actor_id: actorId, action: 'store_profile.updated', entity_id: storeProfileId,
      details: JSON.stringify({ before: { ...fields(initial), version: initial.version }, after: { ...fields(saved), version: saved.version } }),
    }).execute();
    return storeProfileResponse(saved, accessUrl);
  });
}

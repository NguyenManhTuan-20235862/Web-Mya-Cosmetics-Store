import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { administrativeAreaNames } from '../administrative-areas/catalog.js';
import { storeProfileId } from './store-profile.js';

export const storeBrandSchema = z.object({
  name: z.string(), phone: z.string().nullable(), address: z.string().nullable(), logoAssetId: z.uuid().nullable(),
});

export async function captureStoreBrand(db: Kysely<Schema>) {
  const row = await db.selectFrom('store_profile')
    .select(['name', 'phone', 'address_line', 'province_code', 'ward_code', 'logo_asset_id'])
    .where('id', '=', storeProfileId).executeTakeFirstOrThrow();
  const { province, ward } = administrativeAreaNames(row.province_code, row.ward_code);
  const address = [row.address_line, ward, province].filter(Boolean).join(', ');
  return { name: row.name, phone: row.phone, address: address || null, logoAssetId: row.logo_asset_id };
}

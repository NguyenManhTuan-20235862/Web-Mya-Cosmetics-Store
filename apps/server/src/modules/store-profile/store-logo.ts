import { createHash, randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { chromium } from 'playwright';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import type { Storage } from '../../platform/storage.js';
import { imageLimit, validateImage } from '../../platform/image-validation.js';
import { assertStoreProfileVersion, readStoreProfile, storeProfileId, storeProfileResponse } from './store-profile.js';

export const storeLogoPath = '/api/v1/settings/store-profile/logo';
export const storeLogoTypes = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const storeLogoVersion = z.strictObject({
  expectedVersion: z.string().regex(/^[1-9][0-9]{0,9}$/u).transform(Number).pipe(z.number().int().max(2_147_483_647)),
});
type LogoStore = Pick<Storage, 'putImage' | 'getImage'>;
const objectKey = (id: string) => 'store-logos/' + id;
const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
const unavailable = () => new Problem(503, 'LOGO_STORAGE_UNAVAILABLE', 'Không thể truy cập kho logo. Vui lòng thử lại.');
const media = z.enum(storeLogoTypes);

let activeValidations = 0;
async function verifyDecodable(data: Buffer, type: string) {
  if (activeValidations >= 2) throw unavailable();
  activeValidations++;
  try {
    const browser = await chromium.launch({ headless: true, timeout: 8_000 });
    try {
      const context = await browser.newContext({ offline: true, serviceWorkers: 'block' });
      const page = await context.newPage();
      const url = 'data:' + type + ';base64,' + data.toString('base64');
      const decodable = await page.evaluate(async (source: string) => {
        const img = new Image();
        img.src = source;
        return Promise.race([
          img.decode().then(() => img.naturalWidth > 0 && img.naturalHeight > 0, () => false),
          new Promise<boolean>(resolve => setTimeout(() => resolve(false), 4_000)),
        ]);
      }, url);
      if (!decodable) throw new Problem(422, 'INVALID_LOGO', 'Không đọc được ảnh logo.');
    } finally { await browser.close(); }
  } catch (error) {
    if (error instanceof Problem) throw error;
    throw unavailable();
  } finally { activeValidations--; }
}

export async function putStoreLogo(db: Kysely<Schema>, storage: LogoStore, actor: string, accessUrl: string,
  version: number, raw: unknown, declaredType: string | undefined) {
  const type = media.safeParse(declaredType);
  if (!type.success) throw new Problem(415, 'UNSUPPORTED_MEDIA_TYPE', 'Chỉ hỗ trợ JPG, JPEG, PNG hoặc WebP.');
  if (!Buffer.isBuffer(raw) || validateImage(raw) !== type.data) throw new Problem(422, 'INVALID_LOGO', 'Định dạng ảnh không khớp nội dung.');
  const current = await db.selectFrom('store_profile').select(['version', 'logo_asset_id']).where('id', '=', storeProfileId).executeTakeFirstOrThrow();
  assertStoreProfileVersion(current.version, version);
  const hash = digest(raw);
  if (current.logo_asset_id) {
    const prior = await db.selectFrom('store_logo_assets').select('sha256').where('id', '=', current.logo_asset_id).executeTakeFirstOrThrow();
    if (prior.sha256 === hash) {
      const latest = await readStoreProfile(db, accessUrl);
      assertStoreProfileVersion(latest.version, version);
      return latest;
    }
  }
  await verifyDecodable(raw, type.data);
  const id = randomUUID();
  // Keep a durable staging record even on ambiguous S3/transaction failures; never delete an object from this request.
  await db.insertInto('store_logo_assets').values({ id, content_type: type.data, byte_size: raw.length, sha256: hash }).execute();
  try { await storage.putImage(objectKey(id), raw, type.data); }
  catch { throw unavailable(); }
  return db.transaction().execute(async trx => {
    const before = await trx.selectFrom('store_profile').selectAll().where('id', '=', storeProfileId).forUpdate().executeTakeFirstOrThrow();
    assertStoreProfileVersion(before.version, version);
    await trx.updateTable('store_logo_assets').set({ ready: true }).where('id', '=', id).execute();
    const after = await trx.updateTable('store_profile').set({ logo_asset_id: id, version: version + 1, updated_at: new Date() })
      .where('id', '=', storeProfileId).returningAll().executeTakeFirstOrThrow();
    await trx.insertInto('audit_logs').values({
      actor_id: actor, entity_id: storeProfileId, action: before.logo_asset_id ? 'store_profile.logo_replaced' : 'store_profile.logo_uploaded',
      details: JSON.stringify({ before: { logoAssetId: before.logo_asset_id, version }, after: { logoAssetId: id, version: after.version } }),
    }).execute();
    return storeProfileResponse(after, accessUrl);
  });
}

export async function removeStoreLogo(db: Kysely<Schema>, actor: string, accessUrl: string, version: number) {
  return db.transaction().execute(async trx => {
    const before = await trx.selectFrom('store_profile').selectAll().where('id', '=', storeProfileId).forUpdate().executeTakeFirstOrThrow();
    assertStoreProfileVersion(before.version, version);
    if (!before.logo_asset_id) return storeProfileResponse(before, accessUrl);
    const after = await trx.updateTable('store_profile').set({ logo_asset_id: null, version: version + 1, updated_at: new Date() })
      .where('id', '=', storeProfileId).returningAll().executeTakeFirstOrThrow();
    await trx.insertInto('audit_logs').values({
      actor_id: actor, entity_id: storeProfileId, action: 'store_profile.logo_removed',
      details: JSON.stringify({ before: { logoAssetId: before.logo_asset_id, version }, after: { logoAssetId: null, version: after.version } }),
    }).execute();
    return storeProfileResponse(after, accessUrl);
  });
}

export async function readLogoAsset(db: Kysely<Schema>, storage: LogoStore, id: string) {
  const asset = await db.selectFrom('store_logo_assets').selectAll().where('id', '=', id).where('ready', '=', true).executeTakeFirst();
  if (!asset || asset.byte_size > imageLimit || !media.safeParse(asset.content_type).success) throw unavailable();
  try {
    const object = await storage.getImage(objectKey(id));
    if (!(object.Body instanceof Readable)) throw unavailable();
    if (object.ContentLength !== undefined && object.ContentLength !== asset.byte_size) {
      object.Body.destroy();
      throw unavailable();
    }
    const bytes = Buffer.alloc(asset.byte_size);
    let offset = 0;
    for await (const value of object.Body as AsyncIterable<Buffer>) {
      if (!Buffer.isBuffer(value) || offset + value.length > bytes.length) throw unavailable();
      value.copy(bytes, offset);
      offset += value.length;
    }
    if (offset !== bytes.length || digest(bytes) !== asset.sha256) throw unavailable();
    return { type: media.parse(asset.content_type), bytes };
  } catch { throw unavailable(); }
}

export async function readCurrentStoreLogo(db: Kysely<Schema>, storage: LogoStore) {
  const profile = await db.selectFrom('store_profile').select('logo_asset_id')
    .where('id', '=', storeProfileId).executeTakeFirstOrThrow();
  if (!profile.logo_asset_id) throw new Problem(404, 'STORE_LOGO_NOT_FOUND', 'Cửa hàng chưa có logo.');
  return readLogoAsset(db, storage, profile.logo_asset_id);
}

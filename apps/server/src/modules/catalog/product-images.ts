import { randomUUID } from 'node:crypto';
import { validateImage } from '../../platform/image-validation.js';
import { verifyDecodableImage } from '../../platform/image-decode.js';
import { type Kysely, type Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import type { Storage } from '../../platform/storage.js';

export const imageIdsSchema = z.array(z.uuid().toLowerCase()).max(5)
  .refine(ids => new Set(ids).size === ids.length, 'Ảnh bị trùng');
type ImageStore = Pick<Storage, 'putImage' | 'removeImage'>;
const missing = () => new Problem(404, 'IMAGE_NOT_FOUND', 'Không tìm thấy ảnh hàng hóa');

export async function uploadProductImage(db: Kysely<Schema>, store: ImageStore, actor: string, data: Buffer) {
  const content_type = validateImage(data);
  await verifyDecodableImage(data, content_type);
  const id = randomUUID();
  const object_key = 'product-images/' + id;
  await db.transaction().execute(async trx => {
    await trx.selectFrom('users').select('id').where('id', '=', actor).forNoKeyUpdate().executeTakeFirstOrThrow();
    const existing = await trx.selectFrom('product_images').select(eb => eb.fn.countAll<number>().as('count'))
      .where('uploaded_by', '=', actor).where('product_id', 'is', null).where('expires_at', '>', new Date()).executeTakeFirstOrThrow();
    if (Number(existing.count) >= 50) throw new Problem(409, 'IMAGE_UPLOAD_LIMIT', 'Có quá nhiều ảnh nháp. Hãy bỏ ảnh không dùng rồi thử lại.');
    await trx.insertInto('product_images').values({ id, object_key, content_type, byte_size: data.length,
      uploaded_by: actor, expires_at: new Date(Date.now() + 3_600_000) }).execute();
  });
  try {
    await store.putImage(object_key, data, content_type);
    await db.updateTable('product_images').set({ ready: true }).where('id', '=', id).executeTakeFirstOrThrow();
  } catch {
    // Keep a DB record of the object until the worker has successfully removed it.
    await db.updateTable('product_images').set({ expires_at: new Date() }).where('id', '=', id).execute();
    throw new Problem(503, 'IMAGE_STORAGE_UNAVAILABLE', 'Không lưu được ảnh. Vui lòng thử lại.');
  }
  return { id };
}

export async function discardProductUpload(db: Kysely<Schema>, actor: string, id: string) {
  const result = await db.updateTable('product_images').set({ expires_at: new Date(), ready: false, uploaded_by: null })
    .where('id', '=', id).where('uploaded_by', '=', actor).where('product_id', 'is', null)
    .where('ready', '=', true).returning('id').executeTakeFirst();
  if (!result) throw missing();
}

export async function replaceProductImages(trx: Transaction<Schema>, actor: string, productId: string, ids: string[]) {
  const old = (await trx.selectFrom('product_images').select('id').where('product_id', '=', productId)
    .orderBy('position').execute()).map(row => row.id);
  if (old.length === ids.length && old.every((id, index) => id === ids[index])) return;
  if (ids.length) {
    const allowed = await trx.selectFrom('product_images').select('id').where('id', 'in', ids).where('ready', '=', true)
      .where(eb => eb.or([eb('product_id', '=', productId),
        eb.and([eb('product_id', 'is', null), eb('uploaded_by', '=', actor), eb('expires_at', '>', new Date())])]))
      .orderBy('id').forUpdate().execute();
    if (allowed.length !== ids.length) throw new Problem(422, 'INVALID_IMAGE_REFERENCE', 'Ảnh đã hết hạn hoặc không thuộc hàng hóa này');
  }
  if (old.length) await trx.updateTable('product_images').set({
    product_id: null, position: null, expires_at: new Date(), ready: false, uploaded_by: null,
  }).where('product_id', '=', productId).execute();
  for (const [position, id] of ids.entries()) {
    await trx.updateTable('product_images').set({ product_id: productId, position, expires_at: null, ready: true })
      .where('id', '=', id).execute();
  }
  await trx.insertInto('audit_logs').values({ actor_id: actor, action: 'product.images', entity_id: productId,
    details: JSON.stringify({ before: old, after: ids }) }).execute();
}

export async function selectProductImages(db: Kysely<Schema>, productId: string, canSeeInactive: boolean) {
  const product = await db.selectFrom('products').select('id').where('id', '=', productId)
    .$if(!canSeeInactive, query => query.where('active', '=', true)).executeTakeFirst();
  if (!product) throw new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa');
  return db.selectFrom('product_images').select(['id', 'content_type as contentType','byte_size as byteSize','position'])
    .where('product_id', '=', productId).orderBy('position').execute();
}
export async function readProductImage(db: Kysely<Schema>, store: Pick<Storage, 'getImage'>, id: string, canSeeInactive: boolean) {
  const row = await db.selectFrom('product_images as image').innerJoin('products as product', 'product.id', 'image.product_id')
    .select(['image.content_type','image.object_key']).where('image.id', '=', id)
    .$if(!canSeeInactive, query => query.where('product.active', '=', true)).executeTakeFirst();
  if (!row) throw missing();
  const file = await store.getImage(row.object_key).catch(() => undefined);
  if (!file?.Body) throw new Problem(503, 'IMAGE_STORAGE_UNAVAILABLE', 'Ảnh chưa sẵn sàng. Vui lòng thử lại.');
  return { body: file.Body, type: row.content_type };
}

export async function cleanProductImage(db: Kysely<Schema>, store: Pick<Storage, 'removeImage'>) {
  const now = new Date();
  const lease = new Date(now.getTime() + 300_000);
  const row = await db.transaction().execute(async trx => {
    const image = await trx.selectFrom('product_images').select(['id','object_key']).where('product_id', 'is', null)
      .where('expires_at', '<=', now).where(eb => eb.or([eb('cleanup_lease_until', 'is', null), eb('cleanup_lease_until','<=',now)]))
      .orderBy('expires_at').orderBy('id').limit(1).forUpdate().skipLocked().executeTakeFirst();
    if (!image) return undefined;
    await trx.updateTable('product_images').set({ cleanup_lease_until: lease }).where('id', '=', image.id).execute();
    return image;
  });
  if (!row) return false;
  await store.removeImage(row.object_key);
  await db.deleteFrom('product_images').where('id', '=', row.id).where('product_id','is',null)
    .where('cleanup_lease_until', '=', lease).execute();
  return true;
}

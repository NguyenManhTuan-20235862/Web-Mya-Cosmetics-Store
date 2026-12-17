import { randomUUID } from 'node:crypto';
import { crc32 } from 'node:zlib';
import { type Kysely, type Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import type { Storage } from '../../platform/storage.js';

export const imageLimit = 2 * 1024 * 1024;
export const imageIdsSchema = z.array(z.uuid().toLowerCase()).max(5)
  .refine(ids => new Set(ids).size === ids.length, 'Ảnh bị trùng');
type ImageStore = Pick<Storage, 'putImage' | 'removeImage'>;
const badImage = () => new Problem(422, 'IMAGE_TYPE', 'Chỉ nhận ảnh JPEG, PNG hoặc WebP hợp lệ');
const missing = () => new Problem(404, 'IMAGE_NOT_FOUND', 'Không tìm thấy ảnh hàng hóa');

export function validateImage(data: unknown) {
  if (!Buffer.isBuffer(data) || data.length === 0) throw badImage();
  if (data.length > imageLimit) throw new Problem(413, 'IMAGE_TOO_LARGE', 'Ảnh không được vượt quá 2 MB');
  const bounded = (w: number, h: number) => w > 0 && h > 0 && w <= 8192 && h <= 8192 && w * h <= 32_000_000;
  if (data.length >= 45 && data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
    && data.readUInt32BE(8) === 13 && data.toString('ascii', 12, 16) === 'IHDR'
    && bounded(data.readUInt32BE(16), data.readUInt32BE(20))) {
    let hasImage = false;
    for (let pos = 8; pos + 12 <= data.length;) {
      const length = data.readUInt32BE(pos);
      const chunk = data.toString('ascii', pos + 4, pos + 8);
      const dataStart = pos + 4;
      pos += length + 12;
      if (pos > data.length || crc32(data.subarray(dataStart, pos - 4)) !== data.readUInt32BE(pos - 4)) break;
      if (chunk === 'IDAT' && length > 0) hasImage = true;
      if (chunk === 'IEND' && length === 0 && hasImage && pos === data.length) return 'image/png';
    }
  }
  if (data.length >= 16 && data[0] === 0xff && data[1] === 0xd8
      && data[data.length - 2] === 0xff && data[data.length - 1] === 0xd9) {
    let hasFrame = false;
    for (let pos = 2; pos + 4 <= data.length && data[pos] === 0xff;) {
      while (pos < data.length && data[pos] === 0xff) pos++;
      const marker = data[pos++];
      if (marker === 0xd9 || pos + 2 > data.length) break;
      const length = data.readUInt16BE(pos);
      if (length < 2 || pos + length > data.length - 2) break;
      if ((marker === 0xc0 || marker === 0xc1 || marker === 0xc2) && length >= 8) {
        hasFrame = bounded(data.readUInt16BE(pos + 5), data.readUInt16BE(pos + 3));
      }
      if (marker === 0xda && hasFrame && pos + length < data.length - 2) return 'image/jpeg';
      pos += length;
    }
  }
  if (data.length >= 30 && data.toString('ascii', 0, 4) === 'RIFF' &&
      data.toString('ascii', 8, 12) === 'WEBP' && data.readUInt32LE(4) === data.length - 8) {
    let imageDimensions = false;
    let validCanvas = true;
    let pos = 12;
    for (; pos + 8 <= data.length;) {
      const chunk = data.toString('ascii', pos, pos + 4);
      const size = data.readUInt32LE(pos + 4);
      const payload = pos + 8;
      pos = payload + size + size % 2;
      if (pos > data.length) break;
      if (chunk === 'VP8X') {
        if (size !== 10 || (data[payload]! & 2) !== 0) throw badImage();
        validCanvas = bounded(1 + data.readUIntLE(payload + 4, 3), 1 + data.readUIntLE(payload + 7, 3));
      } else if (chunk === 'VP8 ' && size > 10 && data.subarray(payload + 3, payload + 6).equals(Buffer.from([157,1,42]))) {
        imageDimensions = bounded(data.readUInt16LE(payload + 6) & 0x3fff, data.readUInt16LE(payload + 8) & 0x3fff);
      } else if (chunk === 'VP8L' && size > 5 && data[payload] === 0x2f) {
        const bits = data.readUInt32LE(payload + 1);
        imageDimensions = bounded(1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff));
      } else if (chunk === 'ANIM' || chunk === 'ANMF') throw badImage();
    }
    if (pos === data.length && validCanvas && imageDimensions) return 'image/webp';
  }
  throw badImage();
}

export async function uploadProductImage(db: Kysely<Schema>, store: ImageStore, actor: string, data: Buffer) {
  const content_type = validateImage(data);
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

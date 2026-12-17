import { createHash } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { replaceProductImages } from './product-images.js';

export const productDeletionInput=z.strictObject({
  confirmed:z.literal(true),version:z.string().regex(/^[a-f0-9]{64}$/u),typedSku:z.string().trim().min(1).max(64),
});
const noSku=()=>new Problem(404,'PRODUCT_NOT_FOUND','Không tìm thấy hàng hóa');
const changed=()=>new Problem(409,'PRODUCT_DELETE_CHANGED','SKU hoặc dữ liệu liên quan đã thay đổi. Hãy kiểm tra lại trước khi xóa.');
const byId=(db:Kysely<Schema>,id:string)=>db.selectFrom('products').selectAll().where('id','=',id);

async function blockers(db:Kysely<Schema>,id:string){
  const flags=await db.selectNoFrom(eb=>[
    eb.exists(eb.selectFrom('purchase_receipt_lines').select('id').where('product_id','=',id)).as('docs'),
    eb.exists(eb.selectFrom('stock_movements').select('id').where('product_id','=',id)).as('moves'),
    eb.exists(eb.selectFrom('stock_balances').select('product_id').where('product_id','=',id).where('on_hand','!=',0)).as('stock'),
    eb.exists(eb.selectFrom('stock_balances').select('product_id').where('product_id','=',id).where('version','>',0)).as('versioned'),
  ]).executeTakeFirstOrThrow();
  // Older installations may not yet have the additive stocktake migration.
  const schema = await sql<{ available: boolean; booking: boolean }>`select to_regclass('stocktake_lines') is not null as available, to_regclass('booking_lines') is not null as booking`.execute(db);
  const stocktake = schema.rows[0]?.available && await db.selectFrom('stocktake_lines').select('id')
    .where('product_id', '=', id).limit(1).executeTakeFirst();
  const booking = schema.rows[0]?.booking && (await sql<{ found: boolean }>`
    select exists(select 1 from booking_lines where product_id=${id}::uuid) as found
  `.execute(db)).rows[0]?.found;
  return [
    ...(flags.stock?['NONZERO_STOCK' as const]:[]),
    ...(flags.docs||stocktake||booking?['HAS_DOCUMENTS' as const]:[]),
    ...(flags.moves||flags.versioned?['HAS_MOVEMENTS' as const]:[]),
  ];
}
const labels={NONZERO_STOCK:'SKU còn tồn kho khác 0',HAS_DOCUMENTS:'SKU đã có trên chứng từ, kể cả phiếu nháp hoặc đã hủy',
  HAS_MOVEMENTS:'SKU từng có biến động kho'};
const versionFor=(row:unknown,photos:readonly string[])=>createHash('sha256').update(JSON.stringify([row,photos])).digest('hex');
const photoIds=async(db:Kysely<Schema>,id:string)=>
  (await db.selectFrom('product_images').select('id').where('product_id','=',id).orderBy('position').execute()).map(row=>row.id);

export async function checkProductDeletion(db:Kysely<Schema>,id:string){
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx=>{
    const row=await byId(trx,id).executeTakeFirst();
    if(!row)throw noSku();
    const reasons=await blockers(trx,id);
    return {sku:row.sku,name:row.name,active:row.active,reasons,version:reasons.length?null:versionFor(row,await photoIds(trx,id))};
  });
}

export async function deleteEligibleProduct(db:Kysely<Schema>,actor:string,id:string,input:z.infer<typeof productDeletionInput>){
  try{
    await db.transaction().execute(async trx=>{
      const groupId=(await trx.selectFrom('products').select('product_group_id').where('id','=',id).executeTakeFirst())?.product_group_id;
      if(groupId===undefined)throw noSku();
      if(groupId)await trx.selectFrom('product_groups').select('id').where('id','=',groupId).forUpdate().executeTakeFirst();
      // FOR UPDATE (not NO KEY UPDATE): serialize inserts with foreign keys referencing this SKU.
      const row=await byId(trx,id).forUpdate().executeTakeFirst();
      if(!row)throw noSku();
      if(row.product_group_id!==groupId)throw changed();
      if(row.sku!==input.typedSku)throw new Problem(422,'PRODUCT_DELETE_SKU_MISMATCH','Mã xác nhận không khớp với SKU cần xóa.');
      const reasons=await blockers(trx,id);
      if(reasons.length)throw new Problem(409,'PRODUCT_DELETE_BLOCKED',reasons.map(reason=>labels[reason]).join('; ')+'. Hãy dùng Ngừng kinh doanh thay thế.');
      const photos=await photoIds(trx,id);
      if(versionFor(row,photos)!==input.version)throw changed();
      await replaceProductImages(trx,actor,id,[]);
      await trx.deleteFrom('product_favorites').where('product_id','=',id).execute();
      await trx.deleteFrom('sale_price_overrides').where('product_id','=',id).execute();
      await trx.deleteFrom('stock_balances').where('product_id','=',id).where('on_hand','=',0).execute();
      await trx.deleteFrom('products').where('id','=',id).executeTakeFirstOrThrow();
      const removed=groupId?await trx.deleteFrom('product_groups').where('id','=',groupId)
        .where(eb=>eb.not(eb.exists(eb.selectFrom('products').select('id').where('product_group_id','=',groupId))))
        .returning('id').executeTakeFirst():undefined;
      await trx.insertInto('audit_logs').values({actor_id:actor,action:'product.delete',entity_id:id,
        details:JSON.stringify({skuSnapshot:row,imageIds:photos,deletedGroupId:removed?.id??null})}).execute();
    });
  }catch(error){
    if(error instanceof Error&&'code' in error){
      if(error.code==='23503')throw new Problem(409,'PRODUCT_DELETE_REFERENCED','SKU đang được dữ liệu khác sử dụng. Hãy dùng Ngừng kinh doanh thay thế.');
      if(error.code==='40001'||error.code==='40P01')throw changed();
    }
    throw error;
  }
}

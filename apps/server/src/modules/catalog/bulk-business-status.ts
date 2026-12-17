import { createHash } from 'node:crypto';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import { requirePermissions, type Access } from '../identity/permissions.js';
import { writeBusinessStatusRows } from './business-status.js';
import { listProductCatalog, productCatalogQuery } from './products-page.js';

const scalar=z.string().max(137);
const rawPage=z.record(z.string().regex(/^[a-zA-Z]{1,32}$/u),z.union([scalar,z.array(scalar).min(1).max(100)]))
  .refine(value=>Object.keys(value).length<=24)
  .transform(value=>({...value, includeFilters:undefined,includePrimaryImage:undefined}));
export const bulkStatusPreview=z.strictObject({
  active:z.boolean(),
  ids:z.array(z.uuid().toLowerCase()).min(1).max(100)
    .refine(ids=>new Set(ids).size===ids.length,'Không chọn trùng SKU'),
  pageQuery:rawPage,
});
export const bulkStatusInput=bulkStatusPreview.extend({
  confirmed:z.literal(true),version:z.string().regex(/^[a-f0-9]{64}$/u),
});

type Actor=Access & {id:string};
type Preview=z.infer<typeof bulkStatusPreview>;
const stale=()=>new Problem(409,'BULK_STATUS_PAGE_CHANGED','Danh sách hoặc trạng thái đã thay đổi. Hãy tải lại trang và chọn lại SKU.');

async function targets(db:Kysely<Schema>,actor:Actor,input:Preview,lock:boolean) {
  if(input.active)requirePermissions(actor,'product.inactive.view');
  const query=parse(productCatalogQuery,input.pageQuery);
  const page=await listProductCatalog(db,query,actor);
  if(page.page!==query.page)throw stale();
  const visible=new Set(page.items.flatMap(group=>group.skus.map(sku=>sku.id)));
  if(input.ids.some(id=>!visible.has(id)))throw stale();
  const rows=await db.selectFrom('products').select(['id','sku','name','active']).where('id','in',input.ids)
    .orderBy('id').$if(lock,q=>q.forNoKeyUpdate()).execute();
  if(rows.length!==input.ids.length)throw stale();
  const version=createHash('sha256').update(JSON.stringify([actor.id,input.active,query,rows])).digest('hex');
  const updatedSkus=rows.filter(row=>row.active!==input.active).length;
  return {version,rows,updatedSkus,skippedSkus:rows.length-updatedSkus,page:page.page};
}
export async function previewBulkStatus(db:Kysely<Schema>,actor:Actor,input:Preview) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx=>{
    const {version,rows,updatedSkus,skippedSkus}=await targets(trx,actor,input,false);
    return {version,skus:rows,updatedSkus,skippedSkus};
  });
}
export async function applyBulkStatus(db:Kysely<Schema>,actor:Actor,input:z.infer<typeof bulkStatusInput>) {
  try {
    return await db.transaction().setIsolationLevel('repeatable read').execute(async trx=>{
      const review=await targets(trx,actor,input,true);
      if(review.version!==input.version)throw stale();
      await writeBusinessStatusRows(trx,actor.id,input.active,review.rows.filter(row=>row.active!==input.active),
        {scope:'bulk',page:review.page});
      return {updatedSkus:review.updatedSkus,skippedSkus:review.skippedSkus};
    });
  } catch(error){
    if(error instanceof Error && 'code' in error && (error.code==='40001'||error.code==='40P01'))throw stale();
    throw error;
  }
}

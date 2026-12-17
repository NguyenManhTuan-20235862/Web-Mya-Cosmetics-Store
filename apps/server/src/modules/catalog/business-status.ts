import { createHash } from 'node:crypto';
import type { Kysely, Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

export const businessStatusScope = z.enum(['sku', 'group']);
export const businessStatusQuery = z.strictObject({
  active: z.enum(['true','false']).transform(value => value === 'true'),
});
export const businessStatusInput = z.strictObject({
  active: z.boolean(), confirmed: z.literal(true), version: z.string().regex(/^[0-9a-f]{64}$/u),
});

export type Scope = z.infer<typeof businessStatusScope>;
type Input = z.infer<typeof businessStatusInput>;
const missing = () => new Problem(404, 'BUSINESS_TARGET_NOT_FOUND', 'Không tìm thấy hàng hóa hoặc nhóm hàng');
const conflict = () => new Problem(409, 'BUSINESS_TARGET_CHANGED', 'Hàng hóa đã thay đổi. Hãy tải lại và xác nhận lại.');

async function statusTargets(db: Kysely<Schema>, scope: Scope, id: string, active: boolean, lock: boolean) {
  if (scope === 'group') {
    const group = await db.selectFrom('product_groups').select('id').where('id','=',id)
      .$if(lock, q => q.forUpdate()).executeTakeFirst();
    if (!group) throw missing();
  }
  const rows = await db.selectFrom('products').select(['id','sku','name','active'])
    .where(scope === 'group' ? 'product_group_id' : 'id','=',id).where('active','=',!active)
    .orderBy('id').$if(lock, q => q.forNoKeyUpdate()).execute();
  if (scope === 'sku' && !rows.length) {
    const exists = await db.selectFrom('products').select('id').where('id','=',id).executeTakeFirst();
    if (!exists) throw missing();
  }
  const version = createHash('sha256').update(JSON.stringify([scope,id,active,rows])).digest('hex');
  return { version, skus: rows };
}

export async function previewBusinessStatus(db: Kysely<Schema>, scope: Scope, id: string, active: boolean, canSeeInactive: boolean) {
  const current = await statusTargets(db, scope, id, active, false);
  if (!current.skus.length && !canSeeInactive) throw missing();
  return current;
}

export async function writeBusinessStatusRows(trx: Transaction<Schema>, actor: string, active: boolean,
  rows: {id:string;sku:string;active:boolean}[], context: {scope:Scope;targetId:string}|{scope:'bulk';page:number}) {
  if (!rows.length) return;
  await trx.updateTable('products').set({active}).where('id','in',rows.map(row=>row.id)).execute();
  await trx.insertInto('audit_logs').values(rows.map(row=>({
    actor_id:actor,action:'product.business_status',entity_id:row.id,
    details:JSON.stringify({...context,sku:row.sku,before:row.active,after:active}),
  }))).execute();
}

export async function updateBusinessStatus(db: Kysely<Schema>, actor: string, scope: Scope, id: string, input: Input) {
  try {
    return await db.transaction().execute(async trx => {
      const current = await statusTargets(trx, scope, id, input.active, true);
      if (current.version !== input.version) throw conflict();
      await writeBusinessStatusRows(trx,actor,input.active,current.skus,{scope,targetId:id});
      return { updatedSkus: current.skus.length };
    });
  } catch (error) {
    if (error instanceof Problem && error.status === 404) throw conflict();
    if (error instanceof Error && 'code' in error && (error.code === '40P01' || error.code === '40001')) throw conflict();
    throw error;
  }
}

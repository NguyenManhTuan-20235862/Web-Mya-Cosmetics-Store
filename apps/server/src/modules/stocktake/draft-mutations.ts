import type { Kysely } from 'kysely';
import { z } from 'zod';
import { hasPermission, type Access } from '../identity/permissions.js';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { readStocktakeDraft, stocktakeDraftInput, stocktakeProductsAtWarehouse } from './drafts.js';

type Actor = Access & { id: string };
const expectedVersion = z.number().int().positive().max(2_147_483_646);
export const stocktakeEditDraftInput = stocktakeDraftInput.omit({ requestId: true }).extend({ expectedVersion });
export const stocktakeEditNoteInput = z.strictObject({ expectedVersion, note: z.string().trim().max(1000) });

function rows(db: Kysely<Schema>, actor: Actor, id: string) {
  return db.selectFrom('stocktakes').select(['id','status','warehouse_id','created_by','assigned_to','version','note'])
    .where('id','=',id).$if(!hasPermission(actor,'stocktake.view.others'), query => query.where(eb => eb.or([
      eb('created_by','=',actor.id), eb('assigned_to','=',actor.id),
    ])));
}
function missing(): never {
  throw new Problem(404,'STOCKTAKE_NOT_FOUND','Không tìm thấy phiếu kiểm kho.');
}
async function lockForEdit(db: Kysely<Schema>, actor: Actor, id: string, version: number) {
  const row = await rows(db,actor,id).forUpdate().executeTakeFirst();
  if (!row) missing();
  if (actor.role !== 'ADMIN' && row.created_by !== actor.id && row.assigned_to !== actor.id) {
    throw new Problem(403,'FORBIDDEN','Không có quyền sửa phiếu kiểm kho của người khác.');
  }
  if (row.version !== version) {
    throw new Problem(409,'STOCKTAKE_DRAFT_CHANGED','Phiếu đã đổi. Tải lại trước khi lưu.');
  }
  return row;
}
async function requireActiveWarehouse(db: Kysely<Schema>, warehouseId: string) {
  if (!await db.selectFrom('warehouses').select('id').where('id','=',warehouseId).where('active','=',true).executeTakeFirst()) {
    throw new Problem(409,'STOCKTAKE_WAREHOUSE','Kho của phiếu đã ngừng hoạt động.');
  }
}
async function log(db: Kysely<Schema>, actor: Actor, id: string, action: string, detail: object) {
  await db.insertInto('audit_logs').values({ actor_id:actor.id, entity_id:id, action, details:JSON.stringify(detail) }).execute();
}

export async function editStocktakeDraft(db: Kysely<Schema>, actor: Actor, id: string, input: z.infer<typeof stocktakeEditDraftInput>) {
  await db.transaction().execute(async trx => {
    const draft = await lockForEdit(trx,actor,id,input.expectedVersion);
    if (draft.status !== 'DRAFT') throw new Problem(409,'STOCKTAKE_NOT_DRAFT','Chỉ sửa dòng hàng trên phiếu tạm.');
    await requireActiveWarehouse(trx,draft.warehouse_id);
    const old = await trx.selectFrom('stocktake_lines').selectAll().where('stocktake_id','=',id).execute();
    const candidates = await stocktakeProductsAtWarehouse(trx,draft.warehouse_id)
      .where('p.id','in',input.lines.map(line => line.productId)).orderBy('p.id').forShare('p').execute();
    const live = new Map(candidates.map(candidate => [candidate.id,candidate]));
    const existing = new Map(old.map(line => [line.product_id,line]));
    const replacement = input.lines.map((line, position) => {
      const item = live.get(line.productId);
      const prior = existing.get(line.productId);
      if (!item) throw new Problem(422,'STOCKTAKE_PRODUCT_UNAVAILABLE','Có SKU không tồn tại hoặc chưa gán đơn vị cơ bản.');
      if (line.version !== item.version) throw new Problem(409,'STOCKTAKE_VERSION_CHANGED',
        'Tồn của ' + item.sku + ' đã thay đổi, cần tải lại số tồn và kiểm đếm.');
      if (prior && (prior.balance_version !== item.version || prior.unit_id !== item.unitId) && line.actual !== null) {
        throw new Problem(409,'STOCKTAKE_RECOUNT_REQUIRED','Bỏ số đếm cũ của ' + item.sku + ' trước khi lưu tồn mới.');
      }
      return { ...(prior ? { id:prior.id } : {}), stocktake_id:id, position, product_id:item.id, unit_id:item.unitId,
        sku_snapshot:item.sku, name_snapshot:item.name, unit_snapshot:item.unit, active_snapshot:item.active,
        quantity_before:item.onHand, balance_version:item.version, actual_quantity:line.actual };
    });
    await trx.updateTable('stocktakes').set({ version:draft.version+1, note:input.note, updated_at:new Date() }).where('id','=',id).execute();
    await trx.deleteFrom('stocktake_lines').where('stocktake_id','=',id).execute();
    await trx.insertInto('stocktake_lines').values(replacement).execute();
    await log(trx,actor,id,'stocktake.draft.edit',{
      fromVersion:draft.version, toVersion:draft.version+1, lineCount:replacement.length,
      ...(draft.note === input.note ? {} : { before:{note:draft.note}, after:{note:input.note} }),
    });
  });
  return readStocktakeDraft(db,actor,id);
}

export async function editStocktakeNote(db: Kysely<Schema>, actor: Actor, id: string, input: z.infer<typeof stocktakeEditNoteInput>) {
  await db.transaction().execute(async trx => {
    const document = await lockForEdit(trx,actor,id,input.expectedVersion);
    if (document.status === 'CANCELLED') throw new Problem(409,'STOCKTAKE_CANCELLED','Không sửa ghi chú của phiếu đã hủy.');
    if (document.note === input.note) return;
    await trx.updateTable('stocktakes').set({ version:document.version+1, note:input.note, updated_at:new Date() }).where('id','=',id).execute();
    await log(trx,actor,id,'stocktake.note',{ before:{note:document.note}, after:{note:input.note} });
  });
  return readStocktakeDraft(db,actor,id);
}

export async function copyStocktakeCandidate(db: Kysely<Schema>, actor: Actor, id: string) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const original = await rows(trx,actor,id).executeTakeFirst();
    if (!original) missing();
    await requireActiveWarehouse(trx,original.warehouse_id);
    const lines = await trx.selectFrom('stocktake_lines').select(['product_id','sku_snapshot']).where('stocktake_id','=',id).orderBy('position').execute();
    const current = lines.length ? await stocktakeProductsAtWarehouse(trx,original.warehouse_id,actor)
      .where('p.id','in',lines.map(line => line.product_id)).execute() : [];
    const product = new Map(current.map(row => [row.id,row]));
    const omittedSkus: string[] = [];
    const candidates = lines.flatMap(line => {
      const available = product.get(line.product_id);
      if (!available) { omittedSkus.push(line.sku_snapshot); return []; }
      return [{...available, actual:null}];
    });
    return { lines:candidates, omittedSkus };
  });
}

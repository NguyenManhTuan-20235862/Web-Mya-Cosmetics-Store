import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import { hasPermission, type Access } from '../identity/permissions.js';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

export const stocktakeFavoriteInput = z.strictObject({ starred: z.boolean() });
type Actor = Access & { id: string };
const favoriteLimit = 5000;

export async function listStocktakeFavorites(db: Kysely<Schema>, actor: Actor) {
  const rows = await db.selectFrom('stocktake_favorites as f').innerJoin('stocktakes as s','s.id','f.stocktake_id')
    .select('s.id').where('f.user_id','=',actor.id)
    .$if(!hasPermission(actor,'stocktake.view.others'), query => query.where(eb => eb.or([
      eb('s.created_by','=',actor.id), eb('s.assigned_to','=',actor.id),
    ]))).orderBy('f.starred_at','desc').orderBy('s.id','desc').execute();
  return { ids:rows.map(row => row.id) };
}

export async function setStocktakeFavorite(db: Kysely<Schema>, actor: Actor, id: string, starred: boolean) {
  return db.transaction().execute(async trx => {
    const visible = await trx.selectFrom('stocktakes').select('id').where('id','=',id)
      .$if(!hasPermission(actor,'stocktake.view.others'), query => query.where(eb => eb.or([
        eb('created_by','=',actor.id), eb('assigned_to','=',actor.id),
      ]))).forShare().executeTakeFirst();
    if (!visible) throw new Problem(404,'STOCKTAKE_NOT_FOUND','Không tìm thấy phiếu kiểm kho.');
    await sql`select pg_advisory_xact_lock(hashtextextended(${'stocktake-favorites:'+actor.id},0::bigint))`.execute(trx);
    if (!starred) {
      await trx.deleteFrom('stocktake_favorites').where('user_id','=',actor.id).where('stocktake_id','=',id).execute();
      return { id, starred };
    }
    const existing = await trx.selectFrom('stocktake_favorites').select('stocktake_id')
      .where('user_id','=',actor.id).where('stocktake_id','=',id).executeTakeFirst();
    if (!existing) {
      const count = await trx.selectFrom('stocktake_favorites').select(eb => eb.fn.countAll<string>().as('total'))
        .where('user_id','=',actor.id).executeTakeFirstOrThrow();
      if (Number(count.total) >= favoriteLimit) {
        throw new Problem(409,'STOCKTAKE_FAVORITE_LIMIT','Đã đủ 5.000 phiếu quan trọng cho tài khoản này.');
      }
      await trx.insertInto('stocktake_favorites').values({ user_id:actor.id, stocktake_id:id }).execute();
    }
    return { id, starred };
  });
}

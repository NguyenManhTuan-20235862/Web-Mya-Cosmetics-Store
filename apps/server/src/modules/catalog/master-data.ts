import { sql, type Kysely, type Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

export const masterKind = z.enum(['categories', 'brands', 'locations']);
type Kind = z.infer<typeof masterKind>;
const uuid = z.uuid().toLowerCase();
const nameSchema = z.string().max(400).transform(name => name.normalize('NFC').trim().replace(/\s+/gu, ' '))
  .pipe(z.string().min(1).max(100));
const categoryInput = z.strictObject({ name: nameSchema, parentId: uuid.nullable().optional() });
const namedInput = z.strictObject({ name: nameSchema });
export const masterInput = (kind: Kind) => kind === 'categories' ? categoryInput : namedInput;
export const masterQuery = z.strictObject({ q: z.string().trim().max(100).optional() });
export const categoryOrder = z.strictObject({ parentId: uuid.nullable(),
  ids: z.array(uuid).min(1).max(5000).refine(ids => new Set(ids).size === ids.length, 'Thứ tự có mã trùng') });

type Input = z.infer<typeof categoryInput>;
type Data = { id: string; name: string; parentId?: string | null; sortOrder?: number; warehouseId?: string };
const labels = { categories: 'Nhóm hàng', brands: 'Thương hiệu', locations: 'Vị trí' };
const action = { categories: 'category', brands: 'brand', locations: 'location' };
const categoryColumns = ['id', 'name', 'parent_id as parentId', 'sort_order as sortOrder'] as const;
const locationColumns = ['id', 'name', 'warehouse_id as warehouseId'] as const;
const missing = (kind: Kind) => new Problem(404, 'CATALOG_NOT_FOUND', `${labels[kind]} không tồn tại`);
const invalidParent = () => new Problem(422, 'INVALID_PARENT', 'Nhóm cha không tồn tại');

// Use the same advisory lock as migration 011 before taking any category row locks.
async function lockTree(trx: Transaction<Schema>) {
  await sql`select pg_advisory_xact_lock(20261212, 'categories'::regclass::oid::int)`.execute(trx);
}
async function nextOrder(trx: Transaction<Schema>, parentId: string | null) {
  if (parentId && !await trx.selectFrom('categories').select('id').where('id', '=', parentId).executeTakeFirst()) {
    throw invalidParent();
  }
  return (await trx.selectFrom('categories').select(eb => eb.fn.max('sort_order').as('last'))
    .where('parent_id', 'is not distinct from', parentId).executeTakeFirstOrThrow()).last ?? -1;
}
async function audit(trx: Transaction<Schema>, actor: string, name: string, id: string, before: unknown, after: unknown) {
  await trx.insertInto('audit_logs').values({ actor_id: actor, action: name, entity_id: id,
    details: JSON.stringify({ before, after }) }).execute();
}
async function translate<T>(kind: Kind, operation: 'write' | 'delete', work: Promise<T>) {
  try { return await work; }
  catch (error) {
    const code = error instanceof Error && 'code' in error ? error.code : undefined;
    if (code === '23505') throw new Problem(409, 'CATALOG_DUPLICATE', `${labels[kind]} đã tồn tại`);
    if (kind === 'categories' && code === '23514') {
      throw new Problem(409, 'CATEGORY_CYCLE', 'Không thể chuyển nhóm vào chính nó hoặc nhóm con');
    }
    if (operation === 'delete' && (code === '23001' || code === '23503')) {
      throw new Problem(409, 'CATALOG_IN_USE', `${labels[kind]} đang được sử dụng hoặc còn nhóm con`);
    }
    throw error;
  }
}

export async function listMasterData(db: Kysely<Schema>, kind: Kind, canReadInactive: boolean, q = '') {
  // Aggregate direct SKU links only. Category counts do not roll up children.
  const source = kind === 'categories'
    ? sql`select c.id, c.name, c.parent_id as "parentId", c.sort_order as "sortOrder", c.sort_order as rank,
        (select count(*) from products p where p.category_id = c.id and (p.active or ${canReadInactive})) as total
        from categories c`
    : kind === 'brands'
      ? sql`select b.id, b.name, 0 as rank,
          (select count(*) from products p where p.brand_id = b.id and (p.active or ${canReadInactive})) as total
          from brands b`
      : sql`select l.id, l.name, l.warehouse_id as "warehouseId", 0 as rank,
          (select count(*) from product_locations pl join products p on p.id = pl.product_id
            where pl.location_id = l.id and (p.active or ${canReadInactive})) as total
          from locations l join warehouses w on w.id = l.warehouse_id where w.active`;
  const extra = kind === 'categories' ? sql`, "parentId", "sortOrder"` : kind === 'locations' ? sql`, "warehouseId"` : sql``;
  const { rows } = await sql<Data & { total: string }>`
    select id, name, total${extra} from (${source}) as data
    where strpos(lower(name), lower(${q.normalize('NFC')})) > 0 or ${q} = ''
    order by rank, name, id
  `.execute(db);
  return rows.map(({ total, ...row }) => ({ kind, ...row, skuCount: Number(total) }));
}

export async function createMasterData(db: Kysely<Schema>, actor: string, kind: Kind, input: Input) {
  return translate(kind, 'write', db.transaction().execute(async trx => {
    let row: Data;
    if (kind === 'categories') {
      await lockTree(trx);
      const parentId = input.parentId ?? null;
      row = await trx.insertInto('categories').values({ name: input.name, parent_id: parentId,
        sort_order: (await nextOrder(trx, parentId)) + 1 }).returning(categoryColumns).executeTakeFirstOrThrow();
    } else if (kind === 'brands') {
      row = await trx.insertInto('brands').values({ name: input.name }).returning(['id', 'name']).executeTakeFirstOrThrow();
    } else {
      const warehouses = await trx.selectFrom('warehouses').select('id').where('active', '=', true).limit(2).forShare().execute();
      if (warehouses.length !== 1) throw new Problem(409, 'WAREHOUSE_NOT_CONFIGURED', 'Cần thiết lập đúng một kho đang hoạt động');
      row = await trx.insertInto('locations').values({ name: input.name, warehouse_id: warehouses[0]!.id })
        .returning(locationColumns).executeTakeFirstOrThrow();
    }
    await audit(trx, actor, action[kind] + '.create', row.id, null, row);
    return { kind, ...row };
  }));
}
export async function updateMasterData(db: Kysely<Schema>, actor: string, kind: Kind, id: string, input: Input) {
  return translate(kind, 'write', db.transaction().execute(async trx => {
    let before: Data;
    let after: Data;
    if (kind === 'categories') {
      await lockTree(trx);
      const row = await trx.selectFrom('categories').select(categoryColumns).where('id', '=', id).forUpdate().executeTakeFirst();
      if (!row) throw missing(kind);
      before = row;
      const parentId = input.parentId === undefined ? row.parentId : input.parentId;
      const sortOrder = parentId === row.parentId ? row.sortOrder : (await nextOrder(trx, parentId)) + 1;
      after = await trx.updateTable('categories').set({ name: input.name, parent_id: parentId, sort_order: sortOrder })
        .where('id', '=', id).returning(categoryColumns).executeTakeFirstOrThrow();
    } else if (kind === 'brands') {
      const row = await trx.selectFrom('brands').select(['id', 'name']).where('id', '=', id).forUpdate().executeTakeFirst();
      if (!row) throw missing(kind);
      before = row;
      after = await trx.updateTable('brands').set({ name: input.name }).where('id', '=', id)
        .returning(['id', 'name']).executeTakeFirstOrThrow();
    } else {
      const row = await trx.selectFrom('locations').select(locationColumns).where('id', '=', id).forUpdate().executeTakeFirst();
      if (!row) throw missing(kind);
      before = row;
      after = await trx.updateTable('locations').set({ name: input.name }).where('id', '=', id)
        .returning(locationColumns).executeTakeFirstOrThrow();
    }
    if (before.name !== after.name || before.parentId !== after.parentId) {
      await audit(trx, actor, action[kind] + '.update', id, before, after);
    }
    return { kind, ...after };
  }));
}
export async function deleteMasterData(db: Kysely<Schema>, actor: string, kind: Kind, id: string) {
  await translate(kind, 'delete', db.transaction().execute(async trx => {
    if (kind === 'categories') await lockTree(trx);
    const before: Data | undefined = kind === 'categories'
      ? await trx.deleteFrom('categories').where('id', '=', id).returning(categoryColumns).executeTakeFirst()
      : kind === 'brands'
        ? await trx.deleteFrom('brands').where('id', '=', id).returning(['id', 'name']).executeTakeFirst()
        : await trx.deleteFrom('locations').where('id', '=', id).returning(locationColumns).executeTakeFirst();
    if (!before) throw missing(kind);
    await audit(trx, actor, action[kind] + '.delete', id, before, null);
  }));
}

export async function reorderCategories(db: Kysely<Schema>, actor: string, { parentId, ids }: z.infer<typeof categoryOrder>) {
  await db.transaction().execute(async trx => {
    await lockTree(trx);
    const before = await trx.selectFrom('categories').select(categoryColumns)
      .where('parent_id', 'is not distinct from', parentId).orderBy('sort_order').orderBy('name').orderBy('id').execute();
    const siblings = new Set(before.map(row => row.id));
    if (ids.length !== siblings.size || ids.some(id => !siblings.has(id))) {
      throw new Problem(409, 'CATEGORY_ORDER_CHANGED', 'Danh sách nhóm cùng cấp đã thay đổi. Hãy tải lại rồi sắp xếp');
    }
    if (before.every((row, index) => row.id === ids[index] && row.sortOrder === index)) return;
    await sql`update categories as c set sort_order = wanted.position::int - 1
      from unnest(${ids}::uuid[]) with ordinality as wanted(id, position) where c.id = wanted.id`.execute(trx);
    await audit(trx, actor, 'category.reorder', parentId ?? ids[0]!, before.map(row => row.id), ids);
  });
}

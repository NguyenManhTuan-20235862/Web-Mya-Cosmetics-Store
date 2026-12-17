import { createHash } from 'node:crypto';
import { sql, type Kysely, type Transaction } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { nextDocumentCode } from '../../platform/document-codes.js';
import { Problem } from '../../platform/problem.js';

const name = z.string().max(400).transform(value => value.normalize('NFC').trim().replace(/\s+/gu, ' '))
  .pipe(z.string().min(1).max(100).refine(value => !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(value)));
const id = z.uuid().toLowerCase();
const cleanText = (max: number) => z.string().transform(value => value.replace(/\r\n/gu, '\n').trim())
  .pipe(z.string().max(max).refine(value => !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(value.replace(/[\n\t]/gu, ''))));
const maybeText = (max: number, rule: (value: string) => boolean = () => true) =>
  cleanText(max).refine(value => !value || rule(value), 'Định dạng không hợp lệ')
    .nullable().transform(value => value || null).optional();

const fields = {
  name,
  groupId: id.nullable().optional(),
  phone: maybeText(32, value => /\d/u.test(value) && /^\+?[0-9 ().-]+$/u.test(value)),
  email: maybeText(254, value => z.email().safeParse(value).success),
  address: maybeText(300),
  notes: maybeText(2000),
  companyName: maybeText(200),
  taxCode: maybeText(32, value => /^[0-9-]+$/u.test(value) && /\d/u.test(value)),
  identityNumber: maybeText(32, value => /^\d+$/u.test(value)),
};

export const supplierCreate = z.strictObject({ ...fields, requestId: id });
export const supplierPatch = z.strictObject({ ...fields, name: name.optional(), expectedVersion: z.int32().positive() })
  .refine(value => Object.keys(value).some(key => key !== 'expectedVersion'), 'Cần ít nhất một trường cần sửa');
export const supplierGroupInput = z.strictObject({ name, notes: maybeText(1000) });
export const supplierFilters = z.strictObject({
  q: cleanText(100).optional(), notes: cleanText(100).optional(), groupId: id.optional(),
});
export const supplierListQuery = supplierFilters.extend({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().refine(value => [10, 20, 50, 100].includes(value)).default(20),
});
type Create = z.infer<typeof supplierCreate>;
type Patch = z.infer<typeof supplierPatch>;
type Query = z.infer<typeof supplierListQuery>;
const profileFields = ['phone', 'email', 'address', 'notes', 'company_name', 'tax_code', 'identity_number'] as const;
const basic = ['s.id', 's.code', 's.name', 's.group_id as groupId', 's.created_at as createdAt', 's.version', 'g.name as groupName'] as const;

function rows(db: Kysely<Schema>, privateRead: boolean) {
  return db.selectFrom('suppliers as s').leftJoin('supplier_groups as g', 'g.id', 's.group_id').select(basic)
    .$if(privateRead, query => query.select(['s.phone', 's.email', 's.address', 's.notes',
      's.company_name as companyName', 's.tax_code as taxCode', 's.identity_number as identityNumber']));
}

function filteredRows(db: Kysely<Schema>, input: z.infer<typeof supplierFilters>, privateRead: boolean) {
  if (input.notes && !privateRead) throw new Problem(403, 'FORBIDDEN', 'Không có quyền tìm theo ghi chú nhà cung cấp');
  return rows(db, privateRead)
    .$if(Boolean(input.groupId), query => query.where('s.group_id', '=', input.groupId!))
    .$if(Boolean(input.q), query => query.where(eb => {
      const term = (input.q ?? '').normalize('NFC');
      const where = [
        sql<boolean>`strpos(lower(s.name), lower(${term})) > 0`,
        sql<boolean>`strpos(lower(coalesce(s.code,'')), lower(${term})) > 0`,
      ];
      if (privateRead) where.push(sql<boolean>`strpos(coalesce(s.phone,''), ${term}) > 0`);
      return eb.or(where);
    }))
    .$if(Boolean(input.notes), query => query.where(sql<boolean>`strpos(lower(coalesce(s.notes,'')), lower(${input.notes ?? ''})) > 0`));
}

export async function listSuppliers(db: Kysely<Schema>, input: Query, privateRead: boolean) {
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const filtered = filteredRows(trx, input, privateRead);
    const { total } = await filtered.clearSelect().select(eb => eb.fn.countAll<string>().as('total')).executeTakeFirstOrThrow();
    const items = await filtered.orderBy(sql`s.created_at desc nulls last`).orderBy('s.id', 'desc')
      .limit(input.pageSize).offset((input.page - 1) * input.pageSize).execute();
    return { items, total: Number(total), page: input.page, pageSize: input.pageSize };
  });
}

const exportColumns = {
  code: 's.code', name: 's.name', groupName: 'g.name as groupName', createdAt: 's.created_at as createdAt',
  phone: 's.phone', email: 's.email', address: 's.address', notes: 's.notes',
  companyName: 's.company_name as companyName', taxCode: 's.tax_code as taxCode', identityNumber: 's.identity_number as identityNumber',
} as const;
export type SupplierColumn = keyof typeof exportColumns;

export function listSuppliersForExport(db: Kysely<Schema>, input: z.infer<typeof supplierFilters>, ids: string[] | undefined,
  columns: SupplierColumn[], limit: number) {
  return filteredRows(db, ids ? {} : input, true).clearSelect().select(columns.map(key => exportColumns[key]))
    .$if(ids !== undefined, query => query.where('s.id', 'in', ids!))
    .orderBy(sql`s.created_at desc nulls last`).orderBy('s.id', 'desc').limit(limit).execute();
}

export async function readSupplier(db: Kysely<Schema>, supplierId: string, privateRead: boolean) {
  const row = await rows(db, privateRead).where('s.id', '=', supplierId).executeTakeFirst();
  if (!row) throw new Problem(404, 'SUPPLIER_NOT_FOUND', 'Không tìm thấy nhà cung cấp');
  return row;
}

function values(input: Create | Patch) {
  return { name: input.name, group_id: input.groupId, phone: input.phone, email: input.email, address: input.address,
    notes: input.notes, company_name: input.companyName, tax_code: input.taxCode, identity_number: input.identityNumber };
}

async function requireGroup(trx: Transaction<Schema>, groupId: string | null | undefined) {
  if (groupId && !await trx.selectFrom('supplier_groups').select('id').where('id', '=', groupId).forKeyShare().executeTakeFirst()) {
    throw new Problem(422, 'SUPPLIER_GROUP_INVALID', 'Nhóm nhà cung cấp không tồn tại');
  }
}

async function audit(trx: Transaction<Schema>, actor: string, action: string, entity: string, details: object) {
  await trx.insertInto('audit_logs').values({ actor_id: actor, action, entity_id: entity, details: JSON.stringify(details) }).execute();
}

function translate(error: unknown) {
  if (error instanceof Error && 'code' in error && error.code === '23505' && 'constraint' in error) {
    if (error.constraint === 'suppliers_name') return new Problem(409, 'SUPPLIER_DUPLICATE', 'Tên nhà cung cấp đã tồn tại');
    if (error.constraint === 'supplier_groups_name') return new Problem(409, 'SUPPLIER_GROUP_DUPLICATE', 'Tên nhóm nhà cung cấp đã tồn tại');
    if (error.constraint === 'suppliers_code') return new Problem(409, 'SUPPLIER_CODE_CONFLICT', 'Bộ đếm mã nhà cung cấp cần đối soát');
  }
  return error;
}

export async function createSupplier(db: Kysely<Schema>, actor: string, input: Create) {
  const proposed = values(input);
  const hash = createHash('sha256').update(JSON.stringify(proposed)).digest('hex');
  try {
    return await db.transaction().execute(async trx => {
      await sql`select pg_advisory_xact_lock(hashtextextended(${'supplier:' + input.requestId}, 0::bigint))`.execute(trx);
      const replay = await trx.selectFrom('suppliers').select(['id', 'create_request_hash'])
        .where('create_request_id', '=', input.requestId).executeTakeFirst();
      if (replay) {
        if (replay.create_request_hash !== hash) throw new Problem(409, 'SUPPLIER_REQUEST_CONFLICT', 'Mã gửi đã dùng cho nội dung khác');
        return readSupplier(trx, replay.id, true);
      }
      await requireGroup(trx, input.groupId);
      const code = await nextDocumentCode(trx, 'NCC');
      const row = await trx.insertInto('suppliers').values({ ...proposed, name: input.name, code,
        create_request_id: input.requestId, create_request_hash: hash }).returning('id').executeTakeFirstOrThrow();
      await audit(trx, actor, 'supplier.create', row.id, { code, groupId: input.groupId ?? null });
      return readSupplier(trx, row.id, true);
    });
  } catch (error) { throw translate(error); }
}

export async function updateSupplier(db: Kysely<Schema>, actor: string, supplierId: string, input: Patch) {
  try {
    return await db.transaction().execute(async trx => {
      const old = await trx.selectFrom('suppliers').select(['id', 'name', 'group_id', 'version', ...profileFields])
        .where('id', '=', supplierId).forNoKeyUpdate().executeTakeFirst();
      if (!old) throw new Problem(404, 'SUPPLIER_NOT_FOUND', 'Không tìm thấy nhà cung cấp');
      if (old.version !== input.expectedVersion) throw new Problem(409, 'SUPPLIER_CHANGED', 'Nhà cung cấp đã thay đổi, hãy tải lại rồi thử lại');
      const requested = values(input);
      const diff = Object.fromEntries(Object.entries(requested).filter(([key, value]) =>
        value !== undefined && old[key as keyof typeof requested] !== value)) as Partial<typeof requested>;
      if (!Object.keys(diff).length) return readSupplier(trx, supplierId, true);
      await requireGroup(trx, diff.group_id);
      await trx.updateTable('suppliers').set({ ...diff, version: old.version + 1 }).where('id', '=', supplierId).execute();
      // Store the kinds of changed data, never phone, email, addresses, notes or identity numbers in audit.
      await audit(trx, actor, 'supplier.update', supplierId, {
        fields: Object.keys(diff), beforeVersion: old.version, afterVersion: old.version + 1,
        ...(diff.group_id !== undefined ? { beforeGroupId: old.group_id, afterGroupId: diff.group_id } : {}),
      });
      return readSupplier(trx, supplierId, true);
    });
  } catch (error) { throw translate(error); }
}

export async function listSupplierGroups(db: Kysely<Schema>, privateRead: boolean) {
  return db.selectFrom('supplier_groups').select(['id', 'name'])
    .$if(privateRead, query => query.select('notes')).orderBy('name').orderBy('id').execute();
}

export async function createSupplierGroup(db: Kysely<Schema>, actor: string, input: z.infer<typeof supplierGroupInput>) {
  try {
    return await db.transaction().execute(async trx => {
      const group = await trx.insertInto('supplier_groups').values({ name: input.name, notes: input.notes })
        .returning(['id', 'name', 'notes']).executeTakeFirstOrThrow();
      await audit(trx, actor, 'supplier_group.create', group.id, { name: group.name });
      return group;
    });
  } catch (error) { throw translate(error); }
}

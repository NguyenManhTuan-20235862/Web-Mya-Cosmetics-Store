import { sql, type Kysely, type RawBuilder } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { requireAdmin, type Access } from './permissions.js';

type Actor = Access & { id: string };
const defaultUserColumns = ['displayName','username','phone','role','status'] as const;
const userColumnKeys = [...defaultUserColumns,'email','birthDate','address','region','ward','notes'] as const;
const userColumns = z.array(z.enum(userColumnKeys)).min(1).max(userColumnKeys.length)
  .refine(values => new Set(values).size === values.length);
export const userListColumns = z.strictObject({columns: userColumns.nullable()});

export async function readUserColumns(db: Kysely<Schema>, actor: Actor) {
  requireAdmin(actor);
  const row = await db.selectFrom('user_list_column_preferences').select('visible_columns').where('user_id','=',actor.id).executeTakeFirst();
  const parsed = userColumns.safeParse(row?.visible_columns);
  return {columns: parsed.success ? parsed.data : [...defaultUserColumns]};
}

export async function saveUserColumns(db: Kysely<Schema>, actor: Actor, input: z.infer<typeof userListColumns>) {
  requireAdmin(actor);
  if (input.columns === null) {
    await db.deleteFrom('user_list_column_preferences').where('user_id','=',actor.id).execute();
  } else {
    await db.insertInto('user_list_column_preferences').values({user_id:actor.id,visible_columns:input.columns})
      .onConflict(c => c.column('user_id').doUpdateSet({visible_columns:input.columns!})).execute();
  }
  return readUserColumns(db,actor);
}
export const userDirectoryQuery = z.strictObject({
  q: z.string().trim().max(100).optional(),
  role: z.enum(['ADMIN', 'STAFF']).optional(),
  status: z.enum(['active', 'inactive', 'all']).default('active'),
  page: z.string().regex(/^\d{1,5}$/u).transform(Number).pipe(z.int().min(1).max(10000)).default(1),
  pageSize: z.enum(['10', '20', '50']).transform(Number).default(20),
});

function accounts(db: Kysely<Schema>) {
  return db.selectFrom('users as u').leftJoin('employees as e', 'e.user_id', 'u.id')
    .where('u.issuer','<>','urn:mya:origin-service')
    .select(['u.id', 'u.username', 'e.phone', 'e.email', 'u.display_name as displayName', 'u.role', 'u.active',
      'e.id as employeeId', 'e.display_name as employeeName', 'e.active as employeeActive', 'e.version as employeeVersion']);
}

type Row = Awaited<ReturnType<ReturnType<typeof accounts>['execute']>>[number];
function present(row: Row, actor: Actor) {
  return {
    id: row.id, displayName: row.displayName, role: row.role, active: row.active, isSelf: row.id === actor.id,
    username: row.username, phone: row.phone, email: row.email,
    employee: row.employeeId !== null && row.employeeName !== null && row.employeeActive !== null && row.employeeVersion !== null
      ? { id: row.employeeId, displayName: row.employeeName, active: row.employeeActive, version: row.employeeVersion } : null,
  };
}

const fold = (value: string) => value.normalize('NFD').toLowerCase().replace(/\p{M}/gu, '').replaceAll('đ', 'd');
function matches(expression: RawBuilder<unknown>, q: string) {
  return sql<boolean>`strpos(regexp_replace(translate(normalize(coalesce(${expression}, ''), NFD),
    'ABCDEFGHIJKLMNOPQRSTUVWXYZĐđ', 'abcdefghijklmnopqrstuvwxyzdd'), '[̀-ͯ]', '', 'g'), ${q}) > 0`;
}

export async function listUserAccounts(db: Kysely<Schema>, actor: Actor, input: z.infer<typeof userDirectoryQuery>) {
  requireAdmin(actor);
  const { q, role, status, page, pageSize } = input;
  const term = fold(q ?? '');
  return db.transaction().setIsolationLevel('repeatable read').execute(async trx => {
    const query = accounts(trx)
      .$if(role !== undefined, builder => builder.where('u.role', '=', role!))
      .$if(status !== 'all', builder => builder.where('u.active', '=', status === 'active'))
      .$if(term.length > 0, builder => builder.where(sql<boolean>`(${matches(sql`u.display_name`, term)} or ${matches(sql`e.display_name`, term)}
        or ${matches(sql`u.username`, term)} or ${matches(sql`e.phone`, term)} or ${matches(sql`e.email`, term)})`));
    const { total } = await query.clearSelect().select(sql<number>`count(*)::int`.as('total')).executeTakeFirstOrThrow();
    const rows = await query.select(['e.address','e.notes',sql<string|null>`to_char(e.birth_date,'YYYY-MM-DD')`.as('birthDate')])
      .orderBy('u.display_name').orderBy('u.id').offset((page - 1) * pageSize).limit(pageSize).execute();
    // Employee profiles have only a free-text address. Never infer a province or ward from it.
    return { items: rows.map(row => ({...present(row, actor), birthDate:row.birthDate, address:row.address, notes:row.notes,
      region:null, ward:null})), total, page, pageSize, hasMore: page * pageSize < total };
  });
}

export async function readUserAccount(db: Kysely<Schema>, actor: Actor, id: string) {
  requireAdmin(actor);
  const row = await accounts(db).where('u.id', '=', id).executeTakeFirst();
  if (!row) throw new Problem(404, 'USER_ACCOUNT_NOT_FOUND', 'Không tìm thấy tài khoản.');
  return present(row, actor);
}

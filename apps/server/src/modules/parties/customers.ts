import { sql, type Kysely, type RawBuilder } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { wardBelongsTo } from '../administrative-areas/catalog.js';

const customerDate = z.iso.date().refine(value => !value.startsWith('0000'));
const filterFields = {
  q: z.string().trim().max(100).refine(value => !value.includes(String.fromCharCode(0))).optional(),
  status: z.enum(['all', 'active', 'inactive']).default('all'),
  createdFrom: customerDate.optional(),
  createdTo: customerDate.optional(),
};
const datesOrdered = ({ createdFrom, createdTo }: { createdFrom?: string | undefined; createdTo?: string | undefined }) =>
  !createdFrom || !createdTo || createdFrom <= createdTo;
const dateMessage = { path: ['createdTo'], message: 'Ngày kết thúc phải từ ngày bắt đầu trở đi' };
export const customerFilters = z.strictObject(filterFields).refine(datesOrdered, dateMessage);
export const customerSearchInput = z.strictObject({
  ...filterFields,
  status: z.enum(['all', 'active', 'inactive']).default('active'),
  page: z.number().int().min(1).max(10000).default(1),
  pageSize: z.union([z.literal(10), z.literal(20), z.literal(50), z.literal(100)]).default(20),
}).refine(datesOrdered, dateMessage);

function fold(value: RawBuilder<unknown>) {
  return sql`lower(translate(normalize(${value}, NFD), ${'Đđ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323'}, 'Dd'))`;
}

function profiles(db: Kysely<Schema>, canReadContact: boolean) {
  return db.selectFrom('customers as c').select(['c.id', 'c.code', 'c.name', 'c.active', 'c.created_at as createdAt'])
    .$if(canReadContact, q => q.select('c.primary_phone as primaryPhone'));
}

export function filteredCustomers(db: Kysely<Schema>, input: z.infer<typeof customerFilters>, canSearchContact: boolean, includeContact: boolean) {
  const { status, createdFrom, createdTo } = input;
  const term = input.q?.normalize('NFC');
  let query = profiles(db, includeContact);
  if (status !== 'all') query = query.where('c.active', '=', status === 'active');
  if (createdFrom) query = query.where('c.created_at', '>=', sql<Date>`(${createdFrom}::date::timestamp at time zone 'Asia/Ho_Chi_Minh')`);
  if (createdTo) query = query.where('c.created_at', '<', sql<Date>`((${createdTo}::date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')`);
  if (term) {
    const needle = fold(sql`${term}::text`);
    query = query.where(eb => eb.or([
      sql<boolean>`strpos(${fold(sql`c.code`)}, nullif(${needle}, '')) > 0`,
      sql<boolean>`strpos(${fold(sql`c.name`)}, nullif(${needle}, '')) > 0`,
      ...(canSearchContact ? [
        sql<boolean>`strpos(c.primary_phone, ${term}) > 0`,
        sql<boolean>`strpos(c.secondary_phone, ${term}) > 0`,
      ] : []),
    ]));
  }
  return query;
}

export async function searchCustomers(db: Kysely<Schema>, input: z.infer<typeof customerSearchInput>, canReadContact: boolean) {
  const { page, pageSize } = input;
  return db.transaction().setAccessMode('read only').setIsolationLevel('repeatable read').execute(async trx => {
    const query = filteredCustomers(trx, input, canReadContact, canReadContact);
    const { total } = await query.clearSelect().select(eb => eb.fn.countAll<string>().as('total')).executeTakeFirstOrThrow();
    const items = await query.orderBy('c.created_at', 'desc').orderBy('c.id', 'desc').limit(pageSize)
      .offset((page - 1) * pageSize).execute();
    return { items, total: Number(total), page, pageSize };
  });
}

export async function readCustomer(db: Kysely<Schema>, id: string, canReadContact: boolean) {
  const row = await profiles(db, canReadContact).innerJoin('users as u', 'u.id', 'c.created_by')
    .select(['u.display_name as creatorName', 'c.version'])
    .$if(canReadContact, query => query.leftJoin('customer_addresses as a', join => join.onRef('a.customer_id', '=', 'c.id')
      .on('a.purpose', '=', 'PROFILE').on('a.active', '=', true))
      .select(['c.secondary_phone as secondaryPhone', 'a.address_line as profileAddress', 'c.email', 'c.gender',
        'c.birth_date as birthDate', 'c.facebook', 'c.notes', 'a.province_code', 'a.ward_code']))
    .where('c.id', '=', id).executeTakeFirst();
  if (!row) throw new Problem(404, 'CUSTOMER_NOT_FOUND', 'Không tìm thấy khách hàng.');
  const { province_code, ward_code, ...safe } = row;
  return canReadContact ? { ...safe, profileAddressReady: Boolean(province_code && ward_code && wardBelongsTo(ward_code, province_code)) } : safe;
}

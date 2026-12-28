import { sql, type Kysely, type RawBuilder } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { hasProvince, provinceCodeInput, wardBelongsTo, wardCodeInput } from '../administrative-areas/catalog.js';
import {forbidden,hasPermission,type Access} from '../identity/permissions.js';
import {customerDebtSummarySet,customerOpeningVerified,knownCustomerDebt} from './customer-ledger-query.js';
import { canonicalCustomerPhone, canonicalPhoneSql } from './customer-identity.js';

const customerDate = z.iso.date().refine(value => !value.startsWith('0000'));
const literalSearch=(max:number)=>z.string().trim().min(1).max(max).refine(value=>!value.includes(String.fromCharCode(0)));
const signedVnd=z.string().regex(/^(0|-?[1-9][0-9]{0,17})$/u);
const filterFields = {
  q: z.string().trim().max(100).refine(value => !value.includes(String.fromCharCode(0))).optional(),
  status: z.enum(['all', 'active', 'inactive']).default('all'),
  createdFrom: customerDate.optional(),
  createdTo: customerDate.optional(),
  creatorIds:z.array(z.uuid().toLowerCase()).min(1).max(100).refine(ids=>new Set(ids).size===ids.length).optional(),
  invoiceCode:literalSearch(100).optional(), email:literalSearch(254).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  provinceCode: provinceCodeInput.optional(), wardCode: wardCodeInput.optional(),
  debtMinVnd:signedVnd.optional(), debtMaxVnd:signedVnd.optional(), starred:z.boolean().optional(),
};
const datesOrdered = ({ createdFrom, createdTo }: { createdFrom?: string | undefined; createdTo?: string | undefined }) =>
  !createdFrom || !createdTo || createdFrom <= createdTo;
const dateMessage = { path: ['createdTo'], message: 'Ngày kết thúc phải từ ngày bắt đầu trở đi' };
const debtsOrdered=({debtMinVnd,debtMaxVnd}:{debtMinVnd?:string|undefined;debtMaxVnd?:string|undefined})=>
  debtMinVnd===undefined||debtMaxVnd===undefined||!signedVnd.safeParse(debtMinVnd).success||!signedVnd.safeParse(debtMaxVnd).success||BigInt(debtMinVnd)<=BigInt(debtMaxVnd);
const debtMessage={path:['debtMaxVnd'],message:'Khoảng nợ không hợp lệ'};
export const customerFilters = z.strictObject(filterFields).refine(datesOrdered, dateMessage).refine(debtsOrdered,debtMessage);
export const customerSearchInput = z.strictObject({
  ...filterFields,
  status: z.enum(['all', 'active', 'inactive']).default('active'),
  page: z.number().int().min(1).max(10000).default(1),
  pageSize: z.union([z.literal(10), z.literal(20), z.literal(50), z.literal(100)]).default(20),
}).refine(datesOrdered, dateMessage).refine(debtsOrdered,debtMessage);

function fold(value: RawBuilder<unknown>) {
  return sql`lower(translate(normalize(${value}, NFD), ${'Đđ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323'}, 'Dd'))`;
}

function profiles(db: Kysely<Schema>, canReadContact: boolean) {
  return db.selectFrom('customers as c').select(['c.id', 'c.code', 'c.name', 'c.active', 'c.created_at as createdAt'])
    .$if(canReadContact, q => q.select('c.primary_phone as primaryPhone'));
}

export type CustomerDirectoryAccess = {actorId:string;canReadContact:boolean;canReadDebt:boolean;canReadInvoices:boolean;canReadOtherInvoices:boolean;canReadDelivery:boolean};
export function customerDirectoryAccess(actor:Access & {id:string},salesEnabled:boolean):CustomerDirectoryAccess{
  const canReadInvoices=salesEnabled&&['invoice.view','product.view','product.saleprice.view','customer.view','finance.revenue.view'].every(permission=>hasPermission(actor,permission));
  return {actorId:actor.id,canReadContact:hasPermission(actor,'customer.sensitive.view'),canReadDebt:salesEnabled&&actor.role==='ADMIN',
    canReadInvoices,canReadOtherInvoices:hasPermission(actor,'invoice.view.others'),canReadDelivery:salesEnabled&&actor.role==='ADMIN'};
}

const stars=(actorId:string)=>sql<boolean>`exists(select 1 from sales_list_stars star where star.user_id=${actorId} and star.directory='CUSTOMER' and star.document_id=c.id)`;
export function filteredCustomers(db: Kysely<Schema>, input: z.infer<typeof customerFilters>, access: CustomerDirectoryAccess, includeContact: boolean, debtIds?:readonly string[]) {
  // Deny sensitive predicates before querying; otherwise even a count or empty export leaks data.
  if((input.email!==undefined||input.gender!==undefined||input.provinceCode!==undefined||input.wardCode!==undefined)&&!access.canReadContact || input.invoiceCode!==undefined&&!access.canReadInvoices ||
    (input.debtMinVnd!==undefined||input.debtMaxVnd!==undefined)&&!access.canReadDebt)throw forbidden();
  const { status, createdFrom, createdTo, provinceCode, wardCode, gender } = input;
  if(provinceCode!==undefined&&!hasProvince(provinceCode)||wardCode!==undefined&&(!provinceCode||!wardBelongsTo(wardCode,provinceCode)))
    throw new Problem(422,'CUSTOMER_ADDRESS_AREA','Phường/Xã không thuộc Tỉnh/Thành phố đã chọn.');
  const term = input.q?.normalize('NFC');
  let query = profiles(db, includeContact&&access.canReadContact);
  if (status !== 'all') query = query.where('c.active', '=', status === 'active');
  if (createdFrom) query = query.where('c.created_at', '>=', sql<Date>`(${createdFrom}::date::timestamp at time zone 'Asia/Ho_Chi_Minh')`);
  if (createdTo) query = query.where('c.created_at', '<', sql<Date>`((${createdTo}::date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')`);
  if (term) {
    const needle = fold(sql`${term}::text`);
    query = query.where(eb => eb.or([
      sql<boolean>`strpos(${fold(sql`c.code`)}, nullif(${needle}, '')) > 0`,
      sql<boolean>`strpos(${fold(sql`c.name`)}, nullif(${needle}, '')) > 0`,
      ...(access.canReadContact ? [
        sql<boolean>`strpos(c.primary_phone, ${term}) > 0`,
        sql<boolean>`strpos(c.secondary_phone, ${term}) > 0`,
        ...(/^\+?[0-9]{7,15}$/u.test(canonicalCustomerPhone(term)) ? [
          sql<boolean>`${canonicalPhoneSql('c.primary_phone')} = ${canonicalCustomerPhone(term)}`,
          sql<boolean>`${canonicalPhoneSql('c.secondary_phone')} = ${canonicalCustomerPhone(term)}`,
        ] : []),
      ] : []),
    ]));
  }
  if(input.creatorIds)query=query.where('c.created_by','in',input.creatorIds);
  if(input.email!==undefined)query=query.where(sql<boolean>`strpos(lower(c.email),lower(${input.email}))>0`);
  // The EXISTS predicate keeps one customer even when multiple active profile/shipping addresses match.
  if(gender!==undefined)query=query.where('c.gender','=',gender);
  if(provinceCode!==undefined)query=query.where(sql<boolean>`exists(select 1 from customer_addresses a
    where a.customer_id=c.id and a.active and a.purpose in ('PROFILE','SHIPPING') and a.province_code=${provinceCode}
    ${wardCode!==undefined?sql`and a.ward_code=${wardCode}`:sql``})`);
  if(input.invoiceCode!==undefined)query=query.where(sql<boolean>`(exists(select 1 from sales_pos_invoices i where i.customer_id=c.id
    and ${access.canReadOtherInvoices?sql`true`:sql`i.created_by=${access.actorId}`} and strpos(lower(i.code),lower(${input.invoiceCode}))>0)
    ${access.canReadDelivery?sql`or exists(select 1 from delivery_invoices i where i.customer_id=c.id and strpos(lower(i.code),lower(${input.invoiceCode}))>0)`:sql``})`);
  if(input.starred!==undefined)query=query.where(sql<boolean>`${stars(access.actorId)}=${input.starred}`);
  const low=input.debtMinVnd,high=input.debtMaxVnd;
  if(debtIds!==undefined)query=debtIds.length?query.where('c.id','in',debtIds):query.where(sql<boolean>`false`);
  else if(low!==undefined&&high!==undefined)query=query.where(sql<boolean>`(${knownCustomerDebt(sql`c.id`)}) between ${low}::numeric and ${high}::numeric`);
  else if(low!==undefined)query=query.where(sql<boolean>`(${knownCustomerDebt(sql`c.id`)})>=${low}::numeric`);
  else if(high!==undefined)query=query.where(sql<boolean>`(${knownCustomerDebt(sql`c.id`)})<=${high}::numeric`);
  return query;
}

// Scalar proof remains faster for small filtered sets. The broad 5,000-customer
// range measured >10s; aggregate identical ledger events/invalid sources once.
export async function matchingDebtCustomers(db:Kysely<Schema>,input:z.infer<typeof customerFilters>,access:CustomerDirectoryAccess){
  const {debtMinVnd:low,debtMaxVnd:high,...withoutDebt}=input;
  if(!access.canReadDebt||(low===undefined&&high===undefined))return undefined;
  const probe=await filteredCustomers(db,withoutDebt,access,false).clearSelect().select('c.id').limit(501).execute();
  if(probe.length<=500)return undefined;
  const predicate=low!==undefined&&high!==undefined?sql`d.debt::numeric between ${low}::numeric and ${high}::numeric`:
    low!==undefined?sql`d.debt::numeric>=${low}::numeric`:sql`d.debt::numeric<=${high}::numeric`;
  const {rows}=await sql<{id:string}>`select d.id from (${customerDebtSummarySet(low,high)}) d where ${predicate}`.execute(db);
  return rows.map(row=>row.id);
}

export async function searchCustomers(db: Kysely<Schema>, input: z.infer<typeof customerSearchInput>, access: CustomerDirectoryAccess) {
  const { page, pageSize } = input;
  return db.transaction().setAccessMode('read only').setIsolationLevel('repeatable read').execute(async trx => {
    // This short interactive query has many monetary proof branches. JIT compilation can
    // dominate the indexed lookup (despite few matching rows); scope the setting to this transaction.
    if(access.canReadDebt)await sql`set local jit=off`.execute(trx);
    const debtIds=await matchingDebtCustomers(trx,input,access);
    const query = filteredCustomers(trx, input, access, true, debtIds);
    const { total } = await query.clearSelect().select(eb => eb.fn.countAll<string>().as('total')).executeTakeFirstOrThrow();
    // Deep pages must not calculate monetary proof for thousands of skipped customers.
    // Keep filtering/count unchanged, then resolve the visible IDs in this same snapshot.
    const keys=(await query.clearSelect().select('c.id')
      .orderBy('c.created_at','desc').orderBy('c.id','desc').limit(pageSize).offset((page-1)*pageSize).execute()).map(row=>row.id);
    const items = keys.length?await profiles(trx,access.canReadContact).where('c.id','in',keys)
      .innerJoin('users as creator','creator.id','c.created_by')
      .select(['c.created_by as creatorId','creator.display_name as creatorName']).select(stars(access.actorId).as('starred'))
      .$if(access.canReadContact,q=>q.select('c.email'))
      .$if(access.canReadDebt,q=>q.select(sql<string|null>`(${knownCustomerDebt(sql`c.id`)})::text`.as('debtVnd')).select(customerOpeningVerified(sql`c.id`).as('debtOpeningVerified')))
      .orderBy('c.created_at', 'desc').orderBy('c.id', 'desc').execute():[];
    const creators=await trx.selectFrom('users as u').select(['u.id','u.display_name as name','u.active'])
      .where(sql<boolean>`exists(select 1 from customers c where c.created_by=u.id)`).orderBy('u.display_name').orderBy('u.id').execute();
    return { items, total: Number(total), page, pageSize, creators };
  });
}

export async function readCustomer(db: Kysely<Schema>, id: string, canReadContact: boolean) {
  const row = await profiles(db, canReadContact).innerJoin('users as u', 'u.id', 'c.created_by')
    .select(['u.display_name as creatorName', 'c.version'])
    .$if(canReadContact, query => query.leftJoin('customer_addresses as a', join => join.onRef('a.customer_id', '=', 'c.id')
      .on('a.purpose', '=', 'PROFILE').on('a.active', '=', true))
      .select(['c.secondary_phone as secondaryPhone', 'a.address_line as profileAddress', 'c.email', 'c.gender',
        'c.birth_date as birthDate', 'c.facebook', 'c.notes', 'a.province_code', 'a.ward_code']).select(sql<boolean>`c.photo_id is not null`.as('hasPhoto')))
    .where('c.id', '=', id).executeTakeFirst();
  if (!row) throw new Problem(404, 'CUSTOMER_NOT_FOUND', 'Không tìm thấy khách hàng.');
  const { province_code, ward_code, ...safe } = row;
  return canReadContact ? { ...safe, profileAddressReady: Boolean(province_code && ward_code && wardBelongsTo(ward_code, province_code)) } : safe;
}

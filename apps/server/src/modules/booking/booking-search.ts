import { z } from 'zod';
import { sql } from 'kysely';
import { Problem } from '../../platform/problem.js';

export const bookingStatus = z.enum(['DRAFT', 'OPEN', 'CANCELLED', 'COMPLETED','MERGED','FINISHED']);
const paymentMethod = z.enum(['CASH','BANK']);
const multiple = <T extends z.ZodType>(item: T, max: number) =>
  z.union([item, z.array(item).max(max)]).transform(value => Array.isArray(value) ? value : [value]);
const searchText = z.string().trim().max(100);
const filterFields = z.strictObject({
  id:z.uuid().optional(),
  sellerId:z.uuid().optional(), sellerIds:multiple(z.uuid(),50).optional(),
  creatorId:z.uuid().optional(), creatorIds:multiple(z.uuid(),50).optional(),
  q: searchText.optional(), product:searchText.optional(), customer:searchText.optional(),note:searchText.optional(),
  paymentMethod:multiple(paymentMethod,2).optional(),
  starred:z.union([z.boolean(),z.enum(['true','false'])]).transform(value=>value===true||value==='true').optional(),
  status:multiple(bookingStatus,6).optional(), from:z.iso.date().optional(),to:z.iso.date().optional(),
});
const validFilters = (input:z.infer<typeof filterFields>) =>
  (!input.from || !input.to || input.from <= input.to) &&
  !(input.sellerId && input.sellerIds?.length) && !(input.creatorId && input.creatorIds?.length);
export const bookingFilters=filterFields.refine(validFilters,'Ngày hoặc bộ lọc nhân viên không hợp lệ.');
export const bookingListQuery = filterFields.extend({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.enum(['10', '20', '50', '100']).default('20').transform(Number),
}).refine(validFilters,'Ngày hoặc bộ lọc nhân viên không hợp lệ.');

export type BookingFilters = z.infer<typeof bookingFilters>;
export type BookingSearch = z.infer<typeof bookingListQuery>;
export type BookingAccess = {canViewCustomer?:boolean;canViewPayment?:boolean};
const folded = (value: unknown) => sql`lower(translate(normalize(${value}, NFD), ${'Đđ\u0300\u0301\u0302\u0303\u0306\u0309\u031b\u0323'}, 'Dd'))`;
const contains=(column:unknown,term:string)=>sql`strpos(${folded(column)},${folded(term.normalize('NFC'))})>0`;
const productMatches=(term:string)=>sql`exists(select 1 from booking_lines m where m.booking_id=b.id and
  (${contains(sql.ref('m.sku_snapshot'),term)} or ${contains(sql.ref('m.name_snapshot'),term)}))`;
const customerMatches=(term:string)=>sql`(${contains(sql`b.customer_snapshot->>'code'`,term)} or ${contains(sql`b.customer_snapshot->>'name'`,term)})`;
export const bookingStar=(actorId:string)=>sql`exists(select 1 from sales_list_stars star where star.directory='BOOKING' and star.user_id=${actorId} and star.document_id=b.id)`;

/** Shared SQL predicate. Source alias b must be bookings; all callers retain the same owner and field scope. */
export function bookingPredicate(actorId:string,canViewOthers:boolean,access:BookingAccess,query?:BookingFilters){
  if(query?.customer&&!access.canViewCustomer)throw new Problem(403,'FORBIDDEN','Không có quyền lọc khách hàng.');
  if(query?.paymentMethod?.length&&!access.canViewPayment)throw new Problem(403,'FORBIDDEN','Không có quyền lọc phương thức thanh toán.');
  const sellers=query?.sellerIds?.length?query.sellerIds:query?.sellerId?[query.sellerId]:[];
  const creators=query?.creatorIds?.length?query.creatorIds:query?.creatorId?[query.creatorId]:[];
  const conditions=[
    sql`(${canViewOthers} or b.created_by=${actorId})`,
    query?.id?sql`b.id=${query.id}`:sql`true`,
    sellers.length?sql`b.seller_id=any(${sellers}::uuid[])`:sql`true`,
    creators.length?sql`b.created_by=any(${creators}::uuid[])`:sql`true`,
    query?.status?.length?sql`b.status=any(${query.status}::text[])`:sql`true`,
    query?.from?sql`b.booked_at >= (${query.from}::date::timestamp at time zone 'Asia/Ho_Chi_Minh')`:sql`true`,
    query?.to?sql`b.booked_at < ((${query.to}::date+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')`:sql`true`,
    query?.q?sql`(${contains(sql.ref('b.code'),query.q)} or ${contains(sql.ref('b.origin_order_code'),query.q)}
      or (${access.canViewCustomer??false} and ${customerMatches(query.q)}) or ${productMatches(query.q)})`:sql`true`,
    query?.product?productMatches(query.product):sql`true`,
    query?.customer?customerMatches(query.customer):sql`true`,
    query?.note?contains(sql.ref('b.note'),query.note):sql`true`,
    query?.paymentMethod?.length?sql`exists(select 1 from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id
      where booking_effective_id(e.booking_id)=b.id and e.entry_kind='DEPOSIT' and e.amount_vnd>0 and a.kind=any(${query.paymentMethod}::text[]))`:sql`true`,
    query?.starred===undefined?sql`true`:sql`${bookingStar(actorId)}=${query.starred}`,
  ];
  return sql.join(conditions,sql` and `);
}

import { sql } from 'kysely';
import { z } from 'zod';

const signedVnd = z.string().regex(/^(0|-?[1-9][0-9]{0,17})$/u);
const cleanSearch = z.string().transform(value => value.replace(/\r\n/gu, '\n').trim())
  .pipe(z.string().max(100).refine(value => !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(value.replace(/[\n\t]/gu, ''))));
export const supplierFilterFields = {
  q: cleanSearch.optional(), notes: cleanSearch.optional(), groupId: z.uuid().toLowerCase().optional(),
  from: z.iso.date().optional(), to: z.iso.date().optional(),
  grossMinVnd: signedVnd.optional(), grossMaxVnd: signedVnd.optional(),
  debtMinVnd: signedVnd.optional(), debtMaxVnd: signedVnd.optional(),
};
export type SupplierFilters = z.infer<z.ZodObject<typeof supplierFilterFields>>;
const ordered = (min?:string,max?:string) => min === undefined || max === undefined ||
  !signedVnd.safeParse(min).success || !signedVnd.safeParse(max).success || BigInt(min) <= BigInt(max);
export const orderedSupplierFilters = (q:SupplierFilters) =>
  (!q.from || !q.to || q.from <= q.to) && ordered(q.grossMinVnd,q.grossMaxVnd) && ordered(q.debtMinVnd,q.debtMaxVnd);
export const supplierFilters = z.strictObject(supplierFilterFields).refine(orderedSupplierFilters);
export const hasMoneyRange = (q:SupplierFilters) => [q.grossMinVnd,q.grossMaxVnd,q.debtMinVnd,q.debtMaxVnd].some(v=>v!==undefined);
export const hasFinanceFilters = (q:SupplierFilters) => hasMoneyRange(q) || q.from!==undefined || q.to!==undefined;
export const supplierMoneyFilterKeys = ['from','to','grossMinVnd','grossMaxVnd','debtMinVnd','debtMaxVnd'] as const;

// Same base predicate for the public directory, aggregate finance and export. No
// joining purchase/debt data for unprivileged or unfiltered directory reads.
export function supplierCandidates(q:SupplierFilters,privateRead:boolean) {
 const term=(q.q??'').normalize('NFC');
 return sql`select id,created_at from suppliers s where
   (${q.groupId??null}::uuid is null or s.group_id=${q.groupId??null})
   and (${q.notes??''}='' or strpos(lower(coalesce(s.notes,'')),lower(${q.notes??''}))>0)
   and (${term}='' or strpos(lower(s.name),lower(${term}))>0 or strpos(lower(coalesce(s.code,'')),lower(${term}))>0
     ${privateRead?sql`or strpos(coalesce(s.phone,''),${term})>0`:sql``})`;
}

// Reuse the existing finance arithmetic unchanged. Bounds are applied only
// after purchase-period gross and all-time signed debt have been calculated.
export function supplierFinanceCte(q:SupplierFilters) {
return sql`with filtered as (${supplierCandidates(q,true)}), purchases as (
      select p.supplier_id,sum(case when d.snapshot->>'totalMinor' ~ '^[0-9]{1,18}$' then (d.snapshot->>'totalMinor')::numeric else 0 end) as gross
      from purchase_receipts p join filtered f on f.id=p.supplier_id left join documents d on d.receipt_id=p.id
      where p.status='COMPLETED' and (${q.from??null}::date is null or (p.completed_at at time zone 'Asia/Ho_Chi_Minh')::date>=${q.from??null}::date)
      and (${q.to??null}::date is null or (p.completed_at at time zone 'Asia/Ho_Chi_Minh')::date<=${q.to??null}::date) group by p.supplier_id
    ), returns as (
      select p.supplier_id,sum(p.total_minor) as returned from purchase_returns p join filtered f on f.id=p.supplier_id where p.status='RETURNED'
      and (${q.from??null}::date is null or (p.completed_at at time zone 'Asia/Ho_Chi_Minh')::date>=${q.from??null}::date)
      and (${q.to??null}::date is null or (p.completed_at at time zone 'Asia/Ho_Chi_Minh')::date<=${q.to??null}::date) group by p.supplier_id
    ), debt as (select l.supplier_id,sum(l.amount_vnd) as debt from supplier_debt_ledger l join filtered f on f.id=l.supplier_id group by l.supplier_id),
    totals as (select f.id,f.created_at,coalesce(p.gross,0) gross,coalesce(p.gross,0)-coalesce(r.returned,0) net,coalesce(d.debt,0) debt
      from filtered f left join purchases p on p.supplier_id=f.id left join returns r on r.supplier_id=f.id left join debt d on d.supplier_id=f.id),
    matched as (select * from totals where
     (${q.grossMinVnd??null}::numeric is null or gross>=${q.grossMinVnd??null}::numeric)
     and (${q.grossMaxVnd??null}::numeric is null or gross<=${q.grossMaxVnd??null}::numeric)
     and (${q.debtMinVnd??null}::numeric is null or debt>=${q.debtMinVnd??null}::numeric)
     and (${q.debtMaxVnd??null}::numeric is null or debt<=${q.debtMaxVnd??null}::numeric))`;
}
export function matchedSupplierIds(q:SupplierFilters,privateRead:boolean) {
 return hasMoneyRange(q)
  ? sql<string>`(${supplierFinanceCte(q)} select id from matched)`
  : sql<string>`(select id from (${supplierCandidates(q,privateRead)}) candidate)`;
}

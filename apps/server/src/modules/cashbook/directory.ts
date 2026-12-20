import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { cashId, cashText } from './operations.js';

export const voucherQuery = z.strictObject({
  accountId: cashId.optional(), q: cashText(80).optional(),
  from: z.iso.date().optional(), to: z.iso.date().optional(),
  direction: z.enum(['receipt','expense']).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).refine(q => !(q.from && q.to && q.from > q.to));

type Row = { id: string; accountId: string; accountName: string; code: string; amountVnd: string; postedAt: Date;
  sourceKind: string; sourceId: string; sourceCode: string | null };
type Totals = { openingVnd: string; receivedVnd: string; paidVnd: string; balanceVnd: string };
const select = sql`e.id,e.account_id as "accountId",a.name as "accountName",e.code,e.amount_vnd::text as "amountVnd",
  e.posted_at as "postedAt", case when i.id is not null then 'POS_INVOICE' when s.id is not null then 'POS_RETURN'
  else 'PURCHASE_RECEIPT' end as "sourceKind",coalesce(i.id,s.id,p.id) as "sourceId",coalesce(i.code,s.code,p.code) as "sourceCode"`;
const joins = sql`from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id
  left join sales_pos_invoices i on i.id=e.invoice_id left join sales_pos_returns s on s.id=e.return_id
  left join purchase_receipts p on p.id=e.purchase_receipt_id`;
const dto = (row: Row) => ({ ...row, postedAt: row.postedAt.toISOString() });

export async function listCashVouchers(db: Kysely<Schema>, query: z.infer<typeof voucherQuery>) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx => {
    const lower = query.from ? new Date(query.from + 'T00:00:00+07:00') : null;
    const upper = query.to ? new Date(new Date(query.to + 'T00:00:00+07:00').getTime() + 86_400_000) : null;
    const account = query.accountId ?? null;
    const filter = sql`where (${account}::uuid is null or e.account_id=${account})
      and (${lower}::timestamptz is null or e.posted_at>=${lower})
      and (${upper}::timestamptz is null or e.posted_at<${upper})
      and (${query.direction ?? null}::text is null or (e.amount_vnd>0)=(${query.direction ?? null}::text='receipt'))
      and strpos(lower(e.code),lower(${query.q ?? ''}))>0`;
    const [rows,count,totals,funds] = await Promise.all([
      sql<Row>`select ${select} ${joins} ${filter} order by e.posted_at desc,e.id desc limit ${query.pageSize}
        offset ${(query.page-1)*query.pageSize}`.execute(trx),
      sql<{ total: number }>`select count(*)::int as total from cashbook_cash_entries e ${filter}`.execute(trx),
      sql<Totals>`select
        coalesce(sum(amount_vnd) filter(where posted_at<${lower}::timestamptz),0)::text as "openingVnd",
        coalesce(sum(amount_vnd) filter(where (${lower}::timestamptz is null or posted_at>=${lower}) and amount_vnd>0),0)::text as "receivedVnd",
        coalesce(-sum(amount_vnd) filter(where (${lower}::timestamptz is null or posted_at>=${lower}) and amount_vnd<0),0)::text as "paidVnd",
        coalesce(sum(amount_vnd),0)::text as "balanceVnd"
        from cashbook_cash_entries where (${account}::uuid is null or account_id=${account}) and
          (${upper}::timestamptz is null or posted_at<${upper})`.execute(trx),
      sql<{ id: string; name: string; kind: 'CASH' | 'BANK'; active: boolean }>`
        select id,name,kind,active from cashbook_cash_accounts order by kind,name,id`.execute(trx),
    ]);
    return { items: rows.rows.map(dto), total: count.rows[0]!.total, page: query.page, pageSize: query.pageSize,
      totals: totals.rows[0]!, funds: funds.rows };
  });
}

export async function readCashVoucher(db: Kysely<Schema>, id: string) {
  const { rows: [row] } = await sql<Row>`select ${select} ${joins} where e.id=${id}`.execute(db);
  if (!row) throw new Problem(404,'CASH_VOUCHER_NOT_FOUND','Không tìm thấy phiếu.');
  return dto(row);
}

import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
    alter table cashbook_cash_entries drop constraint cashbook_cash_entries_return_id_key;
    create index cashbook_return_entries on cashbook_cash_entries(return_id) where return_id is not null;
    create table sales_pos_return_disbursements (
      voucher_id uuid primary key references cashbook_cash_entries(id),
      return_id uuid not null references sales_pos_return_postings(return_id),
      receipt_id uuid not null references cashbook_cash_entries(id),
      actor_id uuid not null references users(id),
      request_id uuid not null,
      input_hash text not null,
      unique(actor_id,request_id)
    );
    create index sales_return_disbursements_receipt on sales_pos_return_disbursements(receipt_id);
  `.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`
    lock table sales_pos_return_disbursements,cashbook_cash_entries in access exclusive mode;
    do $$ begin
      if exists(select 1 from sales_pos_return_disbursements) then
        raise exception 'Posted refund vouchers exist; preserve refund history';
      end if;
    end $$;
    drop table sales_pos_return_disbursements;
    drop index cashbook_return_entries;
    alter table cashbook_cash_entries add unique(return_id);
  `.execute(db);
}

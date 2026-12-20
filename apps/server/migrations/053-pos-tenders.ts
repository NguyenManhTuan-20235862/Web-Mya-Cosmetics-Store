import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
    alter table sales_pos_invoices alter column cash_account_id drop not null;
    create table sales_pos_tenders (
      invoice_id uuid primary key references sales_pos_invoices(id),
      price_list_id uuid references sale_price_lists(id),
      price_list_name text not null,
      cash_vnd numeric(18,0) not null check(cash_vnd>=0),
      bank_vnd numeric(18,0) not null check(bank_vnd>=0),
      change_vnd numeric(18,0) not null check(change_vnd>=0),
      bank_account_id uuid references cashbook_cash_accounts(id),
      check ((bank_vnd>0)=(bank_account_id is not null)),
      check (change_vnd=0 or cash_vnd>0)
    );
    create unique index pos_invoice_account_receipt on cashbook_cash_entries(invoice_id,account_id) where invoice_id is not null;
    alter table cashbook_cash_entries drop constraint cashbook_cash_entries_invoice_id_key;
  `.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`
    lock table sales_pos_invoices,cashbook_cash_entries,sales_pos_tenders in access exclusive mode;
    do $$ begin
      if exists(select 1 from sales_pos_tenders) then raise exception 'POS tender history must be preserved'; end if;
    end $$;
    alter table cashbook_cash_entries add unique(invoice_id);
    drop index pos_invoice_account_receipt;
    drop table sales_pos_tenders;
    alter table sales_pos_invoices alter column cash_account_id set not null;
  `.execute(db);
}

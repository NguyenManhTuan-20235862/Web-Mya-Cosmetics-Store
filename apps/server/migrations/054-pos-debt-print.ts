import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
    create table sales_pos_receivables (
      invoice_id uuid primary key references sales_pos_invoices(id),
      customer_id uuid not null references customers(id),
      amount_vnd numeric(18,0) not null check(amount_vnd>0),
      posted_at timestamptz not null
    );
    create index sales_pos_receivables_customer on sales_pos_receivables(customer_id,posted_at);
    create table sales_pos_print_profiles (
      invoice_id uuid primary key references sales_pos_invoices(id),
      name text not null check(btrim(name)<>''),
      phone text,
      address text
    );
  `.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`
    lock table sales_pos_receivables,sales_pos_print_profiles in access exclusive mode;
    do $$ begin
      if exists(select 1 from sales_pos_receivables) or exists(select 1 from sales_pos_print_profiles) then
        raise exception 'POS debt or print history must be preserved';
      end if;
    end $$;
    drop table sales_pos_receivables,sales_pos_print_profiles;
  `.execute(db);
}

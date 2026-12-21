import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
    create table sales_pos_return_postings (
      return_id uuid primary key references sales_pos_returns(id),
      debt_offset_vnd numeric(18,0) not null check(debt_offset_vnd>=0),
      refund_due_vnd numeric(18,0) not null check(refund_due_vnd>=0)
    );
  `.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`
    lock table sales_pos_return_postings in access exclusive mode;
    do $$ begin
      if exists(select 1 from sales_pos_return_postings) then
        raise exception 'Posted sales returns exist; preserve return accounting history';
      end if;
    end $$;
    drop table sales_pos_return_postings;
  `.execute(db);
}

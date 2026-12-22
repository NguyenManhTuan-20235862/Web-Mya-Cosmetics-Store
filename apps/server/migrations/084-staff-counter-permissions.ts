import {sql,type Kysely} from 'kysely';
const codes = ['finance.revenue.view', 'invoice.view', 'invoice.view.others', 'invoice.create', 'invoice.payment.collect', 'invoice.print'] as const;
export async function up(db: Kysely<unknown>) {
  await sql`insert into permissions(code) select unnest(${codes}::text[])`.execute(db);
}
export async function down(db: Kysely<unknown>) {
  await sql`do $$ begin
    if exists(select 1 from user_permissions where permission_code like 'invoice.%' or permission_code='finance.revenue.view') then
      raise exception 'Revoke counter permissions explicitly before rollback';
    end if;
  end $$`.execute(db);
  await sql`delete from permissions where code=any(${codes}::text[])`.execute(db);
}

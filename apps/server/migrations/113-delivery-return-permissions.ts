import { sql, type Kysely } from 'kysely';

const codes = ['shipment.view','shipment.view.others','shipment.create','shipment.process','sales_return.view','sales_return.create'];

export async function up(db: Kysely<unknown>) {
  // Staff remains default-denied; only permission definitions are inserted.
  await sql`insert into permissions(code) select unnest(${codes}::text[])`.execute(db);
}
export async function down(db: Kysely<unknown>) {
  await sql`do $$ begin
    if exists(select 1 from user_permissions where permission_code in ('shipment.view','shipment.view.others','shipment.create','shipment.process','sales_return.view','sales_return.create'))
      or exists(select 1 from role_permissions where permission_code in ('shipment.view','shipment.view.others','shipment.create','shipment.process','sales_return.view','sales_return.create')) then
      raise exception 'Revoke delivery/return permissions explicitly before rollback';
    end if;
  end $$`.execute(db);
  await sql`delete from permissions where code=any(${codes}::text[])`.execute(db);
}

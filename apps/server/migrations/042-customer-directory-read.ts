import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    insert into permissions (code) values ('customer.view'), ('customer.sensitive.view');
    create index customers_directory_order on customers (created_at desc, id desc);
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    do $$ begin
      if exists (select 1 from user_permissions where permission_code in ('customer.view', 'customer.sensitive.view'))
      then raise exception 'Cannot remove customer permissions while assigned'; end if;
    end $$;
    delete from permissions where code in ('customer.view', 'customer.sensitive.view');
    drop index customers_directory_order;
  `.execute(db);
}

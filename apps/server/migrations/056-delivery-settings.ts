import {sql,type Kysely} from 'kysely';
export async function up(db:Kysely<unknown>) {
  await sql`
    create table delivery_settings (
      id boolean primary key check(id), default_delivery boolean not null default false,
      version integer not null default 1 check(version>0)
    );
    insert into delivery_settings(id) values(true);
  `.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`
    lock table delivery_settings in access exclusive mode;
    do $$ begin if exists(select 1 from delivery_settings where version<>1) then
      raise exception 'Delivery settings modified; keep history'; end if; end $$;
    drop table delivery_settings;
  `.execute(db);
}

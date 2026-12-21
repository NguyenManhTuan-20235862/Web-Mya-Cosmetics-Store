import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`alter table users add column login_not_before timestamptz,
    add column password_reset_pending boolean not null default false,
    add column disable_sync_pending boolean not null default false,
    add column password_reset_restore boolean not null default false,add column password_reset_ticket uuid`.execute(db);
}

export async function down(db:Kysely<unknown>) {
  await sql`lock table users in access exclusive mode;
    do $$ begin
      if exists(select 1 from users where login_not_before is not null or password_reset_pending or disable_sync_pending)
        then raise exception 'Cannot remove active account safeguards'; end if;
    end $$;
    alter table users drop column login_not_before,drop column password_reset_pending,drop column disable_sync_pending,
      drop column password_reset_restore,drop column password_reset_ticket`.execute(db);
}

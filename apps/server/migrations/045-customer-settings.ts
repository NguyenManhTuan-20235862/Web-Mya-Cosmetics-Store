import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    create table customer_profile_policy (
      singleton boolean primary key default true check (singleton),
      required_fields text[] not null default '{}'
        check (required_fields <@ array['primaryPhone','email','gender','birthDate','profileAddress','facebook']::text[]),
      version integer not null default 1 check (version >= 1)
    );
    insert into customer_profile_policy default values;
    insert into permissions (code) values ('customer.export');
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table customer_profile_policy in access exclusive mode;
    do $$ begin
      if exists (select 1 from customer_profile_policy where version > 1)
        or exists (select 1 from user_permissions where permission_code = 'customer.export')
      then raise exception 'Cannot remove configured customer policy or assigned exports'; end if;
    end $$;
    delete from permissions where code = 'customer.export';
    drop table customer_profile_policy;
  `.execute(db);
}

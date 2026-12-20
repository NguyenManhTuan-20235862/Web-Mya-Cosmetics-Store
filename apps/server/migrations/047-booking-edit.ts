import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    alter table bookings add column version integer not null default 1 check (version >= 1);
    create table booking_edits (
      booking_id uuid not null references bookings(id),
      actor_id uuid not null references users(id),
      request_id uuid not null,
      input_hash text not null,
      result_version integer not null,
      result_status text not null check (result_status in ('DRAFT','OPEN')),
      primary key (booking_id, actor_id, request_id)
    );
    insert into permissions(code) values ('booking.edit');
    insert into role_permissions(role, permission_code) values ('ADMIN', 'booking.edit');
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table bookings, booking_edits in access exclusive mode;
    do $$ begin
      if exists (select 1 from booking_edits) then raise exception 'Cannot remove booking edit history'; end if;
    end $$;
    delete from role_permissions where permission_code='booking.edit';
    delete from user_permissions where permission_code='booking.edit';
    delete from permissions where code='booking.edit';
    drop table booking_edits;
    alter table bookings drop column version;
  `.execute(db);
}

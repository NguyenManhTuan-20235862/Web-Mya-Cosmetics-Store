import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`alter table stocktakes
    add column version integer not null default 1 check (version > 0),
    add column updated_at timestamptz;
    update stocktakes set updated_at = created_at;
    alter table stocktakes alter column updated_at set not null, alter column updated_at set default now()
  `.execute(db);
}
export async function down(db: Kysely<unknown>) {
  await sql`lock table stocktakes in access exclusive mode;
    do $$ begin
      if exists (select 1 from stocktakes where version > 1) then
        raise exception 'Versioned stocktakes exist; use forward repair';
      end if;
    end $$;
    alter table stocktakes drop column version, drop column updated_at
  `.execute(db);
}

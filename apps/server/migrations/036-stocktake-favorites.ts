import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create table stocktake_favorites (
    user_id uuid not null references users(id) on delete cascade,
    stocktake_id uuid not null references stocktakes(id) on delete cascade,
    starred_at timestamptz not null default now(),
    primary key (user_id, stocktake_id)
  );
  create index stocktake_favorites_document on stocktake_favorites(stocktake_id)`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`lock table stocktake_favorites in access exclusive mode;
    do $$ begin
      if exists (select 1 from stocktake_favorites) then
        raise exception 'Cannot drop saved stocktake favorites';
      end if;
    end $$;
    drop table stocktake_favorites`.execute(db);
}

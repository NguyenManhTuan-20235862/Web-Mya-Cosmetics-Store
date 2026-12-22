import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`alter table sale_price_lists add column formula jsonb
    check (formula is null or jsonb_typeof(formula) = 'object')`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`lock table sale_price_lists in access exclusive mode;
    do $$ begin
      if exists (select 1 from sale_price_lists where formula is not null) then
        raise exception 'Refusing to discard configured price formulas';
      end if;
    end $$;
    alter table sale_price_lists drop column formula`.execute(db);
}

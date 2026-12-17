import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`alter table stocktakes
    add column finalized_at timestamptz,
    add column finalized_by uuid references users(id),
    add column final_operation_id uuid,
    add column final_input_hash text,
    add column final_snapshot jsonb,
    add column cancel_reason text,
    add constraint stocktake_final_operation_pair check ((final_operation_id is null) = (final_input_hash is null)),
    add constraint stocktake_final_operation_owner check (final_operation_id is null or finalized_by is not null),
    add constraint stocktake_final_state check (
      (finalized_at is null and finalized_by is null and final_snapshot is null and cancel_reason is null)
      or (finalized_at is not null and finalized_by is not null and
        ((status='BALANCED' and final_snapshot is not null and cancel_reason is null)
        or (status='CANCELLED' and final_snapshot is null and cancel_reason is not null)))),
    add constraint stocktake_final_actor_operation_unique unique (finalized_by,final_operation_id)`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table stocktakes in access exclusive mode;
    do $$ begin
      if exists(select 1 from stocktakes where finalized_at is not null) then
        raise exception 'Stocktake finalization data exists; use forward repair';
      end if;
    end $$;
    alter table stocktakes drop constraint stocktake_final_operation_pair, drop constraint stocktake_final_operation_owner,
      drop constraint stocktake_final_state, drop constraint stocktake_final_actor_operation_unique,
      drop column finalized_at,drop column finalized_by,drop column final_operation_id,
      drop column final_input_hash,drop column final_snapshot,drop column cancel_reason;
  `.execute(db);
}

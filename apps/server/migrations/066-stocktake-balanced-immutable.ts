import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`create function protect_balanced_stocktake() returns trigger language plpgsql as $$
    begin
      if OLD.status <> 'BALANCED' then
        if TG_OP = 'DELETE' then return OLD; end if;
        return NEW;
      end if;
      if TG_OP = 'DELETE' then
        raise exception 'A balanced stocktake cannot be deleted'
          using errcode = '23514', constraint = 'stocktake_balanced_immutable';
      end if;
      -- A balanced document is a finalized inventory posting. Only a note
      -- edit with its version/timestamp is a supported metadata change.
      if (to_jsonb(NEW) - array['note','version','updated_at']) is distinct from
          (to_jsonb(OLD) - array['note','version','updated_at'])
        or (NEW.note is distinct from OLD.note and NEW.version::bigint <> OLD.version::bigint + 1)
        or (NEW.note is not distinct from OLD.note and
          (NEW.version is distinct from OLD.version or NEW.updated_at is distinct from OLD.updated_at)) then
        raise exception 'The finalized stocktake is immutable except for a versioned note edit'
          using errcode = '23514', constraint = 'stocktake_balanced_immutable';
      end if;
      return NEW;
    end;
    $$`.execute(db);
  await sql`create trigger stocktake_balanced_immutable
    before update or delete on stocktakes for each row execute function protect_balanced_stocktake()`.execute(db);

  await sql`create function protect_balanced_stocktake_line() returns trigger language plpgsql as $$
    declare parent_ids uuid[];
    declare parent_status text;
    begin
      if TG_OP = 'INSERT' then parent_ids := array[NEW.stocktake_id];
      elsif TG_OP = 'DELETE' then parent_ids := array[OLD.stocktake_id];
      else parent_ids := array[OLD.stocktake_id, NEW.stocktake_id];
      end if;
      -- The finalizer holds the same document lock through posting and
      -- snapshot persistence. Lock both parents if a line is moved, in ID order.
      for parent_status in select status from stocktakes
        where id = any(parent_ids) order by id for no key update
      loop
        if parent_status = 'BALANCED' then
          raise exception 'The finalized stocktake lines are immutable'
            using errcode = '23514', constraint = 'stocktake_balanced_lines_immutable';
        end if;
      end loop;
      if TG_OP = 'DELETE' then return OLD; end if;
      return NEW;
    end;
    $$`.execute(db);
  await sql`create trigger stocktake_balanced_lines_immutable
    before insert or update or delete on stocktake_lines
    for each row execute function protect_balanced_stocktake_line()`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  // The triggers add no data or columns. Restore only the earlier protection;
  // never rewrite a finalized posting during rollback.
  await sql`drop trigger stocktake_balanced_lines_immutable on stocktake_lines;
    drop function protect_balanced_stocktake_line();
    drop trigger stocktake_balanced_immutable on stocktakes;
    drop function protect_balanced_stocktake()`.execute(db);
}

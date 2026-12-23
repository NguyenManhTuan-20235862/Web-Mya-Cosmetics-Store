import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>){
 await sql`
  alter table audit_logs alter column actor_id drop not null,add column actor_name text;
  create function audit_scrub(data jsonb) returns jsonb language plpgsql immutable as $$
  declare result jsonb;
  begin
    if jsonb_typeof(data)='object' then
      select coalesce(jsonb_object_agg(k,case when k ~* '(password|passwd|passphrase|otp|token|secret|cookie|authorization|credential|nonce|verifier|api.?key|private.?key)' then '"[redacted]"'::jsonb else audit_scrub(v) end),'{}'::jsonb)
        into result from jsonb_each(data) as e(k,v);
    elsif jsonb_typeof(data)='array' then
      select coalesce(jsonb_agg(audit_scrub(v) order by n),'[]'::jsonb) into result from jsonb_array_elements(data) with ordinality as e(v,n);
    else result:=data; end if;
    return result;
  end $$;
  create function audit_snapshot_actor() returns trigger language plpgsql as $$
  begin
    new.details:=audit_scrub(new.details);
    if new.actor_id is null then new.actor_name:='Hệ thống';
    else select display_name into new.actor_name from users where id=new.actor_id; end if;
    return new;
  end $$;
  create trigger audit_snapshot_actor before insert on audit_logs for each row execute function audit_snapshot_actor();
  create function audit_immutable() returns trigger language plpgsql as $$
  begin raise exception 'Audit history is append-only' using errcode='23514'; end $$;
  create trigger audit_immutable before update or delete on audit_logs for each row execute function audit_immutable();
  create trigger audit_no_truncate before truncate on audit_logs for each statement execute function audit_immutable();
  create function audit_document_terminal() returns trigger language plpgsql as $$
  begin
    insert into audit_logs(actor_id,action,entity_id,details) values(null,
      case when new.status='READY' then 'document.pdf_ready' else 'document.pdf_failed' end,new.id,
      jsonb_build_object('before',old.status,'after',new.status));
    return new;
  end $$;
  create trigger audit_document_terminal after update of status on documents for each row
    when(old.status is distinct from new.status and new.status in ('READY','FAILED')) execute function audit_document_terminal();
  create trigger audit_print_terminal after update of status on print_documents for each row
    when(old.status is distinct from new.status and new.status in ('READY','FAILED')) execute function audit_document_terminal();
  create index audit_action_time_idx on audit_logs(action,created_at desc,id desc);
  create table audit_history_preferences(user_id uuid primary key references users(id),columns jsonb not null check(jsonb_typeof(columns)='array'));
 `.execute(db);
}
export async function down(db:Kysely<unknown>){
 await sql`lock table audit_logs in access exclusive mode;
  do $$ begin if exists(select 1 from audit_logs where actor_name is not null or actor_id is null) then
    raise exception 'Audit snapshots exist; retain history'; end if; end $$;
  drop table audit_history_preferences;
  drop index audit_action_time_idx;
  drop trigger audit_document_terminal on documents;drop trigger audit_print_terminal on print_documents;drop function audit_document_terminal();
  drop trigger audit_immutable on audit_logs;drop trigger audit_no_truncate on audit_logs;drop trigger audit_snapshot_actor on audit_logs;
  drop function audit_immutable(),audit_snapshot_actor(),audit_scrub(jsonb);
  alter table audit_logs drop column actor_name,alter column actor_id set not null;`.execute(db);
}

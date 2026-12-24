import {sql,type Kysely} from 'kysely';
import {vietQrBankCodesV1} from '../src/platform/vietqr-bank-catalogue.js';

// Keep the same frozen bank catalogue as capture_print_snapshot (092).
const bankFilterV1="bank_code in ("+vietQrBankCodesV1.map(code=>"'"+code+"'").join(',')+")";

export async function up(db:Kysely<unknown>){
 await sql`
   create function print_bank_snapshot_receivable(k text,s jsonb) returns boolean
   language sql immutable as $$
     select k in ('POS_INVOICE','DELIVERY_INVOICE')
       and not (k='DELIVERY_INVOICE' and coalesce(s->>'note','') in ('Đã hủy','Đã chuyển hoàn'))
       and exists (
         select 1 from jsonb_array_elements(case when jsonb_typeof(s->'totals')='array' then s->'totals' else '[]'::jsonb end) t
         where (k='POS_INVOICE' and t->>'label' in ('Còn phải trả','Còn phải thu')
           or k='DELIVERY_INVOICE' and t->>'label' in ('Còn phải trả (COD)','Còn phải thu (COD)'))
           and t->>'amount' ~ '^[0-9]{1,13}([.]0{1,6})?$'
           and t->>'amount' !~ '^0+([.]0+)?$'
       )
   $$;
   create function print_bank_snapshot_matches(k text,s jsonb,destination jsonb) returns boolean
   language sql immutable as $$
     select case
       when k not in ('POS_INVOICE','DELIVERY_INVOICE') then true
       when jsonb_typeof(s->'bank')='object' then ((s->'bank')-'amount') is not distinct from destination
       else destination is null or not print_bank_snapshot_receivable(k,s)
     end
   $$;
   create table print_bank_refresh (
     id boolean primary key default true check(id),
     destination jsonb check(destination is null or jsonb_typeof(destination)='object'),
     generation bigint not null default 0 check(generation>=0),
     pending boolean not null default false,
     cursor_kind text check(cursor_kind in ('DELIVERY_INVOICE','POS_INVOICE')),
     cursor_source_id uuid,
     completed_at timestamptz,
     check((cursor_kind is null)=(cursor_source_id is null)),
     check(pending or cursor_kind is null)
   );
   insert into print_bank_refresh(destination)
     values ((select jsonb_build_object('bankCode',bank_code,'account',bank_number,'holder',holder)
       from cashbook_cash_accounts where kind='BANK' and active and is_default
        and bank_number ~ '^[0-9]{4,19}$' and ${sql.raw(bankFilterV1)} and holder is not null));
   create index print_bank_refresh_candidates on print_documents(kind,source_id,source_version desc)
     where kind in ('POS_INVOICE','DELIVERY_INVOICE') and format='A4'
       and (jsonb_typeof(snapshot->'bank')='object' or print_bank_snapshot_receivable(kind,snapshot));
   do $$ begin
     execute format('comment on table print_bank_refresh is %L',pg_get_functiondef('refresh_print_payment_bank()'::regprocedure));
   end $$;
   -- The deferred callback now schedules work only. A clearDefault + insert pair
   -- sees one final effective destination and advances the generation at most once.
   create or replace function refresh_print_payment_bank() returns trigger language plpgsql as $$
   declare target jsonb;
   begin
     select jsonb_build_object('bankCode',bank_code,'account',bank_number,'holder',holder)
       into target from cashbook_cash_accounts where kind='BANK' and active and is_default
        and bank_number ~ '^[0-9]{4,19}$' and ${sql.raw(bankFilterV1)} and holder is not null;
     update print_bank_refresh set destination=target,generation=generation+1,pending=true,
       cursor_kind=null,cursor_source_id=null
       where id and destination is distinct from target;
     return null;
   end $$;
   -- Include a formerly default BANK even if a maintenance update changes its kind.
   drop trigger capture_bank_updated_print on cashbook_cash_accounts;
   create constraint trigger capture_bank_updated_print after update on cashbook_cash_accounts deferrable initially deferred
     for each row when(((old.kind='BANK' and old.is_default) or (new.kind='BANK' and new.is_default)) and old.* is distinct from new.*)
     execute function refresh_print_payment_bank();
   create constraint trigger capture_bank_deleted_print after delete on cashbook_cash_accounts deferrable initially deferred
     for each row when(old.kind='BANK' and old.is_default) execute function refresh_print_payment_bank();
 `.execute(db);
}

export async function down(db:Kysely<unknown>){
 // Run with writers quiesced. Do not leave an outstanding old QR usable by the
 // pre-111 app. Historical snapshots and rendered object keys are never removed.
 await sql`
   do $$ begin
     if not pg_try_advisory_xact_lock(hashtextextended('print-bank-refresh:'||current_schema(),0))
       then raise exception 'Print bank refresh worker still running'; end if;
   end $$;
   lock table cashbook_cash_accounts,print_documents,print_bank_refresh in access exclusive mode;
   do $$ begin
     if exists(
       select 1 from print_documents d cross join print_bank_refresh r
       where r.id and d.kind in ('POS_INVOICE','DELIVERY_INVOICE') and d.format='A4'
         and (jsonb_typeof(d.snapshot->'bank')='object' or print_bank_snapshot_receivable(d.kind,d.snapshot))
         and not print_bank_snapshot_matches(d.kind,d.snapshot,r.destination)
         and not exists(select 1 from print_documents newer where newer.kind=d.kind
           and newer.source_id=d.source_id and newer.source_version>d.source_version)
     ) then raise exception 'Print bank refresh has stale snapshots; complete it before rollback'; end if;
   end $$;
   drop trigger capture_bank_deleted_print on cashbook_cash_accounts;
   drop trigger capture_bank_updated_print on cashbook_cash_accounts;
   do $$ begin execute obj_description('print_bank_refresh'::regclass,'pg_class'); end $$;
   create constraint trigger capture_bank_updated_print after update on cashbook_cash_accounts deferrable initially deferred
      for each row when(new.kind='BANK' and (old.is_default or new.is_default) and old.* is distinct from new.*)
      execute function refresh_print_payment_bank();
   drop index print_bank_refresh_candidates;
   drop table print_bank_refresh;
   drop function print_bank_snapshot_matches(text,jsonb,jsonb),print_bank_snapshot_receivable(text,jsonb);
 `.execute(db);
}

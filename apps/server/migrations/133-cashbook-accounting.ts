import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>){
 await sql`
 create table cashbook_voucher_accounting(
  voucher_id uuid primary key references cashbook_cash_entries(id),
  accounted boolean not null,
  version integer not null default 1 check(version>0)
 );
 insert into cashbook_voucher_accounting(voucher_id,accounted)
 select e.id,coalesce(c.accounted,false) from cashbook_cash_entries e
 left join cashbook_categories c on c.id=e.category_id
 where e.entry_kind='MANUAL';
 create function guard_cash_accounting() returns trigger language plpgsql as $$ begin
  if tg_op='DELETE' then raise exception 'Accounting metadata must be retained' using errcode='23514'; end if;
  if not exists(select 1 from cashbook_cash_entries e where e.id=new.voucher_id and e.entry_kind='MANUAL'
    and (not new.accounted or e.category_id is null or e.category_id not in ('CAPITAL_IN','CAPITAL_OUT')))
   then raise exception 'Invalid cash accounting source' using errcode='23514'; end if;
  if tg_op='UPDATE' and (new.voucher_id<>old.voucher_id or new.version<>old.version+1)
   then raise exception 'Invalid cash accounting revision' using errcode='23514'; end if;
  return new;
 end $$;
 create trigger cash_accounting_guard before insert or update or delete on cashbook_voucher_accounting for each row execute function guard_cash_accounting();
 `.execute(db);
}
export async function down(db:Kysely<unknown>){
 await sql`
 lock table cashbook_voucher_accounting,cashbook_cash_entries in access exclusive mode;
 do $$ begin if exists(
  select 1 from cashbook_voucher_accounting a join cashbook_cash_entries e on e.id=a.voucher_id
  left join cashbook_categories c on c.id=e.category_id
  where a.version<>1 or a.accounted<>coalesce(c.accounted,false)
 ) then raise exception 'Cash accounting history exists; keep the schema'; end if; end $$;
 drop trigger cash_accounting_guard on cashbook_voucher_accounting;
 drop function guard_cash_accounting();
 drop table cashbook_voucher_accounting;
 `.execute(db);
}

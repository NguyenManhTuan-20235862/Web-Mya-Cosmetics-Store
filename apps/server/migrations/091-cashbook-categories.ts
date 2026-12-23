import {sql,type Kysely} from 'kysely';
export async function up(db:Kysely<unknown>){
 await sql`create table cashbook_categories(id text primary key,name text not null,direction text not null check(direction in ('receipt','expense')),active boolean not null default true,system boolean not null default false,accounted boolean not null default false);
 create unique index cashbook_category_name on cashbook_categories(direction,lower(name));
 insert into cashbook_categories(id,name,direction,system,accounted) values
 ('OTHER_RECEIPT','Thu nhập khác','receipt',true,true),('CAPITAL_IN','Chủ shop bổ sung vốn','receipt',true,false),
 ('OTHER_EXPENSE','Chi phí khác','expense',true,true),('CAPITAL_OUT','Chủ shop rút vốn','expense',true,false),
 ('RENT','Chi tiền thuê mặt bằng','expense',true,true),('UTILITIES','Chi tiền điện, nước, Internet','expense',true,true),
 ('MARKETING','Chi quảng cáo, marketing','expense',true,true),('PACKAGING','Chi đóng gói, vật tư','expense',true,true),
 ('SALARY','Chi tiền lương','expense',true,true),('TRANSPORT','Chi phí vận chuyển','expense',true,true);
 alter table cashbook_cash_entries add column category_id text references cashbook_categories(id);
 create index cashbook_entries_category on cashbook_cash_entries(category_id);
 create function guard_cash_category() returns trigger language plpgsql as $$ begin
 if tg_op='UPDATE' then
 if new.category_id is distinct from old.category_id then raise exception 'Historical category immutable' using errcode='23514'; end if;
 elsif new.category_id is not null and (new.entry_kind is distinct from 'MANUAL' or not exists(select 1 from cashbook_categories c where c.id=new.category_id and c.active and c.direction=case when new.amount_vnd>0 then 'receipt' else 'expense' end))
 then raise exception 'Invalid manual category' using errcode='23514'; end if; return new; end $$;
 create trigger cash_category_guard before insert or update on cashbook_cash_entries for each row execute function guard_cash_category();`.execute(db);
}
export async function down(db:Kysely<unknown>){
 await sql`lock table cashbook_categories,cashbook_cash_entries in access exclusive mode;
 do $$ begin if exists(select 1 from cashbook_cash_entries where category_id is not null) or exists(select 1 from cashbook_categories where not system) then raise exception 'Cash category history exists'; end if; end $$;
 drop trigger cash_category_guard on cashbook_cash_entries;drop function guard_cash_category();alter table cashbook_cash_entries drop column category_id;drop table cashbook_categories;`.execute(db);
}

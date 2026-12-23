import {sql,type Kysely} from 'kysely';
import {vietQrBankCodesV1} from '../src/platform/vietqr-bank-catalogue.js';
// V1 is immutable; a future catalogue change requires a forward migration.
const bankFilterV1="bank_code in ("+vietQrBankCodesV1.map(code=>"'"+code+"'").join(',')+")";
export async function up(db:Kysely<unknown>){
 await sql`create table delivery_carrier_shortfalls (
   id uuid primary key,shipment_id uuid not null unique references shipments(id),actor_id uuid not null references users(id),request_id uuid not null,input_hash text not null,
   amount_vnd numeric(18,0) not null check(amount_vnd>0),prior_cod_ids uuid[] not null,posted_at timestamptz not null,reason text not null check(btrim(reason)<>''),unique(actor_id,request_id));
 create function guard_carrier_shortfall() returns trigger language plpgsql as $$
 declare expected numeric; actual numeric; prior uuid[]; begin
   if tg_op<>'INSERT' then raise exception 'Carrier shortfall history is immutable' using errcode='23514'; end if;
   select i.cod_vnd into expected from shipments s join delivery_invoices i on i.id=s.invoice_id
    where s.id=new.shipment_id and s.state='DELIVERED' and i.status='COMPLETED' for update of s,i;
   select coalesce(sum(a.gross_vnd),0),coalesce(array_agg(a.id order by a.id),'{}'::uuid[]) into actual,prior from delivery_cod_allocations a where a.shipment_id=new.shipment_id;
   if expected is null or new.amount_vnd<>expected-actual or new.prior_cod_ids<>prior then raise exception 'Carrier shortfall must match the entire unresolved COD' using errcode='23514'; end if;
   return new; end $$;
 create trigger carrier_shortfall_guard before insert or update or delete on delivery_carrier_shortfalls for each row execute function guard_carrier_shortfall();
 -- Preserve prior immutable print snapshots; refresh the current customer invoice without a payment QR for carrier debt.
 do $$ declare original text; revised text; labelled text; begin
   select pg_get_functiondef('capture_print_snapshot(text,uuid)'::regprocedure) into strict original;
   revised:=replace(original,$old$if row_data.status in ('CANCELLED','FAILED_DELIVERY') then outstanding:=0; end if;$old$,
     $new$if exists(select 1 from delivery_carrier_shortfalls d where d.shipment_id=row_data.shipment_id) then totals:=totals||jsonb_build_array(jsonb_build_object('label','Khách còn phải thu (COD)','amount','0'));outstanding:=0; end if; if row_data.status in ('CANCELLED','FAILED_DELIVERY') then outstanding:=0; end if;$new$);
   if revised=original then raise exception 'Delivery print source mismatch'; end if;
   labelled:=replace(revised,$old$jsonb_build_object('label','Còn phải thu (COD)','amount',outstanding::text)$old$,
     $new$jsonb_build_object('label',case when exists(select 1 from delivery_carrier_shortfalls d where d.shipment_id=row_data.shipment_id) then 'Nợ hãng còn phải thu' else 'Còn phải thu (COD)' end,'amount',outstanding::text)$new$);
   if labelled=revised then raise exception 'Delivery print label mismatch'; end if;
   -- 088 is historical and must not be edited. Re-install its live filter from the frozen canonical V1.
   if regexp_count(labelled,$bank$bank_code in [(][^)]*[)]$bank$)<>1 then raise exception 'VietQR bank source mismatch'; end if;
   labelled:=regexp_replace(labelled,$bank$bank_code in [(][^)]*[)]$bank$,$canonical$${sql.raw(bankFilterV1)}$canonical$);
   execute format('comment on table delivery_carrier_shortfalls is %L',original);execute labelled;
 end $$;
 create function refresh_carrier_shortfall_print() returns trigger language plpgsql as $$
 declare target uuid; begin select invoice_id into strict target from shipments where id=new.shipment_id;
   perform capture_print_snapshot('DELIVERY_INVOICE',target);perform capture_print_snapshot('SHIPMENT',new.shipment_id);return new; end $$;
 create constraint trigger carrier_shortfall_print after insert on delivery_carrier_shortfalls deferrable initially deferred for each row execute function refresh_carrier_shortfall_print();`.execute(db);
}
export async function down(db:Kysely<unknown>){
 await sql`lock table delivery_carrier_shortfalls in access exclusive mode;
 do $$ begin if exists(select 1 from delivery_carrier_shortfalls) then raise exception 'Carrier shortfall history exists; preserve it'; end if; end $$;
 do $$ begin execute obj_description('delivery_carrier_shortfalls'::regclass,'pg_class'); end $$;
 drop table delivery_carrier_shortfalls;drop function guard_carrier_shortfall(),refresh_carrier_shortfall_print();`.execute(db);
}

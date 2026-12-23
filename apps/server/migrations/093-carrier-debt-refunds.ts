import {sql,type Kysely} from 'kysely';
// A customer who paid the carrier is refunded in full; the carrier debt, not a receipt, is then the refund source.
export async function up(db:Kysely<unknown>){
 await sql`alter table delivery_sales_return_disbursements alter column receipt_id drop not null,
   add column carrier_shortfall_id uuid references delivery_carrier_shortfalls(id),
   add constraint delivery_disbursement_one_source check(num_nonnulls(receipt_id,carrier_shortfall_id)=1);
 create index delivery_sales_disbursement_shortfall on delivery_sales_return_disbursements(carrier_shortfall_id) where carrier_shortfall_id is not null;
 -- delivery_refund_sources stays limited to money actually received; reports count it as collected.
 create view delivery_refund_origins as
   select shipment_id,receipt_id as source_id,amount_vnd from delivery_refund_sources
   union all select shipment_id,id,amount_vnd from delivery_carrier_shortfalls;
 do $$ declare original text; revised text; begin
   select pg_get_functiondef('guard_delivery_disbursement()'::regprocedure) into strict original;
   execute format('comment on column delivery_sales_return_disbursements.carrier_shortfall_id is %L',original);
   revised:=replace(original,'from delivery_refund_sources where shipment_id=target.shipment_id and receipt_id=new.receipt_id;',
     'from delivery_refund_origins where shipment_id=target.shipment_id and source_id=coalesce(new.receipt_id,new.carrier_shortfall_id);');
   if revised=original then raise exception 'Delivery refund guard mismatch'; end if;
   original:=revised;
   revised:=replace(original,'where d.receipt_id=new.receipt_id;','where coalesce(d.receipt_id,d.carrier_shortfall_id)=coalesce(new.receipt_id,new.carrier_shortfall_id);');
   if revised=original then raise exception 'Delivery refund usage guard mismatch'; end if;
   execute revised;
 end $$;
 -- Carrier debt is internal: customer documents only show that nothing remains to collect.
 do $$ declare original text; revised text; labelled text; target record; begin
   select pg_get_functiondef('capture_print_snapshot(text,uuid)'::regprocedure) into strict original;
   revised:=replace(original,$old$totals:=totals||jsonb_build_array(jsonb_build_object('label','Khách còn phải thu (COD)','amount','0'));outstanding:=0;$old$,$new$outstanding:=0;$new$);
   if revised=original then raise exception 'Delivery print source mismatch'; end if;
   labelled:=replace(revised,$old$jsonb_build_object('label',case when exists(select 1 from delivery_carrier_shortfalls d where d.shipment_id=row_data.shipment_id) then 'Nợ hãng còn phải thu' else 'Còn phải thu (COD)' end,'amount',outstanding::text)$old$,
     $new$jsonb_build_object('label','Còn phải thu (COD)','amount',case when exists(select 1 from delivery_carrier_shortfalls d where d.shipment_id=row_data.shipment_id) then '0' else outstanding::text end)$new$);
   if labelled=revised then raise exception 'Delivery print label mismatch'; end if;
   execute format('comment on view delivery_refund_origins is %L',original);execute labelled;
   for target in select d.shipment_id,s.invoice_id from delivery_carrier_shortfalls d join shipments s on s.id=d.shipment_id order by d.shipment_id loop
     perform capture_print_snapshot('DELIVERY_INVOICE',target.invoice_id);perform capture_print_snapshot('SHIPMENT',target.shipment_id);
   end loop;
 end $$;`.execute(db);
}
export async function down(db:Kysely<unknown>){
 await sql`lock table delivery_sales_return_disbursements in access exclusive mode;
 do $$ begin if exists(select 1 from delivery_sales_return_disbursements where carrier_shortfall_id is not null) then raise exception 'Carrier debt refunds exist; preserve them'; end if; end $$;
 do $$ begin
   execute obj_description('delivery_refund_origins'::regclass,'pg_class');
   execute (select col_description('delivery_sales_return_disbursements'::regclass,attnum) from pg_attribute
     where attrelid='delivery_sales_return_disbursements'::regclass and attname='carrier_shortfall_id');
 end $$;
 drop view delivery_refund_origins;
 alter table delivery_sales_return_disbursements drop constraint delivery_disbursement_one_source,drop column carrier_shortfall_id,alter column receipt_id set not null;`.execute(db);
}

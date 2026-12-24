import {sql,type Kysely} from 'kysely';

// No backfill from mutable customer profiles or reconstructed addresses/prices.
// Null preserves the unknown legacy value; new explicit values are captured with the document.
export async function up(db:Kysely<unknown>){
  await sql`
    alter table shipments add column recipient_province_code text,add column recipient_ward_code text,
      add check((recipient_province_code is null and recipient_ward_code is null) or
        (recipient_province_code is not null and recipient_ward_code is not null and
          recipient_province_code ~ '^[0-9]{2}$' and recipient_ward_code ~ '^[0-9]{5}$'));
    alter table delivery_invoices add column price_list_id uuid references sale_price_lists(id),add column price_list_name text,
      add check(price_list_id is null or (price_list_name is not null and btrim(price_list_name)<>''));
    create index shipment_recipient_area_time on shipments(recipient_province_code,recipient_ward_code,created_at desc,id desc);
    create index delivery_invoice_creator on delivery_invoices(created_by,id);
    create index delivery_invoice_price_list on delivery_invoices(price_list_id) where price_list_id is not null;
  `.execute(db);
}
export async function down(db:Kysely<unknown>){
  await sql`
    lock table delivery_invoices,shipments in access exclusive mode;
    do $$ begin
      if exists(select 1 from shipments where recipient_province_code is not null) or
         exists(select 1 from delivery_invoices where price_list_name is not null) then
        raise exception 'Retain delivery source snapshots'; end if;
    end $$;
    drop index shipment_recipient_area_time,delivery_invoice_creator,delivery_invoice_price_list;
    alter table shipments drop column recipient_province_code,drop column recipient_ward_code;
    alter table delivery_invoices drop column price_list_id,drop column price_list_name;
  `.execute(db);
}

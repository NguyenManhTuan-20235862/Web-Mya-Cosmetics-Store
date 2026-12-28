import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>){
  await sql`
    alter table booking_lines drop constraint booking_lines_booking_id_product_id_key,add column line_note text;
    alter table sales_pos_invoice_lines drop constraint sales_pos_invoice_lines_invoice_id_product_id_unit_id_key,
      add column original_unit_price_vnd numeric(18,0) check(original_unit_price_vnd>=0);
    alter table delivery_invoice_lines drop constraint delivery_invoice_lines_invoice_id_product_id_unit_id_key,
      add column original_unit_price_vnd numeric(18,0) check(original_unit_price_vnd>=0);
    create index booking_lines_booking_product on booking_lines(booking_id,product_id);
    create index pos_invoice_lines_invoice_product_unit on sales_pos_invoice_lines(invoice_id,product_id,unit_id);
    create index delivery_invoice_lines_invoice_product_unit on delivery_invoice_lines(invoice_id,product_id,unit_id);
  `.execute(db);
}
export async function down(db:Kysely<unknown>){
  await sql`
    lock table booking_lines,sales_pos_invoice_lines,delivery_invoice_lines in access exclusive mode;
    do $$begin
      if exists(select 1 from booking_lines where line_note is not null) or exists(select 1 from booking_lines group by booking_id,product_id having count(*)>1)
      or exists(select 1 from sales_pos_invoice_lines where original_unit_price_vnd is not null) or exists(select 1 from sales_pos_invoice_lines group by invoice_id,product_id,unit_id having count(*)>1)
      or exists(select 1 from delivery_invoice_lines where original_unit_price_vnd is not null) or exists(select 1 from delivery_invoice_lines group by invoice_id,product_id,unit_id having count(*)>1)
      then raise exception 'Split line or price override history exists; preserve it'; end if;
    end$$;
    drop index booking_lines_booking_product,pos_invoice_lines_invoice_product_unit,delivery_invoice_lines_invoice_product_unit;
    alter table booking_lines drop column line_note,add constraint booking_lines_booking_id_product_id_key unique(booking_id,product_id);
    alter table sales_pos_invoice_lines drop column original_unit_price_vnd,add constraint sales_pos_invoice_lines_invoice_id_product_id_unit_id_key unique(invoice_id,product_id,unit_id);
    alter table delivery_invoice_lines drop column original_unit_price_vnd,add constraint delivery_invoice_lines_invoice_id_product_id_unit_id_key unique(invoice_id,product_id,unit_id);
  `.execute(db);
}

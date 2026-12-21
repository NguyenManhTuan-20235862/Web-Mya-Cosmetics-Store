import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`
  create index sales_pos_invoices_report_time on sales_pos_invoices(completed_at,id);
  create index delivery_invoices_report_time on delivery_invoices(created_at,id) where status<>'CANCELLED';
  create index shipment_returns_report_time on shipment_returns(received_at,shipment_id);
  insert into permissions(code) values
    ('report.daily.view'),('report.daily.view.others'),('report.daily.money'),
    ('report.daily.export'),('report.daily.print'),('report.daily.cash')`.execute(db);
}

export async function down(db:Kysely<unknown>) {
  await sql`
    do $$ begin
      if exists(select 1 from user_permissions where permission_code like 'report.daily.%') then
        raise exception 'Revoke report grants explicitly before rolling back';
      end if;
    end $$;
    delete from permissions where code in ('report.daily.view','report.daily.view.others','report.daily.money',
      'report.daily.export','report.daily.print','report.daily.cash');
    drop index shipment_returns_report_time,delivery_invoices_report_time,sales_pos_invoices_report_time
  `.execute(db);
}

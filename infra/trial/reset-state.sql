-- Read-only check for reset.sh / reset.ps1. Prints <database>:<state>.
-- READY/SEEDING: marked sample data. EMPTY: setup stopped before seeding, no business rows.
-- DATA: rows without the sample marker, never reset. Keep the table list equal to seed-trial.ts.
select current_database()||':'||case
  when to_regclass('public.trial_fixture_marker') is not null then coalesce(
    (xpath('//state/text()',query_to_xml('select state from public.trial_fixture_marker where singleton',false,false,'')))[1]::text,'DATA')
  when exists(select 1 from unnest(array['users','warehouses','products','customers','suppliers','bookings','stock_movements','sales_pos_invoices','delivery_invoices','audit_logs']) as t(name)
    where to_regclass('public.'||name) is not null
      and query_to_xml(format('select 1 as found from public.%I limit 1',name),false,true,'')::text<>'') then 'DATA'
  else 'EMPTY' end as state;

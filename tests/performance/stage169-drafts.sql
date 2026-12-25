-- 30k additional draft documents for stage169; guard exact synthetic stage164 seed.
begin;
do $$ begin
 if current_database()<>'mya_stage164_169_test' or (select count(*) from bookings)<>2000
 or (select count(*) from purchase_receipts)<>100 or (select count(*) from products)<>10000
 or exists(select 1 from suppliers where code not like 'NCC999164')
 then raise exception 'Expected fresh stage169 synthetic base'; end if;
end $$;
create or replace function pg_temp.fixture_uuid(v text) returns uuid language sql immutable as $$
 select (substr(md5(v),1,12)||'4'||substr(md5(v),14,3)||'8'||substr(md5(v),18))::uuid
$$;
insert into suppliers(id,code,name,created_by)
select pg_temp.fixture_uuid('169-supplier'||i),'NCC169'||lpad(i::text,5,'0'),'NCC mẫu 169 '||i,pg_temp.fixture_uuid('164-admin')
from generate_series(1,500)i;
insert into bookings(id,code,status,created_by,created_at,note,request_id,input_hash,customer_id,customer_snapshot)
select pg_temp.fixture_uuid('169-booking'||i),'PD169'||lpad(i::text,5,'0'),'DRAFT',pg_temp.fixture_uuid('164-admin'),
timestamptz '2026-12-01 08:00:00+07'+(i%24)*interval '1 day'+(i%720)*interval '1 minute','Synthetic 169 draft',
pg_temp.fixture_uuid('169-booking-request'||i),'fixture',c.id,jsonb_build_object('id',c.id,'code',c.code,'name',c.name)
from generate_series(1,15000)i join customers c on c.id=pg_temp.fixture_uuid('164-customer'||((i-1)%5000+1));
insert into booking_lines(id,booking_id,product_id,unit_id,position,sku_snapshot,name_snapshot,unit_snapshot,quantity,unit_factor,unit_price_vnd,net_vnd)
select pg_temp.fixture_uuid('169-booking-line'||i),pg_temp.fixture_uuid('169-booking'||i),p.id,p.base_unit_id,0,p.sku,p.name,'Fixture unit',1,1,10000,10000
from generate_series(1,15000)i join products p on p.id=pg_temp.fixture_uuid('164-sku'||((i-1)%10000+1));
insert into purchase_receipts(id,code,status,warehouse_id,supplier_id,supplier_name,note,created_by,created_at,workspace)
select pg_temp.fixture_uuid('169-receipt'||i),'PN169'||lpad(i::text,5,'0'),'DRAFT',pg_temp.fixture_uuid('164-warehouse'),s.id,s.name,'Synthetic 169 draft',pg_temp.fixture_uuid('164-admin'),
timestamptz '2026-12-01 08:00:00+07'+(i%24)*interval '1 day'+(i%720)*interval '1 minute',true
from generate_series(1,15000)i join suppliers s on s.id=pg_temp.fixture_uuid('169-supplier'||((i-1)%500+1));
insert into purchase_receipt_lines(id,receipt_id,product_id,sku_snapshot,name_snapshot,quantity,unit_price_minor,unit_id,unit_name,unit_factor,position)
select pg_temp.fixture_uuid('169-receipt-line'||i),pg_temp.fixture_uuid('169-receipt'||i),p.id,p.sku,p.name,1,1000,p.base_unit_id,'Fixture unit',1,1
from generate_series(1,15000)i join products p on p.id=pg_temp.fixture_uuid('164-sku'||((i-1)%10000+1));
commit;
analyze;

-- Stage 164 synthetic readiness fixture. Run only through guarded runner on a fresh *_test DB.
-- Each receipt stocks 20 units/SKU at 1,000 VND. Four sales/SKU, 1 unit each.
-- IDs, dates, amounts are deterministic and no real customer information is used.
begin;
do $$ begin
 if current_database() !~ '^mya_stage164_[a-z0-9_]+_test$' then raise exception 'Not an isolated stage164 test database'; end if;
 if exists(select 1 from products) or exists(select 1 from users) then raise exception 'Fixture requires empty test database'; end if;
end $$;
set local timezone='UTC';
create function pg_temp.fixture_uuid(v text) returns uuid language sql immutable as $$
 select (substr(md5(v),1,12)||'4'||substr(md5(v),14,3)||'8'||substr(md5(v),18))::uuid
$$;
-- This SQL-only dataset constructs historical invoice snapshots in one grouped operation.
-- Keep financial/stock checks active, skip only redundant deferred print generation while bulk
-- constructing fixture history. Re-enable every named trigger before exercising application writes.
alter table sales_pos_invoices disable trigger capture_pos_print;
alter table sales_pos_returns disable trigger capture_sales_return_print;
alter table bookings disable trigger capture_booking_print;
alter table delivery_invoices disable trigger capture_delivery_invoice_print;
alter table shipments disable trigger capture_shipment_print;
alter table cashbook_cash_entries disable trigger capture_cash_print;
alter table cashbook_cash_accounts disable trigger capture_bank_insert_print;
alter table customer_debt_allocations disable trigger capture_debt_print;
alter table sales_pos_return_postings disable trigger capture_posted_return_print;
alter table delivery_cod_allocations disable trigger capture_cod_print;

insert into users(id,issuer,subject,display_name,role) values
(pg_temp.fixture_uuid('164-admin')::uuid,'stage164-fixture','admin','Admin fixture','ADMIN'),
(pg_temp.fixture_uuid('164-staff')::uuid,'stage164-fixture','staff','Staff fixture','STAFF');
insert into user_permissions(user_id,permission_code)
select pg_temp.fixture_uuid('164-staff')::uuid,code from permissions where code in ('product.view','product.saleprice.view','customer.view','finance.revenue.view','invoice.view','invoice.create','invoice.payment.collect','booking.view','report.daily.view','report.daily.money');
insert into units(id,name,normalized_name) values(pg_temp.fixture_uuid('164-unit')::uuid,'Fixture unit','fixture unit');
insert into warehouses(id,code,name) values(pg_temp.fixture_uuid('164-warehouse')::uuid,'PERF164','Synthetic warehouse');
insert into cashbook_cash_accounts(id,warehouse_id,name,kind) values(pg_temp.fixture_uuid('164-cash')::uuid,pg_temp.fixture_uuid('164-warehouse')::uuid,'Synthetic cash','CASH');
insert into cashbook_cash_accounts(id,name,kind,bank_code,bank_number,holder,is_default) values
(pg_temp.fixture_uuid('164-bank1')::uuid,'Synthetic bank A','BANK','VCB','00000001','SYNTHETIC',true),
(pg_temp.fixture_uuid('164-bank2')::uuid,'Synthetic bank B','BANK','VCB','00000002','SYNTHETIC',false);
insert into products(id,sku,name,base_unit_id,sale_price_vnd,created_at)
select pg_temp.fixture_uuid('164-sku'||i)::uuid,'PERF-'||lpad(i::text,5,'0'),
case when i=8731 then 'Đồ dưỡng độc nhất' when i%2=0 then 'Kem dưỡng fixture '||i else 'Son fixture '||i end,
pg_temp.fixture_uuid('164-unit')::uuid,10000,timestamptz '2025-12-23 00:00:00+07' from generate_series(1,10000)i;
insert into customers(id,code,name,created_by,created_at)
select pg_temp.fixture_uuid('164-customer'||i)::uuid,'PERF-C'||lpad(i::text,5,'0'),'Khách mẫu '||i,pg_temp.fixture_uuid('164-admin')::uuid,
timestamptz '2025-12-23 00:00:00+07' from generate_series(1,5000)i;
insert into customer_debt_opening_balances(customer_id,amount_vnd,source_reference,as_of,imported_by)
select id,0,'Synthetic zero opening',timestamptz '2025-12-23 00:00:00+07',pg_temp.fixture_uuid('164-admin')::uuid from customers;
insert into suppliers(id,code,name) values(pg_temp.fixture_uuid('164-supplier')::uuid,'NCC999164','Synthetic supplier');
insert into cashbook_cash_entries(id,code,account_id,amount_vnd,created_by,posted_at,entry_kind,account_name_snapshot,note,counterparty,category_id)
values(pg_temp.fixture_uuid('164-capital')::uuid,'PT164CAPITAL',pg_temp.fixture_uuid('164-cash')::uuid,300000000,pg_temp.fixture_uuid('164-admin')::uuid,timestamptz '2025-12-23 00:00:00+07','MANUAL','Synthetic cash','Fixture capital','Synthetic owner','CAPITAL_IN');
insert into purchase_receipts(id,code,status,warehouse_id,supplier_id,supplier_name,note,created_by,created_at,completed_at)
select pg_temp.fixture_uuid('164-purchase'||i)::uuid,'PN164'||lpad(i::text,5,'0'),'COMPLETED',pg_temp.fixture_uuid('164-warehouse')::uuid,pg_temp.fixture_uuid('164-supplier')::uuid,'Synthetic supplier','Fixture receipt',pg_temp.fixture_uuid('164-admin')::uuid,timestamptz '2025-12-23 01:00:00+07',timestamptz '2025-12-23 01:00:00+07' from generate_series(1,100)i;
insert into purchase_receipt_lines(id,receipt_id,product_id,sku_snapshot,name_snapshot,quantity,unit_price_minor,unit_id,unit_name,unit_factor,position)
select pg_temp.fixture_uuid('164-purchase-line'||i)::uuid,pg_temp.fixture_uuid('164-purchase'||((i-1)/100+1))::uuid,p.id,p.sku,p.name,20,1000,pg_temp.fixture_uuid('164-unit')::uuid,'Fixture unit',1,(i-1)%100+1
from generate_series(1,10000)i join products p on p.id=pg_temp.fixture_uuid('164-sku'||i)::uuid;
insert into stock_balances(warehouse_id,product_id,on_hand,version,avg_cost)
select pg_temp.fixture_uuid('164-warehouse')::uuid,id,20,1,1000 from products;
insert into stock_movements(id,warehouse_id,product_id,receipt_line_id,kind,delta,quantity_before,quantity_after,occurred_at,document_type,document_id,line_id,balance_version,unit_cost,avg_cost_after)
select pg_temp.fixture_uuid('164-receipt-movement'||l.id)::uuid,pg_temp.fixture_uuid('164-warehouse')::uuid,l.product_id,l.id,'RECEIPT',20,0,20,timestamptz '2025-12-23 01:00:00+07','PURCHASE_RECEIPT',l.receipt_id,l.id,1,1000,1000 from purchase_receipt_lines l;
insert into cashbook_cash_entries(id,code,account_id,amount_vnd,created_by,posted_at,purchase_receipt_id)
select pg_temp.fixture_uuid('164-purchase-payment'||id)::uuid,'PC164'||code,pg_temp.fixture_uuid('164-cash')::uuid,-2000000,pg_temp.fixture_uuid('164-admin')::uuid,completed_at,id from purchase_receipts;

-- Interleaved POS and delivery across every day; 30,000 POS / 10,000 delivery.
create temp table fixture_sales on commit drop as
select i,pg_temp.fixture_uuid('164-invoice'||i)::uuid invoice_id,pg_temp.fixture_uuid('164-line'||i)::uuid line_id,
pg_temp.fixture_uuid('164-sku'||((i-1)%10000+1))::uuid product_id,
pg_temp.fixture_uuid('164-customer'||((i-1)%5000+1))::uuid customer_id,
case when i%2=0 then pg_temp.fixture_uuid('164-staff')::uuid else pg_temp.fixture_uuid('164-admin')::uuid end actor,
timestamptz '2025-12-24 06:00:00+07'+((i-1)*365/40000)*interval '1 day'+((i-1)%96)*interval '5 minutes' as at,
i%4=0 delivery,i%10=1 credit
from generate_series(1,40000)i;
insert into sales_pos_invoices(id,warehouse_id,cash_account_id,created_by,request_id,input_hash,code,total_vnd,completed_at,customer_id,customer_snapshot,seller_user_id,seller_name)
select s.invoice_id,pg_temp.fixture_uuid('164-warehouse')::uuid,case when s.credit then null else pg_temp.fixture_uuid('164-cash')::uuid end,s.actor,pg_temp.fixture_uuid('164-request'||s.i)::uuid,'fixture','HD164P'||lpad(s.i::text,5,'0'),10000,s.at,c.id,jsonb_build_object('id',c.id,'code',c.code,'name',c.name),s.actor,u.display_name
from fixture_sales s join customers c on c.id=s.customer_id join users u on u.id=s.actor where not delivery;
insert into sales_pos_invoice_lines(id,invoice_id,product_id,unit_id,sku,name,unit_name,unit_factor,quantity,quantity_base,unit_price_vnd,net_vnd)
select s.line_id,s.invoice_id,p.id,pg_temp.fixture_uuid('164-unit')::uuid,p.sku,p.name,'Fixture unit',1,1,1,10000,10000 from fixture_sales s join products p on p.id=s.product_id where not delivery;
insert into sales_pos_tenders(invoice_id,price_list_name,cash_vnd,bank_vnd,change_vnd)
select invoice_id,'Common',case when credit then 0 else 10000 end,0,0 from fixture_sales where not delivery;
insert into sales_pos_receivables(invoice_id,customer_id,amount_vnd,posted_at)
select invoice_id,customer_id,10000,at from fixture_sales where not delivery and credit;
insert into cashbook_cash_entries(id,account_id,code,amount_vnd,invoice_id,created_by,posted_at)
select pg_temp.fixture_uuid('164-pos-cash'||i)::uuid,pg_temp.fixture_uuid('164-cash')::uuid,'PT164P'||lpad(i::text,6,'0'),10000,invoice_id,actor,at from fixture_sales where not delivery and not credit;
insert into delivery_invoices(id,code,warehouse_id,customer_id,customer_code,customer_name,created_by,request_id,input_hash,created_at,goods_vnd,shipping_vnd,total_vnd,cod_vnd,status,seller_user_id,seller_name,price_list_name)
select s.invoice_id,'HD164D'||lpad(s.i::text,5,'0'),pg_temp.fixture_uuid('164-warehouse')::uuid,c.id,c.code,c.name,s.actor,pg_temp.fixture_uuid('164-request'||s.i)::uuid,'fixture',s.at,10000,2000,12000,12000,'COMPLETED',s.actor,u.display_name,'Common'
from fixture_sales s join customers c on c.id=s.customer_id join users u on u.id=s.actor where delivery;
insert into delivery_invoice_lines(id,invoice_id,product_id,unit_id,sku,name,unit_name,factor,quantity,quantity_base,unit_price_vnd,net_vnd)
select s.line_id,s.invoice_id,p.id,pg_temp.fixture_uuid('164-unit')::uuid,p.sku,p.name,'Fixture unit',1,1,1,10000,10000 from fixture_sales s join products p on p.id=s.product_id where delivery;
insert into shipments(id,invoice_id,code,state,version,recipient,phone,address,created_at,picked_up_at)
select pg_temp.fixture_uuid('164-shipment'||i)::uuid,invoice_id,'VD164'||lpad(i::text,5,'0'),'DELIVERED',5,'Synthetic recipient','0000000000','Synthetic address',at,at from fixture_sales where delivery;
insert into shipment_events(id,shipment_id,actor_id,request_id,input_hash,version,from_state,to_state,at)
select pg_temp.fixture_uuid('164-event'||s.i||v.n)::uuid,pg_temp.fixture_uuid('164-shipment'||s.i)::uuid,s.actor,pg_temp.fixture_uuid('164-event-req'||s.i||v.n)::uuid,'fixture',v.n,v.prev,v.next,s.at+v.n*interval '1 minute'
from fixture_sales s cross join (values(1,null::text,'PENDING'),(2,'PENDING','PICKING'),(3,'PICKING','PICKED_UP'),(4,'PICKED_UP','IN_TRANSIT'),(5,'IN_TRANSIT','DELIVERED')) v(n,prev,next) where s.delivery;
insert into delivery_cod_batches(id,actor_id,request_id,input_hash,account_id,reference,posted_at)
select pg_temp.fixture_uuid('164-codbatch'||i)::uuid,pg_temp.fixture_uuid('164-admin')::uuid,pg_temp.fixture_uuid('164-codrequest'||i)::uuid,'fixture',pg_temp.fixture_uuid('164-bank1')::uuid,'Synthetic COD '||i,at+interval '1 hour' from fixture_sales where delivery;
insert into delivery_cod_allocations(id,batch_id,shipment_id,account_id,net_vnd,fee_vnd,gross_vnd)
select pg_temp.fixture_uuid('164-cod'||i)::uuid,pg_temp.fixture_uuid('164-codbatch'||i)::uuid,pg_temp.fixture_uuid('164-shipment'||i)::uuid,pg_temp.fixture_uuid('164-bank1')::uuid,11000,1000,12000 from fixture_sales where delivery;
insert into cashbook_cash_entries(id,account_id,code,amount_vnd,delivery_cod_id,created_by,posted_at,entry_kind,account_name_snapshot,note)
select pg_temp.fixture_uuid('164-cod-cash'||i||v.kind)::uuid,pg_temp.fixture_uuid('164-bank1')::uuid,v.prefix||lpad(i::text,6,'0'),v.amount,pg_temp.fixture_uuid('164-cod'||i)::uuid,pg_temp.fixture_uuid('164-admin')::uuid,at+interval '1 hour',v.kind,'Synthetic bank A','Fixture COD' from fixture_sales cross join (values('PT164D',12000,'DELIVERY_COD'),('PC164D',-1000,'DELIVERY_COD_FEE')) v(prefix,amount,kind) where delivery;
-- Credit settlement: half of the explicitly linked POS debts; no synthetic paid field.
insert into customer_debt_receipts(id,customer_id,account_id,amount_vnd,actor_id,posted_at,reason)
select pg_temp.fixture_uuid('164-debt-receipt'||i)::uuid,customer_id,pg_temp.fixture_uuid('164-cash')::uuid,10000,pg_temp.fixture_uuid('164-admin')::uuid,at+interval '1 hour','Fixture debt settlement' from fixture_sales where not delivery and credit and i%20=1;
insert into cashbook_cash_entries(id,account_id,code,amount_vnd,customer_debt_receipt_id,created_by,posted_at,entry_kind,account_name_snapshot,note)
select pg_temp.fixture_uuid('164-debt-cash'||i)::uuid,pg_temp.fixture_uuid('164-cash')::uuid,'PT164N'||lpad(i::text,6,'0'),10000,pg_temp.fixture_uuid('164-debt-receipt'||i)::uuid,pg_temp.fixture_uuid('164-admin')::uuid,at+interval '1 hour','CUSTOMER_DEBT_RECEIPT','Synthetic cash','Fixture debt settlement' from fixture_sales where not delivery and credit and i%20=1;
insert into customer_debt_allocations(id,receipt_id,invoice_id,amount_vnd,actor_id,posted_at)
select pg_temp.fixture_uuid('164-debt-allocation'||i)::uuid,pg_temp.fixture_uuid('164-debt-receipt'||i)::uuid,invoice_id,10000,pg_temp.fixture_uuid('164-admin')::uuid,at+interval '1 hour' from fixture_sales where not delivery and credit and i%20=1;
-- 2,000 unpaid, OPEN bookings (no physical stock movement).
insert into bookings(id,code,status,created_by,created_at,note,request_id,input_hash,customer_id,customer_snapshot)
select pg_temp.fixture_uuid('164-booking'||i)::uuid,'PD164'||lpad(i::text,5,'0'),'OPEN',s.actor,s.at,'Synthetic note',pg_temp.fixture_uuid('164-booking-request'||i)::uuid,'fixture',c.id,jsonb_build_object('id',c.id,'code',c.code,'name',c.name) from fixture_sales s join customers c on c.id=s.customer_id where i%20=2;
insert into booking_lines(id,booking_id,product_id,unit_id,position,sku_snapshot,name_snapshot,unit_snapshot,quantity,unit_factor,unit_price_vnd,net_vnd)
select pg_temp.fixture_uuid('164-bookingline'||i)::uuid,pg_temp.fixture_uuid('164-booking'||i)::uuid,p.id,pg_temp.fixture_uuid('164-unit')::uuid,0,p.sku,p.name,'Fixture unit',1,1,10000,10000 from fixture_sales s join products p on p.id=s.product_id where i%20=2;
-- 2,000 paid POS full returns with source movement and negative cash entries.
insert into sales_pos_returns(id,invoice_id,created_by,request_id,input_hash,reason,code,refund_vnd,completed_at)
select pg_temp.fixture_uuid('164-return'||i)::uuid,invoice_id,actor,pg_temp.fixture_uuid('164-return-request'||i)::uuid,'fixture','Synthetic return','TH164'||lpad(i::text,5,'0'),10000,at+interval '2 hours' from fixture_sales where not delivery and not credit and i%20=3;
-- Physical movement ledger with deterministic chronology; exact linked return source.
create temp table fixture_movement on commit drop as
select s.product_id,s.at,s.i,pg_temp.fixture_uuid('164-sale-move'||s.i)::uuid id,case when s.delivery then 'PICKUP' else 'POS_SALE' end kind,-1 delta,
case when s.delivery then 'SHIPMENT' else 'POS_INVOICE' end document_type,
case when s.delivery then pg_temp.fixture_uuid('164-shipment'||s.i)::uuid else s.invoice_id end document_id,s.line_id,null::uuid source_id
from fixture_sales s
union all
select s.product_id,s.at+interval '2 hours',s.i,pg_temp.fixture_uuid('164-return-move'||s.i)::uuid,'SALES_RETURN',1,'SALES_RETURN',pg_temp.fixture_uuid('164-return'||s.i)::uuid,pg_temp.fixture_uuid('164-returnline'||s.i)::uuid,pg_temp.fixture_uuid('164-sale-move'||s.i)::uuid from fixture_sales s where not delivery and not credit and i%20=3;
insert into stock_movements(id,warehouse_id,product_id,kind,delta,quantity_before,quantity_after,occurred_at,document_type,document_id,line_id,balance_version,source_movement_id,unit_cost,avg_cost_after)
select id,pg_temp.fixture_uuid('164-warehouse')::uuid,product_id,kind,delta,20+running-delta,20+running,at,document_type,document_id,line_id,seq+1,source_id,1000,1000 from
(select *,sum(delta) over(partition by product_id order by at,i,id)::int running,row_number() over(partition by product_id order by at,i,id)::int seq from fixture_movement) ranked order by at,i,id;
update stock_balances b set on_hand=m.qty,version=m.ver from
(select product_id,sum(delta)::int qty,count(*)::int ver from stock_movements group by product_id)m where b.product_id=m.product_id;
insert into sales_pos_return_lines(id,return_id,invoice_line_id,quantity,quantity_base,source_movement_id,net_vnd)
select pg_temp.fixture_uuid('164-returnline'||i)::uuid,pg_temp.fixture_uuid('164-return'||i)::uuid,line_id,1,1,pg_temp.fixture_uuid('164-sale-move'||i)::uuid,10000 from fixture_sales where not delivery and not credit and i%20=3;
insert into sales_pos_return_postings(return_id,debt_offset_vnd,refund_due_vnd)
select id,0,10000 from sales_pos_returns;
insert into cashbook_cash_entries(id,account_id,code,amount_vnd,return_id,created_by,posted_at)
select pg_temp.fixture_uuid('164-return-cash'||i)::uuid,pg_temp.fixture_uuid('164-cash')::uuid,'PC164R'||lpad(i::text,6,'0'),-10000,pg_temp.fixture_uuid('164-return'||i)::uuid,actor,at+interval '2 hours' from fixture_sales where not delivery and not credit and i%20=3;
insert into sales_pos_return_disbursements(voucher_id,return_id,receipt_id,actor_id,request_id,input_hash)
select pg_temp.fixture_uuid('164-return-cash'||i),pg_temp.fixture_uuid('164-return'||i),pg_temp.fixture_uuid('164-pos-cash'||i),actor,pg_temp.fixture_uuid('164-refund-request'||i),'fixture' from fixture_sales where not delivery and not credit and i%20=3;
-- The two immutable invoice formats hold actual paid/return/debt amounts from linked rows.
-- Same fields/labels as the current capture_print_snapshot(), no READY objects or fake PDF bytes.
with paid as (select invoice_id,sum(amount_vnd) v from sales_pos_refund_sources group by invoice_id),
rt as (select r.invoice_id,sum(r.refund_vnd) returned,sum(p.debt_offset_vnd) offset_amount from sales_pos_returns r join sales_pos_return_postings p on p.return_id=r.id group by r.invoice_id),
rf as (select r.invoice_id,-sum(e.amount_vnd) refunded from sales_pos_returns r join cashbook_cash_entries e on e.return_id=r.id group by r.invoice_id),
pos as (
 select i.id,i.code,i.completed_at at_time,u.display_name actor,w.name warehouse,jsonb_build_object('name',i.customer_snapshot->>'name') party,'' note,
 jsonb_build_array(jsonb_build_object('sku',l.sku,'name',l.name,'unit',l.unit_name,'quantity',l.quantity::text,
 'unitPrice',l.unit_price_vnd::text,'discount',(l.unit_price_vnd*l.quantity-l.net_vnd)::text,'amount',l.net_vnd::text)) lines,
 jsonb_build_array(jsonb_build_object('label','Tiền hàng trước giảm','amount',(l.quantity*l.unit_price_vnd)::text),
 jsonb_build_object('label','Giảm giá','amount',(l.quantity*l.unit_price_vnd-i.total_vnd)::text),
 jsonb_build_object('label','Tổng hóa đơn','amount',i.total_vnd::text),
 jsonb_build_object('label','Đã thu','amount',coalesce(paid.v,0)::text),
 jsonb_build_object('label','Giá trị trả hàng','amount',coalesce(rt.returned,0)::text),
 jsonb_build_object('label','Cấn công nợ','amount',coalesce(rt.offset_amount,0)::text),
 jsonb_build_object('label','Đã hoàn tiền','amount',coalesce(rf.refunded,0)::text),
 jsonb_build_object('label','Còn phải thu','amount',coalesce(d.remaining_vnd,0)::text)) totals,
 case when d.remaining_vnd>0 then (select jsonb_build_object('bankCode',bank_code,'account',bank_number,'holder',holder,'amount',d.remaining_vnd::text) from cashbook_cash_accounts where kind='BANK' and is_default and active) end bank
 from sales_pos_invoices i join sales_pos_invoice_lines l on l.invoice_id=i.id join users u on u.id=i.created_by join warehouses w on w.id=i.warehouse_id
 left join paid on paid.invoice_id=i.id left join rt on rt.invoice_id=i.id left join rf on rf.invoice_id=i.id left join customer_pos_debt_remaining d on d.invoice_id=i.id
),
delivery as (
 select i.id,i.code,i.created_at at_time,u.display_name actor,w.name warehouse,jsonb_build_object('name',i.customer_name,'phone',s.phone,'address',s.address) party,'Giao thành công' note,
 jsonb_build_array(jsonb_build_object('sku',l.sku,'name',l.name,'unit',l.unit_name,'quantity',l.quantity::text,
 'unitPrice',l.unit_price_vnd::text,'discount',(l.unit_price_vnd*l.quantity-l.net_vnd)::text,'amount',l.net_vnd::text)) lines,
 jsonb_build_array(jsonb_build_object('label','Tiền hàng trước giảm','amount',(l.quantity*l.unit_price_vnd)::text),
 jsonb_build_object('label','Giảm giá','amount',(l.quantity*l.unit_price_vnd-i.goods_vnd)::text),
 jsonb_build_object('label','Tổng tiền hàng','amount',i.goods_vnd::text),
 jsonb_build_object('label','Phí giao hàng','amount',i.shipping_vnd::text),
 jsonb_build_object('label','Tổng hóa đơn','amount',i.total_vnd::text),
 jsonb_build_object('label','Cọc ban đầu','amount',i.deposit_vnd::text),
 jsonb_build_object('label','Đã áp dụng cọc','amount','0'),
 jsonb_build_object('label','Đã thu trước','amount','0'),
 jsonb_build_object('label','Hoàn thu trước khi hủy','amount','0'),
 jsonb_build_object('label','Đã xác nhận COD','amount',a.gross_vnd::text),
 jsonb_build_object('label','Giảm COD do chuyển hoàn cũ','amount','0'),
 jsonb_build_object('label','Giá trị trả hàng','amount','0'),
 jsonb_build_object('label','Cấn công nợ COD','amount','0'),
 jsonb_build_object('label','Đã hoàn tiền','amount','0'),
 jsonb_build_object('label','Còn phải hoàn','amount','0'),
 jsonb_build_object('label','Còn phải thu (COD)','amount',greatest(i.cod_vnd-a.gross_vnd,0)::text)) totals,null::jsonb bank
 from delivery_invoices i join delivery_invoice_lines l on l.invoice_id=i.id join users u on u.id=i.created_by
 join warehouses w on w.id=i.warehouse_id join shipments s on s.invoice_id=i.id join delivery_cod_allocations a on a.shipment_id=s.id
), history as (select 'POS_INVOICE' kind,* from pos union all select 'DELIVERY_INVOICE',* from delivery)
insert into print_documents(kind,source_id,source_version,format,snapshot,brand_logo_asset_id)
select h.kind,h.id,1,f.format,jsonb_build_object('schemaVersion',1,'code',h.code,'at',h.at_time,'actor',h.actor,'party',h.party,'warehouse',h.warehouse,
 'note',h.note,'brand',(select jsonb_build_object('name',name,'phone',phone,'addressLine',address_line,'provinceCode',province_code,'wardCode',ward_code,'logoAssetId',logo_asset_id) from store_profile limit 1),
 'lines',h.lines,'totals',h.totals,'bank',h.bank,'sourceVersion',1,'capturedAt',transaction_timestamp()),(select logo_asset_id from store_profile limit 1)
from history h cross join (values('A4'),('K80')) f(format);
-- Process all remaining deferrable checks. No permission or accounting trigger disabled.
set constraints all immediate;
alter table sales_pos_invoices enable trigger capture_pos_print;
alter table sales_pos_returns enable trigger capture_sales_return_print;
alter table bookings enable trigger capture_booking_print;
alter table delivery_invoices enable trigger capture_delivery_invoice_print;
alter table shipments enable trigger capture_shipment_print;
alter table cashbook_cash_entries enable trigger capture_cash_print;
alter table cashbook_cash_accounts enable trigger capture_bank_insert_print;
alter table customer_debt_allocations enable trigger capture_debt_print;
alter table sales_pos_return_postings enable trigger capture_posted_return_print;
alter table delivery_cod_allocations enable trigger capture_cod_print;
-- Migration 111 may already be installed on a new benchmark database. Populate its
-- effective destination through the real settings trigger, not a direct state overwrite.
do $$ begin
 if to_regclass('print_bank_refresh') is not null then
   update cashbook_cash_accounts set note='Synthetic seed effective destination' where is_default and kind='BANK';
 end if;
end $$;
-- Capture samples from each case (settled, unpaid, settled-credit, returned, delivery)
-- with the exact production function. Any unexpected second revision means seed is invalid.
analyze;
do $$ declare target record; begin
 for target in select kind,source_id from print_documents where format='A4' and kind='POS_INVOICE' and source_id in (pg_temp.fixture_uuid('164-invoice1'),pg_temp.fixture_uuid('164-invoice3'),pg_temp.fixture_uuid('164-invoice11'),pg_temp.fixture_uuid('164-invoice21'))
 union all select kind,source_id from print_documents where format='A4' and source_id=pg_temp.fixture_uuid('164-invoice4')
 loop perform capture_print_snapshot(target.kind,target.source_id); end loop;
 if exists(select 1 from print_documents where source_version>1) then raise exception 'Fixture snapshot differs from production capture'; end if;
end $$;
commit;
analyze;

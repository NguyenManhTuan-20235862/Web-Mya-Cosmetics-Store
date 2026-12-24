-- Complete the synthetic receipt-side monetary and print proof from existing source rows.
-- This phase creates no cash/stock movement and is safe only on the dedicated fixture.
begin;
do $$ begin
 if current_database() !~ '^mya_stage164_[a-z0-9_]+_test$' or (select count(*) from purchase_receipts)<>100
 or exists(select 1 from documents where receipt_id is not null) or exists(select 1 from supplier_receipt_debt_entries)
 then raise exception 'Expected fresh stage164 synthetic receipt fixture only'; end if;
end $$;
create or replace function pg_temp.fixture_uuid(v text) returns uuid language sql immutable as $$
 select (substr(md5(v),1,12)||'4'||substr(md5(v),14,3)||'8'||substr(md5(v),18))::uuid
$$;
insert into supplier_receipt_debt_entries(id,supplier_id,receipt_id,kind,amount_vnd,posted_at,actor_id)
select pg_temp.fixture_uuid('164-supplier-payable'||r.id),r.supplier_id,r.id,'PAYABLE',
 sum(l.quantity*l.unit_price_minor),r.completed_at,r.created_by
from purchase_receipts r join purchase_receipt_lines l on l.receipt_id=r.id group by r.id;
insert into supplier_receipt_debt_entries(id,supplier_id,receipt_id,kind,amount_vnd,cash_entry_id,posted_at,actor_id)
select pg_temp.fixture_uuid('164-supplier-payment'||r.id),r.supplier_id,r.id,'PAYMENT',
 e.amount_vnd,e.id,e.posted_at,e.created_by
from purchase_receipts r join cashbook_cash_entries e on e.purchase_receipt_id=r.id;
insert into receipt_last_purchase_costs(warehouse_id,product_id,receipt_id,quantity_base,net_vnd,cost,posted_at)
select r.warehouse_id,l.product_id,r.id,l.quantity_base,l.quantity*l.unit_price_minor,l.unit_price_minor/l.unit_factor,r.completed_at
from purchase_receipts r join purchase_receipt_lines l on l.receipt_id=r.id;
insert into documents(id,receipt_id,snapshot,status,created_at)
select pg_temp.fixture_uuid('164-purchase-document'||r.id),r.id,
jsonb_build_object('templateVersion','receipt-v1','code',r.code,'supplier',r.supplier_name,'note',r.note,
 'completedAt',to_char(r.completed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),
 'merchandiseMinor',sum(l.quantity*l.unit_price_minor)::numeric(18,0)::text,
 'discountMinor','0','totalMinor',sum(l.quantity*l.unit_price_minor)::numeric(18,0)::text,
 'paidMinor',(-e.amount_vnd)::text,'cashVoucherCode',e.code,
 'lines',jsonb_agg(jsonb_build_object('id',l.id,'sku',l.sku_snapshot,'name',l.name_snapshot,'quantity',l.quantity,
  'unitPriceMinor',l.unit_price_minor::text,'unitName',l.unit_name,'unitFactor',l.unit_factor,'quantityBase',l.quantity_base,
  'lineDiscountMinor','0','receiptDiscountMinor','0','lineTotalMinor',(l.quantity*l.unit_price_minor)::numeric(18,0)::text) order by l.position,l.id)),
'PENDING',r.completed_at
from purchase_receipts r join purchase_receipt_lines l on l.receipt_id=r.id
join cashbook_cash_entries e on e.purchase_receipt_id=r.id group by r.id,e.id;
insert into jobs(id,document_id,status,run_at)
select pg_temp.fixture_uuid('164-purchase-job'||id),id,'PENDING',created_at from documents where receipt_id is not null;
do $$ begin
 if exists(select d.receipt_id from supplier_receipt_debt_entries d group by d.receipt_id having sum(d.amount_vnd)<>0)
 then raise exception 'Synthetic purchase payable and payment diverged'; end if;
 if exists(select 1 from documents d join cashbook_cash_entries e on e.purchase_receipt_id=d.receipt_id
 where (d.snapshot->>'totalMinor')::numeric<>-e.amount_vnd)
 then raise exception 'Synthetic purchase printable amount differs from cash proof'; end if;
end $$;
commit;
analyze supplier_receipt_debt_entries,receipt_last_purchase_costs,documents,jobs;

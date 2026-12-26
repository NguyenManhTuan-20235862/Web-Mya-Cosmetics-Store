-- Stage 170 matrix scale on the guarded 164/169 synthetic dataset. Does not alter financial or stock ledgers.
begin;
do $$ begin
 if current_database() !~ '^mya_stage164_[a-z0-9_]+_test$' or (select count(*) from products)<>10000
    or exists(select 1 from products where sku !~ '^PERF-[0-9]{5}$')
    or exists(select 1 from sale_price_lists where name in ('170 benchmark A','170 benchmark B'))
 then raise exception 'Expected fresh 10000-SKU synthetic performance fixture'; end if;
end $$;
insert into categories(id,name,parent_id) values
('17000000-0000-4000-8000-000000000001','170 matrix parent',null),
('17000000-0000-4000-8000-000000000002','170 matrix child','17000000-0000-4000-8000-000000000001'),
('17000000-0000-4000-8000-000000000003','170 matrix other',null);
update products set category_id=case when right(sku,1)::int%2=0 then '17000000-0000-4000-8000-000000000002'::uuid else '17000000-0000-4000-8000-000000000003'::uuid end,
 min_stock=case when right(sku,1)::int%2=0 then 20 else 0 end,
 max_stock=case when right(sku,1)::int%2=0 then 100 else 5 end;
-- Existing base units, not new units; fixture products have a single common selling-unit price.
update product_units pu set direct_sale=true from products p where pu.product_id=p.id and pu.unit_id=p.base_unit_id;
insert into sale_price_lists(id,name,active,starts_at,ends_at,created_by)
select id,name,true,now()-interval '1 day',now()+interval '1 year',(select id from users where role='ADMIN')
from (values ('17000000-0000-4000-8000-00000000000a'::uuid,'170 benchmark A'),
('17000000-0000-4000-8000-00000000000b'::uuid,'170 benchmark B')) as t(id,name);
insert into sale_price_overrides(price_list_id,product_id,unit_id,price_vnd)
select l.id,p.id,pu.unit_id,pu.sale_price_vnd+case when l.name='170 benchmark A' then 1000 else 2000 end
from product_units pu join products p on p.id=pu.product_id cross join sale_price_lists l
where pu.active and pu.direct_sale and pu.sale_price_vnd is not null and
((l.name='170 benchmark A' and right(p.sku,1)::int%2=0) or (l.name='170 benchmark B' and right(p.sku,1)::int%3=0));
analyze;
commit;

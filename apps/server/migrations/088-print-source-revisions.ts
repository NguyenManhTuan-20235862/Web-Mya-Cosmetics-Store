import {vietQrBankCodes} from '../src/modules/documents/vietqr.js';
import {sql,type Kysely} from 'kysely';

// Financial source revisions are captured at transaction end. Existing snapshot
// bytes and files remain immutable; the current version is always the latest.
export async function up(db:Kysely<unknown>) {
  await sql`
    do $$ begin
      execute format('comment on function capture_print_document() is %L',pg_get_functiondef('capture_print_document()'::regprocedure));
    end $$;
    do $$ declare prior_name text; begin
      select conname into strict prior_name from pg_constraint where conrelid='print_documents'::regclass
        and contype='c' and pg_get_constraintdef(oid) like '%K80%';
      execute format('alter table print_documents drop constraint %I',prior_name);
    end $$;
    alter table print_documents drop constraint print_documents_kind_check,
      add constraint print_documents_kind_check check(kind in ('POS_INVOICE','DELIVERY_INVOICE','SALES_RETURN','DELIVERY_SALES_RETURN','BOOKING','SHIPMENT','STOCKTAKE','CASH_RECEIPT','CASH_PAYMENT')),
      add constraint print_documents_format_check check(format='A4' or (format='K80' and kind in ('POS_INVOICE','DELIVERY_INVOICE','SALES_RETURN','DELIVERY_SALES_RETURN')));
    create function capture_print_snapshot(k text, source uuid) returns void language plpgsql as $$
    declare v integer; doc_code text; actor uuid; at_time timestamptz; line_rows jsonb:='[]';
      party jsonb; totals jsonb:='[]'; note_text text:=''; brand jsonb; logo uuid; bank jsonb;
      total numeric:=0; outstanding numeric:=0; paid numeric:=0; offset_amount numeric:=0; returned numeric:=0; due numeric:=0;
      deposit numeric:=0; prepaid numeric:=0; gross numeric:=0; reduction numeric:=0; refunded numeric:=0; prepaid_refunded numeric:=0;
      row_data record; previous record; current_snapshot jsonb; warehouse_id uuid; payment_source uuid; payment_code text;
    begin
      if source is null then return; end if;
      perform pg_advisory_xact_lock(hashtextextended(k||':'||source::text,0));
      select source_version,snapshot,brand_logo_asset_id into previous from print_documents
        where kind=k and source_id=source order by source_version desc,format limit 1;
      v:=coalesce(previous.source_version,0)+1;
      if k='POS_INVOICE' then
        select i.code,i.created_by,i.completed_at,i.total_vnd,coalesce(d.remaining_vnd,0),
          jsonb_build_object('name',i.customer_snapshot->>'name'),i.warehouse_id
          into doc_code,actor,at_time,total,outstanding,party,warehouse_id from sales_pos_invoices i
          left join customer_pos_debt_remaining d on d.invoice_id=i.id where i.id=source;
        select coalesce(jsonb_agg(jsonb_build_object('sku',sku,'name',name,'unit',unit_name,'quantity',quantity::text,
          'unitPrice',unit_price_vnd::text,'discount',(unit_price_vnd*quantity-coalesce(net_vnd,unit_price_vnd*quantity))::text,
          'amount',coalesce(net_vnd,unit_price_vnd*quantity)::text) order by sku,unit_name,id),'[]'),
          coalesce(sum(quantity*unit_price_vnd),0) into line_rows,gross from sales_pos_invoice_lines where invoice_id=source;
        select coalesce(sum(amount_vnd),0) into paid from sales_pos_refund_sources where invoice_id=source;
        select coalesce(sum(r.refund_vnd),0),coalesce(sum(p.debt_offset_vnd),0) into returned,offset_amount
          from sales_pos_returns r left join sales_pos_return_postings p on p.return_id=r.id where r.invoice_id=source;
        select coalesce(-sum(e.amount_vnd),0) into due from cashbook_cash_entries e join sales_pos_returns r on r.id=e.return_id
          where r.invoice_id=source;
        totals:=jsonb_build_array(jsonb_build_object('label','Tiền hàng trước giảm','amount',gross::text),
          jsonb_build_object('label','Giảm giá','amount',(gross-total)::text),
          jsonb_build_object('label','Tổng hóa đơn','amount',total::text),
          jsonb_build_object('label','Đã thu','amount',paid::text),
          jsonb_build_object('label','Giá trị trả hàng','amount',returned::text),
          jsonb_build_object('label','Cấn công nợ','amount',offset_amount::text),
          jsonb_build_object('label','Đã hoàn tiền','amount',due::text),
          jsonb_build_object('label','Còn phải thu','amount',outstanding::text));
      elsif k='SALES_RETURN' then
        select r.code,r.created_by,r.completed_at,r.refund_vnd,jsonb_build_object('name',i.customer_snapshot->>'name'),
          concat('Hóa đơn gốc: ',i.code,'. ',r.reason),coalesce(p.debt_offset_vnd,0),coalesce(p.refund_due_vnd,r.refund_vnd),i.warehouse_id
          into doc_code,actor,at_time,total,party,note_text,offset_amount,due,warehouse_id
          from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id
          left join sales_pos_return_postings p on p.return_id=r.id where r.id=source;
        select coalesce(jsonb_agg(jsonb_build_object('sku',l.sku,'name',l.name,'unit',l.unit_name,'quantity',r.quantity::text,
          'unitPrice',l.unit_price_vnd::text,'discount',(l.unit_price_vnd*r.quantity-coalesce(r.net_vnd,l.unit_price_vnd*r.quantity))::text,
          'amount',coalesce(r.net_vnd,l.unit_price_vnd*r.quantity)::text) order by l.sku,l.unit_name,l.id),'[]')
          into line_rows from sales_pos_return_lines r join sales_pos_invoice_lines l on l.id=r.invoice_line_id where r.return_id=source;
        select coalesce(-sum(amount_vnd),0) into paid from cashbook_cash_entries where return_id=source;
        totals:=jsonb_build_array(jsonb_build_object('label','Tổng trả hàng','amount',total::text),
          jsonb_build_object('label','Cấn công nợ','amount',offset_amount::text),
          jsonb_build_object('label','Phải hoàn tiền','amount',due::text),
          jsonb_build_object('label','Đã hoàn tiền','amount',paid::text),
          jsonb_build_object('label','Còn phải hoàn','amount',greatest(due-paid,0)::text));
      elsif k='DELIVERY_SALES_RETURN' then
        select r.code,r.actor_id,r.posted_at,r.return_value_vnd,jsonb_build_object('name',i.customer_name,'phone',s.phone,'address',s.address),
          concat('Hóa đơn gốc: ',i.code,' · Vận đơn: ',s.code,'. ',r.reason),r.debt_offset_vnd,r.refund_due_vnd,i.warehouse_id
          into doc_code,actor,at_time,total,party,note_text,offset_amount,due,warehouse_id
          from delivery_sales_returns r join shipments s on s.id=r.shipment_id join delivery_invoices i on i.id=s.invoice_id where r.id=source;
        select coalesce(jsonb_agg(jsonb_build_object('sku',l.sku,'name',l.name,'unit',l.unit_name,'quantity',r.quantity::text,
          'unitPrice',l.unit_price_vnd::text,'discount',(l.unit_price_vnd*r.quantity-r.net_vnd)::text,
          'amount',r.net_vnd::text) order by l.sku,l.unit_name,l.id),'[]')
          into line_rows from delivery_sales_return_lines r join delivery_invoice_lines l on l.id=r.invoice_line_id where r.return_id=source;
        select coalesce(-sum(amount_vnd),0) into paid from cashbook_cash_entries where delivery_sales_return_id=source;
        totals:=jsonb_build_array(jsonb_build_object('label','Tổng trả hàng','amount',total::text),
          jsonb_build_object('label','Cấn công nợ','amount',offset_amount::text),
          jsonb_build_object('label','Phải hoàn tiền','amount',due::text),
          jsonb_build_object('label','Đã hoàn tiền','amount',paid::text),
          jsonb_build_object('label','Còn phải hoàn','amount',greatest(due-paid,0)::text));
      elsif k='BOOKING' then
        select b.code,b.created_by,b.created_at,b.customer_snapshot,
          concat('Trạng thái: ',case b.status when 'OPEN' then 'Phiếu đặt mở' when 'COMPLETED' then 'Đã lập hóa đơn' else 'Đã hủy' end,'. ',b.note) as note,
          b.status into row_data from bookings b where b.id=source and b.status<>'DRAFT';
        if not found then return; end if;
        doc_code:=row_data.code; actor:=row_data.created_by; at_time:=row_data.created_at;
        party:=jsonb_build_object('name',row_data.customer_snapshot->>'name',
          'phone',coalesce(row_data.customer_snapshot#>>'{shippingAddress,phone}',row_data.customer_snapshot->>'primaryPhone'),
          'address',nullif(concat_ws(', ',row_data.customer_snapshot#>>'{shippingAddress,addressLine}',
            row_data.customer_snapshot#>>'{shippingAddress,ward}',row_data.customer_snapshot#>>'{shippingAddress,province}'),''));
        note_text:=row_data.note;
        select coalesce(jsonb_agg(jsonb_build_object('sku',sku_snapshot,'name',name_snapshot,'unit',unit_snapshot,'quantity',quantity::text,
          'unitPrice',unit_price_vnd::text,'discount',(quantity*unit_price_vnd-coalesce(net_vnd,quantity*unit_price_vnd))::text,
          'amount',coalesce(net_vnd,quantity*unit_price_vnd)::text) order by position,id),'[]'),
          coalesce(sum(coalesce(net_vnd,quantity*unit_price_vnd)),0),coalesce(sum(quantity*unit_price_vnd),0)
          into line_rows,total,gross from booking_lines where booking_id=source;
        select coalesce(sum(amount_vnd),0) into paid from cashbook_cash_entries where booking_id=source;
        select coalesce((select sum(amount_vnd) from cashbook_deposit_allocations where booking_id=source),0)+
          coalesce((select sum(amount_vnd) from cashbook_delivery_deposit_allocations where booking_id=source and released_at is null),0) into deposit;
        totals:=jsonb_build_array(jsonb_build_object('label','Tiền hàng trước giảm','amount',gross::text),
          jsonb_build_object('label','Giảm giá','amount',(gross-total)::text),
          jsonb_build_object('label','Tổng phiếu đặt','amount',total::text),
          jsonb_build_object('label','Đã nhận cọc ròng','amount',paid::text),
          jsonb_build_object('label','Cọc đã áp dụng','amount',deposit::text),
          jsonb_build_object('label','Còn phải trả theo phiếu đặt','amount',(case when row_data.status='OPEN' then greatest(total-paid,0) else 0 end)::text));
      elsif k in ('DELIVERY_INVOICE','SHIPMENT') then
        select case when k='SHIPMENT' then s.code else i.code end as code,i.created_by,i.created_at,i.total_vnd,i.goods_vnd,i.shipping_vnd,
          i.cod_vnd,i.id,i.status,s.state,s.id as shipment_id,i.warehouse_id,i.deposit_vnd,s.assignee_name,s.expected_at,
          coalesce((to_jsonb(i)->>'prepaid_vnd')::numeric,0) prepaid,
          jsonb_build_object('name',case when k='SHIPMENT' then s.recipient else i.customer_name end,'phone',s.phone,'address',s.address) recipient
          into row_data from delivery_invoices i left join shipments s on s.invoice_id=i.id
          where (k='DELIVERY_INVOICE' and i.id=source) or (k='SHIPMENT' and s.id=source);
        if not found then return; end if;
        doc_code:=row_data.code; actor:=row_data.created_by; at_time:=row_data.created_at;
        total:=row_data.total_vnd; party:=row_data.recipient; warehouse_id:=row_data.warehouse_id;
        select coalesce(jsonb_agg(jsonb_build_object('sku',sku,'name',name,'unit',unit_name,'quantity',quantity::text,
          'unitPrice',unit_price_vnd::text,'discount',(quantity*unit_price_vnd-coalesce(net_vnd,quantity*unit_price_vnd))::text,
          'amount',coalesce(net_vnd,quantity*unit_price_vnd)::text) order by sku,unit_name,id),'[]'),
          coalesce(sum(quantity*unit_price_vnd),0) into line_rows,gross from delivery_invoice_lines where invoice_id=row_data.id;
        select coalesce(sum(amount_vnd),0) into deposit from cashbook_delivery_deposit_allocations where invoice_id=row_data.id and released_at is null;
        select coalesce(sum(gross_vnd),0) into paid from delivery_cod_allocations where shipment_id=row_data.shipment_id;
        select coalesce(sum(cod_reduction_vnd),0) into reduction from shipment_returns where shipment_id=row_data.shipment_id
          and not exists(select 1 from delivery_sales_returns r where r.shipment_id=row_data.shipment_id and r.kind='CARRIER_RETURN');
        select coalesce(sum(return_value_vnd),0),coalesce(sum(debt_offset_vnd),0),coalesce(sum(refund_due_vnd),0)
          into returned,offset_amount,due from delivery_sales_returns where shipment_id=row_data.shipment_id;
        select coalesce(-sum(e.amount_vnd),0) into refunded from cashbook_cash_entries e join delivery_sales_returns r on r.id=e.delivery_sales_return_id
          where r.shipment_id=row_data.shipment_id;
        prepaid:=row_data.prepaid;
        if to_regclass('delivery_invoice_payments') is not null then
          execute 'select coalesce(sum(e.amount_vnd) filter(where e.entry_kind=''DELIVERY_INVOICE_PAYMENT''),0),
            coalesce(-sum(e.amount_vnd) filter(where e.entry_kind=''DELIVERY_INVOICE_REFUND''),0)
            from delivery_invoice_payments p join cashbook_cash_entries e on e.delivery_invoice_payment_id=p.id where p.invoice_id=$1'
            into prepaid,prepaid_refunded using row_data.id;
        end if;
        outstanding:=case when row_data.status='CANCELLED' then 0 else greatest(row_data.cod_vnd-paid,0) end;
        note_text:=case row_data.status when 'CANCELLED' then 'Đã hủy' when 'FAILED_DELIVERY' then 'Đã chuyển hoàn' when 'COMPLETED' then 'Giao thành công' else 'Đang xử lý giao hàng' end;
        if k='SHIPMENT' then
          note_text:=concat(note_text,' · ',case row_data.state when 'PENDING' then 'Chờ xử lý' when 'PICKING' then 'Đang lấy hàng'
            when 'PICKUP_RETRY' then 'Chờ lấy lại' when 'PICKED_UP' then 'Đã lấy hàng' when 'IN_TRANSIT' then 'Đang giao hàng'
            when 'DELIVERY_RETRY' then 'Chờ giao lại' when 'DELIVERED' then 'Giao thành công' when 'RETURN_PENDING' then 'Chờ chuyển hoàn'
            when 'RETURNING' then 'Đang chuyển hoàn' when 'RETURN_RETRY' then 'Chờ chuyển hoàn lại' when 'RETURNED' then 'Đã chuyển hoàn'
            when 'CANCELLED' then 'Đã hủy' else '' end,
            case when row_data.assignee_name is not null then concat(' · Phụ trách: ',row_data.assignee_name) else '' end,
            case when row_data.expected_at is not null then concat(' · Dự kiến giao: ',to_char(row_data.expected_at at time zone 'Asia/Ho_Chi_Minh','DD/MM/YYYY HH24:MI')) else '' end);
        end if;
        totals:=jsonb_build_array(jsonb_build_object('label','Tiền hàng trước giảm','amount',gross::text),
          jsonb_build_object('label','Giảm giá','amount',(gross-row_data.goods_vnd)::text),
          jsonb_build_object('label','Tổng tiền hàng','amount',row_data.goods_vnd::text),
          jsonb_build_object('label','Phí giao hàng','amount',row_data.shipping_vnd::text),
          jsonb_build_object('label','Tổng hóa đơn','amount',total::text),
          jsonb_build_object('label','Cọc ban đầu','amount',row_data.deposit_vnd::text),
          jsonb_build_object('label','Đã áp dụng cọc','amount',deposit::text),
          jsonb_build_object('label','Đã thu trước','amount',prepaid::text),
          jsonb_build_object('label','Hoàn thu trước khi hủy','amount',prepaid_refunded::text),
          jsonb_build_object('label','Đã xác nhận COD','amount',paid::text),
          jsonb_build_object('label','Giảm COD do chuyển hoàn cũ','amount',reduction::text),
          jsonb_build_object('label','Giá trị trả hàng','amount',returned::text),
          jsonb_build_object('label','Cấn công nợ COD','amount',offset_amount::text),
          jsonb_build_object('label','Đã hoàn tiền','amount',refunded::text),
          jsonb_build_object('label','Còn phải hoàn','amount',greatest(due-refunded,0)::text),
          jsonb_build_object('label','Còn phải thu (COD)','amount',outstanding::text));
        -- A returned shipment may still require accounting reconciliation before any payment instruction.
        if row_data.status in ('CANCELLED','FAILED_DELIVERY') then outstanding:=0; end if;
      elsif k='STOCKTAKE' then
        select code,coalesce(finalized_by,created_by),finalized_at,note,stocktakes.warehouse_id into doc_code,actor,at_time,note_text,warehouse_id
          from stocktakes where id=source and status='BALANCED';
        if not found then return; end if;
        select coalesce(jsonb_agg(jsonb_build_object('sku',sku_snapshot,'name',name_snapshot,'unit',unit_snapshot,
          'quantity',actual_quantity::text,'before',quantity_before::text,'delta',(actual_quantity-quantity_before)::text)
          order by position,id),'[]') into line_rows from stocktake_lines where stocktake_id=source;
      elsif k in ('CASH_RECEIPT','CASH_PAYMENT') then
        select e.code,e.created_by,e.posted_at,abs(e.amount_vnd),jsonb_build_object('name',e.counterparty),
          concat(coalesce(e.note,''),' · Quỹ: ',coalesce(e.account_name_snapshot,a.name),
            case when coalesce(i.code,s.code,p.code,b.code,o.code,shipment.code,debt.code,dr.code) is not null
              then concat(' · Chứng từ nguồn: ',coalesce(i.code,s.code,p.code,b.code,o.code,shipment.code,debt.code,dr.code)) else '' end,
            case when exists(select 1 from cashbook_cash_entries x where x.reverses_id=e.id) then ' · Đã hủy qua bút toán đảo' else '' end,
            case when e.reverses_id is not null then ' · Bút toán đảo' else '' end)
           ,a.warehouse_id,(to_jsonb(e)->>'delivery_invoice_payment_id')::uuid into doc_code,actor,at_time,total,party,note_text,warehouse_id,payment_source
          from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id
          left join sales_pos_invoices i on i.id=e.invoice_id left join sales_pos_returns s on s.id=e.return_id
          left join purchase_receipts p on p.id=e.purchase_receipt_id left join bookings b on b.id=e.booking_id
          left join cashbook_cash_entries o on o.id=e.reverses_id left join delivery_cod_allocations ca on ca.id=e.delivery_cod_id
          left join shipments shipment on shipment.id=ca.shipment_id left join supplier_debt_operations debt on debt.id=e.supplier_debt_operation_id
          left join delivery_sales_returns dr on dr.id=e.delivery_sales_return_id where e.id=source;
        if payment_source is not null and to_regclass('delivery_invoice_payments') is not null then
          execute 'select i.code from delivery_invoice_payments p join delivery_invoices i on i.id=p.invoice_id where p.id=$1'
            into payment_code using payment_source;
          if payment_code is not null then note_text:=concat(note_text,' · Chứng từ nguồn: ',payment_code); end if;
        end if;
        totals:=jsonb_build_array(jsonb_build_object('label','Số tiền','amount',total::text));
      else return; end if;
      if doc_code is null or (jsonb_array_length(line_rows)=0 and k not in ('CASH_RECEIPT','CASH_PAYMENT','DELIVERY_SALES_RETURN')) then return; end if;
      if previous.source_version is not null then
        brand:=previous.snapshot->'brand'; logo:=previous.brand_logo_asset_id;
      else
        select jsonb_build_object('name',name,'phone',phone,'addressLine',address_line,'provinceCode',province_code,
          'wardCode',ward_code,'logoAssetId',logo_asset_id),logo_asset_id into brand,logo from store_profile limit 1;
      end if;
      if k in ('POS_INVOICE','DELIVERY_INVOICE') and outstanding>0 and outstanding<=9999999999999 then
        select jsonb_build_object('bankCode',bank_code,'account',bank_number,'holder',holder,'amount',outstanding::text)
          into bank from cashbook_cash_accounts where kind='BANK' and active and is_default and bank_number ~ '^[0-9]{4,19}$'
          and bank_code in (${sql.raw(vietQrBankCodes.map(code=>"'"+code+"'").join(','))}) and holder is not null;
      end if;
      current_snapshot:=jsonb_build_object('schemaVersion',1,'code',doc_code,'at',at_time,'actor',
        coalesce(previous.snapshot->>'actor',(select display_name from users where id=actor),'Không xác định'),'party',party,
        'warehouse',(select w.name from warehouses w where w.id=warehouse_id),'note',coalesce(note_text,''),
        'brand',brand,'lines',line_rows,'totals',totals,'bank',bank);
      if current_snapshot is not distinct from (previous.snapshot-'sourceVersion'-'capturedAt') then return; end if;
      current_snapshot:=current_snapshot||jsonb_build_object('sourceVersion',v,'capturedAt',transaction_timestamp());
      insert into print_documents(kind,source_id,source_version,format,snapshot,brand_logo_asset_id)
        select k,source,v,f,current_snapshot,logo
        from unnest(case when k in ('POS_INVOICE','DELIVERY_INVOICE','SALES_RETURN','DELIVERY_SALES_RETURN') then array['A4','K80'] else array['A4'] end) f;
    end $$;
    create or replace function capture_print_document() returns trigger language plpgsql as $$
    declare target uuid; shipment uuid; original record; affected record;
    begin
      case tg_table_name
        when 'sales_pos_invoices' then perform capture_print_snapshot('POS_INVOICE',new.id);
        when 'sales_pos_returns' then
          perform capture_print_snapshot('SALES_RETURN',new.id);
          perform capture_print_snapshot('POS_INVOICE',new.invoice_id);
        when 'bookings' then perform capture_print_snapshot('BOOKING',new.id);
        when 'delivery_invoices' then
          perform capture_print_snapshot('DELIVERY_INVOICE',new.id);
          select id into shipment from shipments where invoice_id=new.id;
          perform capture_print_snapshot('SHIPMENT',shipment);
        when 'shipments' then
          perform capture_print_snapshot('DELIVERY_INVOICE',new.invoice_id);
          perform capture_print_snapshot('SHIPMENT',new.id);
        when 'stocktakes' then perform capture_print_snapshot('STOCKTAKE',new.id);
        when 'customer_debt_allocations' then perform capture_print_snapshot('POS_INVOICE',new.invoice_id);
        when 'sales_pos_return_postings' then
          perform capture_print_snapshot('SALES_RETURN',new.return_id);
          select invoice_id into target from sales_pos_returns where id=new.return_id;
          perform capture_print_snapshot('POS_INVOICE',target);
        when 'delivery_sales_returns' then
          perform capture_print_snapshot('DELIVERY_SALES_RETURN',new.id);
          select invoice_id into target from shipments where id=new.shipment_id;
          perform capture_print_snapshot('DELIVERY_INVOICE',target);
          perform capture_print_snapshot('SHIPMENT',new.shipment_id);
        when 'delivery_cod_allocations' then
          select invoice_id into target from shipments where id=new.shipment_id;
          perform capture_print_snapshot('DELIVERY_INVOICE',target);
          perform capture_print_snapshot('SHIPMENT',new.shipment_id);
        when 'cashbook_cash_entries' then
          perform capture_print_snapshot(case when new.amount_vnd>0 then 'CASH_RECEIPT' else 'CASH_PAYMENT' end,new.id);
          if new.reverses_id is not null then
            select * into original from cashbook_cash_entries where id=new.reverses_id;
            perform capture_print_snapshot(case when original.amount_vnd>0 then 'CASH_RECEIPT' else 'CASH_PAYMENT' end,new.reverses_id);
            -- Later customer-debt reversal migrates the active remaining view.
            -- The original receipt and allocations remain immutable, so its linked
            -- invoices can be refreshed without depending on the new reversal table.
            if original.customer_debt_receipt_id is not null then
              for affected in select distinct invoice_id from customer_debt_allocations
                where receipt_id=original.customer_debt_receipt_id order by invoice_id
              loop
                perform capture_print_snapshot('POS_INVOICE',affected.invoice_id);
              end loop;
            end if;
          end if;
          perform capture_print_snapshot('POS_INVOICE',new.invoice_id);
          perform capture_print_snapshot('BOOKING',new.booking_id);
          if new.delivery_sales_return_id is not null then
            perform capture_print_snapshot('DELIVERY_SALES_RETURN',new.delivery_sales_return_id);
            select r.shipment_id,s.invoice_id into shipment,target
              from delivery_sales_returns r join shipments s on s.id=r.shipment_id where r.id=new.delivery_sales_return_id;
            perform capture_print_snapshot('DELIVERY_INVOICE',target);
            perform capture_print_snapshot('SHIPMENT',shipment);
          end if;
          if new.return_id is not null then
            perform capture_print_snapshot('SALES_RETURN',new.return_id);
            select invoice_id into target from sales_pos_returns where id=new.return_id;
            perform capture_print_snapshot('POS_INVOICE',target);
          end if;
        else null;
      end case;
      return new;
    end $$;
    -- A change to the configured bank must not leave a current QR pointing to
    -- a disabled or replaced destination. Only already captured invoices are refreshed.
    create function refresh_print_payment_bank() returns trigger language plpgsql as $$
    declare target record;
    begin
      for target in select distinct kind,source_id from print_documents
        where kind in ('POS_INVOICE','DELIVERY_INVOICE') order by kind,source_id
      loop
        perform capture_print_snapshot(target.kind,target.source_id);
      end loop;
      return new;
    end $$;
    create constraint trigger capture_bank_insert_print after insert on cashbook_cash_accounts deferrable initially deferred
      for each row when(new.kind='BANK' and new.is_default) execute function refresh_print_payment_bank();
    create constraint trigger capture_bank_updated_print after update on cashbook_cash_accounts deferrable initially deferred
      for each row when(new.kind='BANK' and (old.is_default or new.is_default) and old.* is distinct from new.*)
      execute function refresh_print_payment_bank();
    create constraint trigger capture_debt_print after insert on customer_debt_allocations deferrable initially deferred
      for each row execute function capture_print_document();
    create constraint trigger capture_posted_return_print after insert on sales_pos_return_postings deferrable initially deferred
      for each row execute function capture_print_document();
    create constraint trigger capture_booking_closed_print after update on bookings deferrable initially deferred
      for each row when(new.status<>'OPEN' and old.status is distinct from new.status) execute function capture_print_document();
    create constraint trigger capture_delivery_updated_print after update on delivery_invoices deferrable initially deferred
      for each row when(old.* is distinct from new.*) execute function capture_print_document();
    create constraint trigger capture_shipment_updated_print after update on shipments deferrable initially deferred
      for each row when(old.* is distinct from new.*) execute function capture_print_document();
    create constraint trigger capture_delivery_return_print after insert on delivery_sales_returns deferrable initially deferred
      for each row execute function capture_print_document();
    create constraint trigger capture_cod_print after insert on delivery_cod_allocations deferrable initially deferred
      for each row execute function capture_print_document();
    create constraint trigger capture_stocktake_updated_print after update on stocktakes deferrable initially deferred
      for each row when(old.status='BALANCED' and new.status='BALANCED' and old.version<>new.version) execute function capture_print_document();
  `.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`
    lock table print_documents in access exclusive mode;
    do $$ begin if exists(select 1 from print_documents) then
      raise exception 'Print snapshots exist; preserve source revisions';
    end if; end $$;
    drop trigger capture_bank_insert_print on cashbook_cash_accounts;
    drop trigger capture_bank_updated_print on cashbook_cash_accounts;
    drop function refresh_print_payment_bank();
    drop trigger capture_debt_print on customer_debt_allocations;
    drop trigger capture_posted_return_print on sales_pos_return_postings;
    drop trigger capture_booking_closed_print on bookings;
    drop trigger capture_delivery_updated_print on delivery_invoices;
    drop trigger capture_shipment_updated_print on shipments;
    drop trigger capture_delivery_return_print on delivery_sales_returns;
    drop trigger capture_cod_print on delivery_cod_allocations;
    drop trigger capture_stocktake_updated_print on stocktakes;
    do $$ begin execute obj_description('capture_print_document()'::regprocedure,'pg_proc'); end $$;
    comment on function capture_print_document() is null;
    drop function capture_print_snapshot(text,uuid);
    alter table print_documents drop constraint print_documents_kind_check,drop constraint print_documents_format_check,
      add constraint print_documents_kind_check check(kind in ('POS_INVOICE','DELIVERY_INVOICE','SALES_RETURN','BOOKING','SHIPMENT','STOCKTAKE','CASH_RECEIPT','CASH_PAYMENT')),
      add constraint print_documents_format_check check(format='A4' or (format='K80' and kind in ('POS_INVOICE','DELIVERY_INVOICE','SALES_RETURN')));
  `.execute(db);
}

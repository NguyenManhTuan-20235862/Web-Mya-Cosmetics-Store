import {sql,type Kysely} from 'kysely';

// Source transactions capture immutable snapshots; old purchase PDFs are untouched.
export async function up(db:Kysely<unknown>) {
  await sql`
    create table print_documents (
      id uuid primary key default gen_random_uuid(),
      kind text not null check(kind in ('POS_INVOICE','DELIVERY_INVOICE','SALES_RETURN','BOOKING','SHIPMENT','STOCKTAKE','CASH_RECEIPT','CASH_PAYMENT')),
      source_id uuid not null, source_version integer not null check(source_version>0),
      format text not null check(format='A4' or (format='K80' and kind in ('POS_INVOICE','DELIVERY_INVOICE','SALES_RETURN'))),
      snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and snapshot->>'schemaVersion'='1'),
      brand_logo_asset_id uuid references store_logo_assets(id),
      status text not null default 'PENDING' check(status in ('PENDING','RUNNING','READY','FAILED')),
      attempts integer not null default 0 check(attempts>=0),
      run_at timestamptz not null default now(), lease_until timestamptz, claim_token uuid,
      object_key text, sha256 text, created_at timestamptz not null default now(),
      unique(kind,source_id,source_version,format),
      check((status='RUNNING')=(lease_until is not null and claim_token is not null)),
      check((lease_until is null)=(claim_token is null)),
      check((status='READY')=(object_key is not null and sha256 is not null)),
      check((object_key is null)=(sha256 is null)),check(sha256 is null or sha256 ~ '^[0-9a-f]{64}$')
    );
    create index print_documents_pending on print_documents(run_at,id) where status='PENDING';
    create index print_documents_running on print_documents(lease_until,id) where status='RUNNING';
    create function protect_print_document_snapshot() returns trigger language plpgsql as $$
    begin
      if tg_op='DELETE' or new.id is distinct from old.id or new.kind is distinct from old.kind
        or new.source_id is distinct from old.source_id or new.source_version is distinct from old.source_version
        or new.format is distinct from old.format or new.snapshot is distinct from old.snapshot
        or new.brand_logo_asset_id is distinct from old.brand_logo_asset_id or new.created_at is distinct from old.created_at
        or (old.status='READY' and (new.status is distinct from old.status or new.object_key is distinct from old.object_key
          or new.sha256 is distinct from old.sha256))
      then raise exception 'Print snapshot or finished PDF is immutable' using errcode='23514'; end if;
      return new;
    end $$;
    create trigger print_document_immutable before update or delete on print_documents
      for each row execute function protect_print_document_snapshot();
    -- Deferred until source transaction end, after lines and payment postings exist.
    -- Existing historical or imported shorthand records are not backfilled.
    create function capture_print_document() returns trigger language plpgsql as $$
    declare k text; v integer:=1; doc_code text; actor uuid; at_time timestamptz;
      line_rows jsonb:='[]'; party jsonb; totals jsonb:='[]'; note_text text:='';
      brand jsonb; logo uuid; bank jsonb; outstanding numeric:=0;
      total numeric; paid numeric; offset_amount numeric; receipt_code text;
      source uuid; row_data record;
    begin
      source:=new.id;
      if tg_table_name='sales_pos_invoices' then
        k:='POS_INVOICE';
        select i.code,i.created_by,i.completed_at,i.total_vnd,coalesce(r.amount_vnd,0),i.customer_snapshot
          into doc_code,actor,at_time,total,outstanding,party from sales_pos_invoices i
          left join sales_pos_receivables r on r.invoice_id=i.id where i.id=source;
        select coalesce(jsonb_agg(jsonb_build_object('sku',sku,'name',name,'unit',unit_name,'quantity',quantity::text,
          'unitPrice',unit_price_vnd::text,'discount','0','amount',(unit_price_vnd*quantity)::text) order by sku,unit_name,id),'[]')
          into line_rows from sales_pos_invoice_lines where invoice_id=source;
        totals:=jsonb_build_array(jsonb_build_object('label','Tổng cộng','amount',total::text),
          jsonb_build_object('label','Đã trả','amount',(total-outstanding)::text),
          jsonb_build_object('label','Còn phải trả','amount',outstanding::text));
      elsif tg_table_name='sales_pos_returns' then
        k:='SALES_RETURN';
        select r.code,r.created_by,r.completed_at,r.refund_vnd,i.customer_snapshot,r.reason,
          coalesce(p.debt_offset_vnd,0),i.code into doc_code,actor,at_time,total,party,note_text,offset_amount,receipt_code
          from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id
          left join sales_pos_return_postings p on p.return_id=r.id where r.id=source;
        select coalesce(jsonb_agg(jsonb_build_object('sku',l.sku,'name',l.name,'unit',l.unit_name,'quantity',r.quantity::text,
          'unitPrice',l.unit_price_vnd::text,'discount','0','amount',(l.unit_price_vnd*r.quantity)::text) order by l.sku,l.unit_name,l.id),'[]')
          into line_rows from sales_pos_return_lines r join sales_pos_invoice_lines l on l.id=r.invoice_line_id where r.return_id=source;
        select coalesce(-sum(amount_vnd),0) into paid from cashbook_cash_entries where return_id=source;
        totals:=jsonb_build_array(jsonb_build_object('label','Tổng trả hàng','amount',total::text),
          jsonb_build_object('label','Cấn công nợ','amount',offset_amount::text),
          jsonb_build_object('label','Đã hoàn tiền','amount',paid::text),
          jsonb_build_object('label','Còn phải hoàn','amount',greatest(total-offset_amount-paid,0)::text));
        note_text:=concat('Hóa đơn gốc: ',receipt_code,'. ',note_text);
      elsif tg_table_name='bookings' then
        k:='BOOKING';
        select b.code,b.created_by,b.created_at,b.version,b.customer_snapshot,b.note into doc_code,actor,at_time,v,party,note_text
          from bookings b where b.id=source and b.status='OPEN';
        if not found then return new; end if;
        select coalesce(jsonb_agg(jsonb_build_object('sku',sku_snapshot,'name',name_snapshot,'unit',unit_snapshot,'quantity',quantity::text,
          'unitPrice',unit_price_vnd::text,'discount','0','amount',(quantity*unit_price_vnd)::text) order by position,id),'[]'),
          coalesce(sum(quantity*unit_price_vnd),0) into line_rows,total from booking_lines where booking_id=source;
        select coalesce(sum(amount_vnd),0) into paid from cashbook_cash_entries where booking_id=source;
        totals:=jsonb_build_array(jsonb_build_object('label','Tổng cộng','amount',total::text),
          jsonb_build_object('label','Đã cọc','amount',paid::text),
          jsonb_build_object('label','Còn phải trả','amount',greatest(total-paid,0)::text));
      elsif tg_table_name='delivery_invoices' or tg_table_name='shipments' then
        if tg_table_name='delivery_invoices' then
          k:='DELIVERY_INVOICE';
          select i.code,i.created_by,i.created_at,i.total_vnd,i.goods_vnd,i.shipping_vnd,i.cod_vnd,i.id,
            jsonb_build_object('name',i.customer_name,'phone',s.phone,'address',s.address) as recipient into row_data
            from delivery_invoices i left join shipments s on s.invoice_id=i.id where i.id=source;
        else
          k:='SHIPMENT';
          select s.code,i.created_by,s.created_at,i.total_vnd,i.goods_vnd,i.shipping_vnd,i.cod_vnd,i.id,
            jsonb_build_object('name',s.recipient,'phone',s.phone,'address',s.address) as recipient into row_data
            from shipments s join delivery_invoices i on i.id=s.invoice_id where s.id=source;
        end if;
        doc_code:=row_data.code; actor:=row_data.created_by; at_time:=row_data.created_at;
        total:=row_data.total_vnd; outstanding:=row_data.cod_vnd; party:=row_data.recipient;
        select coalesce(jsonb_agg(jsonb_build_object('sku',sku,'name',name,'unit',unit_name,'quantity',quantity::text,
          'unitPrice',unit_price_vnd::text,'discount','0','amount',(quantity*unit_price_vnd)::text) order by sku,unit_name,id),'[]')
          into line_rows from delivery_invoice_lines where invoice_id=row_data.id;
        totals:=jsonb_build_array(jsonb_build_object('label','Tổng tiền hàng','amount',row_data.goods_vnd::text),
          jsonb_build_object('label','Phí giao hàng','amount',row_data.shipping_vnd::text),
          jsonb_build_object('label','Tổng cộng','amount',total::text),
          jsonb_build_object('label','Đã trả','amount',(total-outstanding)::text),
          jsonb_build_object('label','Còn phải trả (COD)','amount',outstanding::text));
      elsif tg_table_name='stocktakes' then
        k:='STOCKTAKE';
        select code,coalesce(finalized_by,created_by),finalized_at,version,note into doc_code,actor,at_time,v,note_text
          from stocktakes where id=source and status='BALANCED';
        if not found then return new; end if;
        select coalesce(jsonb_agg(jsonb_build_object('sku',sku_snapshot,'name',name_snapshot,'unit',unit_snapshot,
          'quantity',actual_quantity::text,'before',quantity_before::text,'delta',(actual_quantity-quantity_before)::text)
          order by position,id),'[]') into line_rows from stocktake_lines where stocktake_id=source;
      elsif tg_table_name='cashbook_cash_entries' then
        select case when e.amount_vnd>0 then 'CASH_RECEIPT' else 'CASH_PAYMENT' end,
          e.code,e.created_by,e.posted_at,abs(e.amount_vnd),jsonb_build_object('name',e.counterparty),
          concat(coalesce(e.note,''),' · Quỹ: ',coalesce(e.account_name_snapshot,a.name)) into k,doc_code,actor,at_time,total,party,note_text
          from cashbook_cash_entries e join cashbook_cash_accounts a on a.id=e.account_id where e.id=source;
        totals:=jsonb_build_array(jsonb_build_object('label','Số tiền','amount',total::text));
      else return new; end if;
      if doc_code is null or (jsonb_array_length(line_rows)=0 and k not in ('CASH_RECEIPT','CASH_PAYMENT')) then return new; end if;
      select jsonb_build_object('name',name,'phone',phone,'addressLine',address_line,'provinceCode',province_code,
        'wardCode',ward_code,'logoAssetId',logo_asset_id),logo_asset_id into brand,logo from store_profile limit 1;
      if k in ('POS_INVOICE','DELIVERY_INVOICE') and outstanding>0 and outstanding<=9999999999999 then
        select jsonb_build_object('bankCode',bank_code,'account',bank_number,'holder',holder,'amount',outstanding::text)
          into bank from cashbook_cash_accounts where kind='BANK' and active and is_default
          and bank_number ~ '^[0-9]{4,19}$' and bank_code is not null and holder is not null;
      end if;
      insert into print_documents(kind,source_id,source_version,format,snapshot,brand_logo_asset_id)
        select k,source,v,f,jsonb_build_object('schemaVersion',1,'code',doc_code,'at',at_time,'actor',
          (select display_name from users where id=actor),'party',party,'note',coalesce(note_text,''),
          'brand',brand,'lines',line_rows,'totals',totals,'bank',bank),logo
        from unnest(case when k in ('POS_INVOICE','DELIVERY_INVOICE','SALES_RETURN') then array['A4','K80'] else array['A4'] end) f
        on conflict(kind,source_id,source_version,format) do nothing;
      return new;
    end $$;
    create constraint trigger capture_pos_print after insert on sales_pos_invoices deferrable initially deferred
      for each row execute function capture_print_document();
    create constraint trigger capture_sales_return_print after insert on sales_pos_returns deferrable initially deferred
      for each row execute function capture_print_document();
    create constraint trigger capture_booking_print after insert or update on bookings deferrable initially deferred
      for each row when(new.status='OPEN') execute function capture_print_document();
    create constraint trigger capture_delivery_invoice_print after insert on delivery_invoices deferrable initially deferred
      for each row execute function capture_print_document();
    create constraint trigger capture_shipment_print after insert on shipments deferrable initially deferred
      for each row execute function capture_print_document();
    create constraint trigger capture_stocktake_print after update on stocktakes deferrable initially deferred
      for each row when(old.status<>'BALANCED' and new.status='BALANCED') execute function capture_print_document();
    create constraint trigger capture_cash_print after insert on cashbook_cash_entries deferrable initially deferred
      for each row execute function capture_print_document();
  `.execute(db);
}
export async function down(db:Kysely<unknown>) {
  await sql`
    lock table print_documents in access exclusive mode;
    do $$ begin if exists(select 1 from print_documents) then
      raise exception 'Print snapshots exist; preserve the schema';
    end if; end $$;
    drop trigger capture_pos_print on sales_pos_invoices;
    drop trigger capture_sales_return_print on sales_pos_returns;
    drop trigger capture_booking_print on bookings;
    drop trigger capture_delivery_invoice_print on delivery_invoices;
    drop trigger capture_shipment_print on shipments;
    drop trigger capture_stocktake_print on stocktakes;
    drop trigger capture_cash_print on cashbook_cash_entries;
    drop function capture_print_document();
    drop trigger print_document_immutable on print_documents;
    drop function protect_print_document_snapshot();
    drop table print_documents;
  `.execute(db);
}

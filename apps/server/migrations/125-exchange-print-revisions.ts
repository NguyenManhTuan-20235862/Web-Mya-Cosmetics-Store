import {sql,type Kysely} from 'kysely';

// Amend the current capture function, not an older migration. Existing
// print_documents remain immutable; future captures record exchange context.
export async function up(db:Kysely<unknown>){
 await sql`
  do $$ declare original text; revised text; next_def text; begin
    select pg_get_functiondef('capture_print_snapshot(text,uuid)'::regprocedure) into strict original;
    execute format('comment on table sales_exchanges is %L',original);
    revised:=replace(original,$old$elsif k='SALES_RETURN' then$old$,$new$elsif k='SALES_RETURN' and exists(select 1 from quick_sales_returns where id=source) then
      select q.code,q.actor_id,q.posted_at,q.return_value_vnd,q.reason,q.warehouse_id
        into doc_code,actor,at_time,total,note_text,warehouse_id from quick_sales_returns q where q.id=source;
      party:=jsonb_build_object('name','Khách lẻ');
      select coalesce(jsonb_agg(jsonb_build_object('sku',sku,'name',name||case when sellable then '' else ' (Hỏng)' end,'unit',unit_name,'quantity',quantity::text,
        'unitPrice',unit_refund_vnd::text,'discount','0','amount',net_vnd::text) order by sku,unit_name,id),'[]') into line_rows
        from quick_sales_return_lines where return_id=source;
      select coalesce(-sum(amount_vnd),0) into paid from cashbook_cash_entries where quick_return_id=source;
      totals:=jsonb_build_array(jsonb_build_object('label','Tổng trả nhanh','amount',total::text),
        jsonb_build_object('label','Đã hoàn tiền','amount',paid::text));
    elsif k='SALES_RETURN' then$new$);
    if revised=original then raise exception 'Quick return print branch mismatch';end if;
    next_def:=replace(revised,$old$if doc_code is null or (jsonb_array_length(line_rows)=0$old$,$new$
      if k='POS_INVOICE' and exists(select 1 from sales_exchanges where new_invoice_id=source) then
        select x.credit_vnd,coalesce(p.code,d.code) into reduction,payment_code from sales_exchanges x
          left join sales_pos_returns p on p.id=x.pos_return_id left join delivery_sales_returns d on d.id=x.delivery_return_id where x.new_invoice_id=source;
        totals:=(select jsonb_agg(case when t->>'label'='Đã thu' then jsonb_set(t,'{amount}',to_jsonb((paid-reduction)::text)) else t end order by ord)
          from jsonb_array_elements(totals) with ordinality a(t,ord))||jsonb_build_array(jsonb_build_object('label','Bù từ đổi hàng','amount',reduction::text));
        note_text:=concat_ws(' · ',nullif(note_text,''),'Phiếu trả nguồn: '||payment_code);
      elsif k in ('SALES_RETURN','DELIVERY_SALES_RETURN') and exists(select 1 from sales_exchanges where pos_return_id=source or delivery_return_id=source) then
        select x.credit_vnd,i.code into reduction,payment_code from sales_exchanges x join sales_pos_invoices i on i.id=x.new_invoice_id
          where x.pos_return_id=source or x.delivery_return_id=source;
        totals:=totals||jsonb_build_array(jsonb_build_object('label','Bù hóa đơn mới','amount',reduction::text));
        note_text:=concat_ws(' · ',nullif(note_text,''),'Hóa đơn đổi: '||payment_code);
      end if;
      if k='SALES_RETURN' and exists(select 1 from sales_pos_return_lines where return_id=source and not sellable)
        or k='DELIVERY_SALES_RETURN' and exists(select 1 from delivery_sales_return_lines where return_id=source and not sellable) then
        note_text:=concat_ws(' · ',nullif(note_text,''),'Có hàng hỏng không nhập tồn bán');
      end if;
      if doc_code is null or (jsonb_array_length(line_rows)=0$new$);
    if next_def=revised then raise exception 'Exchange print branch mismatch';end if;
    execute next_def;
  end $$;
  create function capture_quick_return_print() returns trigger language plpgsql as $$ begin
    perform capture_print_snapshot('SALES_RETURN',new.id);return new;end $$;
  create constraint trigger capture_quick_return after insert on quick_sales_returns deferrable initially deferred for each row execute function capture_quick_return_print();
 `.execute(db);
}
export async function down(db:Kysely<unknown>){
 await sql`
  lock table quick_sales_returns,sales_exchanges in access exclusive mode;
  do $$ begin
    if exists(select 1 from quick_sales_returns) or exists(select 1 from sales_exchanges)
    then raise exception 'Exchange/quick return printed history exists; preserve it';end if;
    execute obj_description('sales_exchanges'::regclass,'pg_class');
  end $$;
  drop trigger capture_quick_return on quick_sales_returns;drop function capture_quick_return_print();
 `.execute(db);
}

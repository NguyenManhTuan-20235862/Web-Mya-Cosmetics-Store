import {sql,type Kysely} from 'kysely';

// This helper is called by the 135 settings migration, after creation of the singleton.
// The lock is a transaction-scoped row SHARE lock, so settings cannot change between
// the last guard and commit. A settings update only needs the singleton row, never a document.
const dated:Record<string,string[]>={
 sales_pos_invoices:['completed_at'],sales_pos_returns:['completed_at'],
 purchase_receipts:['completed_at','created_at'],purchase_returns:['completed_at','created_at'],
 stocktakes:['finalized_at','created_at'],cashbook_cash_entries:['posted_at'],cashbook_transfers:['posted_at'],
 customer_debt_receipts:['posted_at'],customer_debt_allocations:['posted_at'],customer_debt_adjustments:['posted_at'],
 customer_debt_receipt_reversals:['posted_at'],supplier_debt_operations:['posted_at'],
 sales_pos_receivables:['posted_at'],supplier_receipt_debt_entries:['posted_at'],supplier_purchase_return_debt_entries:['posted_at'],
 cashbook_deposit_allocations:['posted_at'],cashbook_delivery_deposit_allocations:['posted_at'],
 delivery_invoices:['created_at'],shipments:['created_at'],shipment_events:['at'],
 shipment_returns:['received_at'],delivery_cod_batches:['posted_at'],delivery_carrier_shortfalls:['posted_at'],
 delivery_invoice_payments:['posted_at'],delivery_sales_returns:['posted_at'],
 quick_sales_returns:['posted_at'],sales_exchanges:['posted_at'],stock_movements:['occurred_at'],
};
// Parent records are dated even where their line/metadata tables have no transaction timestamp.
const linked:Record<string,[string,string,string,string]>={
 purchase_receipt_lines:['receipt_id','purchase_receipts','id','coalesce(completed_at,created_at)'],
 purchase_return_lines:['return_id','purchase_returns','id','coalesce(completed_at,created_at)'],
 stocktake_lines:['stocktake_id','stocktakes','id','coalesce(finalized_at,created_at)'],
 sales_pos_invoice_lines:['invoice_id','sales_pos_invoices','id','completed_at'],
 sales_pos_return_lines:['return_id','sales_pos_returns','id','completed_at'],
 sales_pos_return_postings:['return_id','sales_pos_returns','id','completed_at'],
 delivery_invoice_lines:['invoice_id','delivery_invoices','id','created_at'],
 delivery_sales_return_lines:['return_id','delivery_sales_returns','id','posted_at'],
 quick_sales_return_lines:['return_id','quick_sales_returns','id','posted_at'],
 shipment_return_items:['shipment_id','shipment_returns','shipment_id','received_at'],
 delivery_cod_allocations:['batch_id','delivery_cod_batches','id','posted_at'],
 cashbook_voucher_accounting:['voucher_id','cashbook_cash_entries','id','posted_at'],
 sales_exchange_credit_sources:['exchange_id','sales_exchanges','id','posted_at'],
};
export async function up(db:Kysely<unknown>){
 await sql`
 CREATE FUNCTION assert_period_open(at_time timestamptz) RETURNS void LANGUAGE plpgsql AS $$
 DECLARE cfg record;
 BEGIN
   SELECT enabled,lock_date INTO STRICT cfg FROM period_lock_settings WHERE id=true FOR SHARE;
   IF cfg.enabled AND (at_time IS NULL OR (at_time AT TIME ZONE 'Asia/Ho_Chi_Minh')::date < cfg.lock_date) THEN
     RAISE EXCEPTION 'PERIOD_LOCKED' USING ERRCODE='P1783';
   END IF;
 END $$;
 CREATE FUNCTION period_doc_time(doc jsonb,first_key text,second_key text DEFAULT NULL) RETURNS timestamptz LANGUAGE sql STABLE AS $$
   SELECT coalesce((doc->>first_key)::timestamptz,(doc->>second_key)::timestamptz)
 $$;
 CREATE FUNCTION period_date_guard() RETURNS trigger LANGUAGE plpgsql AS $$
 DECLARE first_key text:=TG_ARGV[0]; second_key text:=TG_ARGV[1]; source_time timestamptz; return_offset numeric;
 BEGIN
   -- Delivery status and derived COD remaining balance may change as a separate,
   -- current-day delivery/return event. These are not edits to the original sale.
   IF TG_OP='UPDATE' AND TG_TABLE_NAME='shipments' AND
     (to_jsonb(NEW)-ARRAY['state','version','picked_up_at'])=(to_jsonb(OLD)-ARRAY['state','version','picked_up_at']) AND
     to_jsonb(NEW)->>'state'<>'CANCELLED' AND to_jsonb(NEW)->>'state' IS DISTINCT FROM to_jsonb(OLD)->>'state' THEN
       PERFORM assert_period_open(clock_timestamp()); RETURN NEW;
   END IF;
   IF TG_OP='UPDATE' AND TG_TABLE_NAME='delivery_invoices' AND
     (to_jsonb(NEW)-ARRAY['status','cod_vnd','seller_id'])=(to_jsonb(OLD)-ARRAY['status','cod_vnd','seller_id']) AND
     to_jsonb(NEW)->>'status'<>'CANCELLED' AND (to_jsonb(NEW)->>'cod_vnd')::numeric<=(to_jsonb(OLD)->>'cod_vnd')::numeric THEN
       -- COD is a mutable *remaining* obligation, not the original invoice value.
       -- A reduction of locked historical COD requires the new return row from this transaction.
       IF (to_jsonb(NEW)->>'cod_vnd')::numeric < (to_jsonb(OLD)->>'cod_vnd')::numeric THEN
         SELECT coalesce(sum(r.debt_offset_vnd),0) INTO return_offset
         FROM delivery_sales_returns r JOIN shipments s ON s.id=r.shipment_id
         WHERE s.invoice_id=(to_jsonb(OLD)->>'id')::uuid AND r.xmin=pg_current_xact_id()::xid;
         IF return_offset<>(to_jsonb(OLD)->>'cod_vnd')::numeric-(to_jsonb(NEW)->>'cod_vnd')::numeric THEN
           PERFORM assert_period_open(period_doc_time(to_jsonb(OLD),first_key,second_key));
         END IF;
       END IF;
       PERFORM assert_period_open(clock_timestamp()); RETURN NEW;
   END IF;
   -- DEC-178-006: a draft never touched stock, money or debt, so abandoning an old one is
   -- a current-day action. Only DRAFT->CANCELLED with its bookkeeping columns qualifies.
   IF TG_OP='UPDATE' AND TG_TABLE_NAME IN ('purchase_receipts','purchase_returns','stocktakes') AND
     to_jsonb(OLD)->>'status'='DRAFT' AND to_jsonb(NEW)->>'status'='CANCELLED' AND
     (to_jsonb(NEW)-ARRAY['status','version','cancel_reason','updated_at','finalized_at','finalized_by','final_operation_id','final_input_hash'])=
     (to_jsonb(OLD)-ARRAY['status','version','cancel_reason','updated_at','finalized_at','finalized_by','final_operation_id','final_input_hash']) THEN
       PERFORM assert_period_open(clock_timestamp()); RETURN NEW;
   END IF;
   IF TG_OP<>'INSERT' THEN PERFORM assert_period_open(period_doc_time(to_jsonb(OLD),first_key,second_key)); END IF;
   IF TG_OP<>'DELETE' THEN
     PERFORM assert_period_open(period_doc_time(to_jsonb(NEW),first_key,second_key));
     -- A reversal is a cancellation of the original; a separate current-day
     -- refund (DEPOSIT_REFUND, POS/DELIVERY return etc.) is NOT a reversal.
     IF TG_TABLE_NAME='cashbook_cash_entries' AND to_jsonb(NEW)->>'reverses_id' IS NOT NULL THEN
       SELECT posted_at INTO source_time FROM cashbook_cash_entries WHERE id=(to_jsonb(NEW)->>'reverses_id')::uuid;
       PERFORM assert_period_open(source_time);
     ELSIF TG_TABLE_NAME='supplier_debt_operations' AND to_jsonb(NEW)->>'reverses_id' IS NOT NULL THEN
       SELECT posted_at INTO source_time FROM supplier_debt_operations WHERE id=(to_jsonb(NEW)->>'reverses_id')::uuid;
       PERFORM assert_period_open(source_time);
     ELSIF TG_TABLE_NAME='customer_debt_receipt_reversals' THEN
       SELECT posted_at INTO source_time FROM customer_debt_receipts WHERE id=(to_jsonb(NEW)->>'receipt_id')::uuid;
       PERFORM assert_period_open(source_time);
     END IF;
     RETURN NEW;
   END IF;
   RETURN OLD;
 END $$;
 CREATE FUNCTION period_parent_guard() RETURNS trigger LANGUAGE plpgsql AS $$
 DECLARE source_time timestamptz; source_id uuid;
 BEGIN
   IF TG_OP<>'INSERT' THEN
     source_id:=(to_jsonb(OLD)->>TG_ARGV[0])::uuid;
     EXECUTE format('select %s from %I where %I=$1',TG_ARGV[3],TG_ARGV[1],TG_ARGV[2]) INTO source_time USING source_id;
     PERFORM assert_period_open(source_time);
   END IF;
   IF TG_OP='DELETE' THEN RETURN OLD; END IF;
   source_id:=(to_jsonb(NEW)->>TG_ARGV[0])::uuid;
   EXECUTE format('select %s from %I where %I=$1',TG_ARGV[3],TG_ARGV[1],TG_ARGV[2]) INTO source_time USING source_id;
   PERFORM assert_period_open(source_time);
   RETURN NEW;
 END $$;
 CREATE FUNCTION period_metadata_guard() RETURNS trigger LANGUAGE plpgsql AS $$
 DECLARE doc jsonb; source_id uuid; source_time timestamptz;
 BEGIN
   -- The metadata source is immutable, and the existing command locks the real source row.
   IF TG_OP='UPDATE' AND (NEW.document_id<>OLD.document_id OR NEW.directory<>OLD.directory) THEN
     RAISE EXCEPTION 'PERIOD_METADATA_SOURCE_CHANGED' USING ERRCODE='P1783';
   END IF;
   IF TG_OP='DELETE' THEN doc:=to_jsonb(OLD); ELSE doc:=to_jsonb(NEW); END IF;
   source_id:=(doc->>'document_id')::uuid;
   CASE doc->>'directory'
   WHEN 'INVOICE' THEN SELECT min(at) INTO source_time FROM (
     SELECT completed_at AS at FROM sales_pos_invoices WHERE id=source_id
     UNION ALL SELECT created_at FROM delivery_invoices WHERE id=source_id) src;
   WHEN 'RETURN' THEN SELECT min(at) INTO source_time FROM (
     SELECT completed_at AS at FROM sales_pos_returns WHERE id=source_id
     UNION ALL SELECT posted_at FROM delivery_sales_returns WHERE id=source_id
     UNION ALL SELECT posted_at FROM quick_sales_returns WHERE id=source_id) src;
   WHEN 'SHIPMENT' THEN SELECT created_at INTO source_time FROM shipments WHERE id=source_id;
   WHEN 'CASHBOOK' THEN SELECT posted_at INTO source_time FROM cashbook_cash_entries WHERE id=source_id;
   END CASE;
   PERFORM assert_period_open(source_time);
   IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
 END $$;
 `.execute(db);
 for(const [table,keys] of Object.entries(dated)){
  await sql`create trigger aa_period_lock before insert or update or delete on ${sql.table(table)}
   for each row execute function period_date_guard(${sql.lit(keys[0]!)},${sql.lit(keys[1]??'')})`.execute(db);
 }
 for(const [table,args] of Object.entries(linked)){
  await sql`create trigger aa_period_lock before insert or update or delete on ${sql.table(table)}
   for each row execute function period_parent_guard(${sql.join(args.map(a=>sql.lit(a)))})`.execute(db);
 }
 await sql`create trigger aa_period_lock before insert or update or delete on sales_document_metadata
  for each row execute function period_metadata_guard()`.execute(db);
}
export async function down(db:Kysely<unknown>){
 for(const table of [...Object.keys(dated),...Object.keys(linked),'sales_document_metadata'])
  await sql`drop trigger aa_period_lock on ${sql.table(table)}`.execute(db);
 await sql`drop function period_metadata_guard(),period_parent_guard(),period_date_guard(),period_doc_time(jsonb,text,text),assert_period_open(timestamptz)`.execute(db);
}

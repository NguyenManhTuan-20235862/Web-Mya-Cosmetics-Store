import {sql,type Kysely} from 'kysely';

// Customer debt filtering joins each customer to its historical invoice/adjustment
// sources. Creator filtering uses the same descending page order as the directories.
export async function up(db:Kysely<unknown>){
  await sql`
    create index delivery_invoices_customer_time on delivery_invoices(customer_id,created_at,id);
    create index customer_debt_adjustments_customer_time on customer_debt_adjustments(customer_id,posted_at,id);
    create index cashbook_entries_creator_time on cashbook_cash_entries(created_by,posted_at desc,id desc);
    create index customers_creator_time on customers(created_by,created_at desc,id desc);
  `.execute(db);
}
export async function down(db:Kysely<unknown>){
  await sql`
    drop index customers_creator_time;
    drop index cashbook_entries_creator_time;
    drop index customer_debt_adjustments_customer_time;
    drop index delivery_invoices_customer_time;
  `.execute(db);
}

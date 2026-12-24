import {sql,type Kysely} from 'kysely';

// FK 086 did not create a referencing-side index. A valid 31-day sales report
// on 40k synthetic invoices performed 3,452 sequential scans of the cashbook,
// even with no delivery returns. Index only actual refund-source rows.
export async function up(db:Kysely<unknown>){
  await sql`create index cashbook_delivery_return_entries on cashbook_cash_entries(delivery_sales_return_id)
    where delivery_sales_return_id is not null`.execute(db);
}
export async function down(db:Kysely<unknown>){
  await sql`drop index cashbook_delivery_return_entries`.execute(db);
}

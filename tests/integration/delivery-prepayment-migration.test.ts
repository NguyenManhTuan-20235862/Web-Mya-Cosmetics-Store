import {down as exchangePrintDown} from '../../apps/server/migrations/125-exchange-print-revisions.js';
import {down as quickDown} from '../../apps/server/migrations/124-quick-sales-returns.js';
import {down as exchangeDown} from '../../apps/server/migrations/123-sales-exchanges.js';
import {randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {up,down} from '../../apps/server/migrations/089-delivery-prepayments.js';

const schema='delivery_prepaid_migration_'+randomUUID().replaceAll('-','');
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated test DB');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
},60000);
afterAll(async()=>{await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
it('preserves the preceding constraint and extends/restores refund source view on the full migration stack',async()=>{
  await db.transaction().execute(async trx=>{await exchangePrintDown(trx);await quickDown(trx);await exchangeDown(trx);await down(trx);});
  const {rows:[exists]}=await sql<{present:boolean}>`select to_regclass('delivery_refund_sources') is not null as present`.execute(db);
  if(!exists!.present)await sql`create view delivery_refund_sources as select s.id as shipment_id,e.id as receipt_id,e.account_id,e.amount_vnd,'COD'::text as source_kind
    from shipments s cross join cashbook_cash_entries e where false`.execute(db);
  const proof=async()=> (await sql<{def:string}>`select pg_get_viewdef('delivery_refund_sources'::regclass,true) as def`.execute(db)).rows[0]!.def;
  const constraint=async()=> (await sql<{def:string}>`select pg_get_expr(conbin,conrelid) as def from pg_constraint
    where conrelid='cashbook_cash_entries'::regclass and conname='cashbook_cash_entries_source'`.execute(db)).rows[0]!.def;
  const before=await proof(),base=await constraint();
  await db.transaction().execute(trx=>up(trx));expect(await proof()).toContain('PREPAYMENT');expect(await constraint()).toContain('delivery_invoice_payment_id');
  await db.transaction().execute(trx=>down(trx));expect(await proof()).toBe(before);expect(await constraint()).toBe(base);
});

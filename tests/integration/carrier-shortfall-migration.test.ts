import {down as exchangePrintDown} from '../../apps/server/migrations/125-exchange-print-revisions.js';
import {down as quickDown} from '../../apps/server/migrations/124-quick-sales-returns.js';
import {down as exchangeDown} from '../../apps/server/migrations/123-sales-exchanges.js';
import {randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it} from 'vitest';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {up,down} from '../../apps/server/migrations/092-carrier-shortfalls.js';
import {up as refundsUp,down as refundsDown} from '../../apps/server/migrations/093-carrier-debt-refunds.js';
import {vietQrBankCodesV1} from '../../apps/server/src/modules/documents/vietqr.js';
import {down as notesDown} from '../../apps/server/migrations/107-invoice-line-notes.js';
const schema='carrier_shortfall_'+randomUUID().replaceAll('-','');
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
beforeAll(async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated test DB');
 root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);db=makeDb(url.href);await migrate(db,schema);
},60000);
afterAll(async()=>{await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
it('restores the exact prior print capture definition on empty carrier shortfall migration rollback',async()=>{
 const definition=async()=> (await sql<{source:string}>`select pg_get_functiondef('capture_print_snapshot(text,uuid)'::regprocedure) source`.execute(db)).rows[0]!.source;
 const guard=async()=> (await sql<{source:string}>`select pg_get_functiondef('guard_delivery_disbursement()'::regprocedure) source`.execute(db)).rows[0]!.source;
 // 125, 124, 123, then 107 extend the same print and refund stack; unwind in the real reverse order.
 await db.transaction().execute(async trx=>{await exchangePrintDown(trx);await quickDown(trx);await exchangeDown(trx);});
 await db.transaction().execute(notesDown);
 const latest=await definition(),latestGuard=await guard();expect(latestGuard).toContain('delivery_refund_origins');expect(latest).not.toContain('Nợ hãng');
 await db.transaction().execute(refundsDown);expect(await guard()).not.toContain('delivery_refund_origins');
 await db.transaction().execute(refundsUp);expect(await definition()).toBe(latest);expect(await guard()).toBe(latestGuard);
 await db.transaction().execute(refundsDown);
 const installed=await definition();expect(installed).toContain('delivery_carrier_shortfalls');
 expect(installed).toContain("bank_code in ("+vietQrBankCodesV1.map(code=>"'"+code+"'").join(',')+")");
 await db.transaction().execute(down);const before=await definition();expect(before).not.toContain('delivery_carrier_shortfalls');
 await db.transaction().execute(up);expect(await definition()).toBe(installed);
 await db.transaction().execute(down);expect(await definition()).toBe(before);
});

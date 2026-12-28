import { randomUUID } from 'node:crypto';
import { expect,it } from 'vitest';
import { makeDb,sql } from '../../apps/server/src/platform/db.js';
import { migrations } from '../../apps/server/src/platform/migrations.js';
import { up as accountsUp,down as accountsDown } from '../../apps/server/migrations/049-cashbook-accounts.js';
import { up as vouchersUp,down as vouchersDown } from '../../apps/server/migrations/050-cashbook-vouchers.js';
import { up as depositsUp,down as depositsDown } from '../../apps/server/migrations/051-cashbook-booking-deposits.js';

it('applies and rolls back the additive cashbook schema without rewriting legacy POS or receipt entries',async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test')) throw Error('Only isolated test database');
  const root=makeDb(url.href);
  const schema='cashmig_'+randomUUID().replaceAll('-','');
  url.searchParams.set('options','-csearch_path='+schema);
  const db=makeDb(url.href);
  type Db=Parameters<typeof accountsUp>[0];
  try{
    await root.schema.createSchema(schema).execute();
    const names=Object.keys(migrations).sort() as (keyof typeof migrations)[];
    for(const name of names.filter(n=>n<'049_cashbook_accounts')) await db.transaction().execute(trx=>migrations[name].up(trx as unknown as Db));
    const u=(await db.insertInto('users').values({issuer:'legacy',subject:'fixture',display_name:'Fixture',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
    const w=(await db.insertInto('warehouses').values({code:'LEGACY-FIXTURE',name:'Kho fixture'}).returning('id').executeTakeFirstOrThrow()).id;
    const account=(await sql<{id:string}>`insert into cashbook_cash_accounts(warehouse_id,name) values (${w},'Quỹ cũ') returning id`.execute(db)).rows[0]!.id;
    const invoice=(await sql<{id:string}>`insert into sales_pos_invoices(warehouse_id,cash_account_id,created_by,request_id,input_hash,code,total_vnd,completed_at)
      values (${w},${account},${u},${randomUUID()},'fixture','HD-FIXTURE',555,now()) returning id`.execute(db)).rows[0]!.id;
    const legacy=(await db.insertInto('purchase_receipts').values({warehouse_id:w,created_by:u,code:'PN-FIXTURE',status:'COMPLETED',
      supplier_name:'Fixture',note:'',completed_at:new Date()}).returning('id').executeTakeFirstOrThrow()).id;
    await sql`insert into cashbook_cash_entries(account_id,code,amount_vnd,invoice_id,purchase_receipt_id,created_by,posted_at)
      values (${account},'PT-FIXTURE',555,${invoice},null,${u},now()),(${account},'PC-FIXTURE',-111,null,${legacy},${u},now())`.execute(db);
    const read=async()=> (await sql`select id,code,amount_vnd::text,invoice_id,purchase_receipt_id,account_id,created_by,posted_at
      from cashbook_cash_entries order by code`.execute(db)).rows;
    const before=await read();
    for(const up of [accountsUp,vouchersUp,depositsUp]) await db.transaction().execute(trx=>up(trx as unknown as Db));
    expect(await read()).toEqual(before);
    for(const down of [depositsDown,vouchersDown,accountsDown]) await db.transaction().execute(trx=>down(trx as unknown as Db));
    expect(await read()).toEqual(before);
    for(const up of [accountsUp,vouchersUp,depositsUp]) await db.transaction().execute(trx=>up(trx as unknown as Db));
    await sql`insert into cashbook_cash_entries(account_id,code,amount_vnd,created_by,posted_at,entry_kind,account_name_snapshot,note,counterparty)
      values (${account},'PT-NEW',100,${u},now(),'MANUAL','Quỹ cũ','Chỉ thử','Fixture')`.execute(db);
    await db.transaction().execute(trx=>depositsDown(trx as unknown as Db));
    await expect(db.transaction().execute(trx=>vouchersDown(trx as unknown as Db))).rejects.toThrow('Cashbook workflow data exists');
  }finally{
    await db.destroy();try{await root.schema.dropSchema(schema).ifExists().cascade().execute();}finally{await root.destroy();}
  }
},60000);

it('177 accounting migration snapshots classified defaults and leaves all existing cash rows unchanged',async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);
 if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated test database');
 const root=makeDb(url.href),schema='cash177mig_'+randomUUID().replaceAll('-','');
 url.searchParams.set('options','-csearch_path='+schema);
 const db=makeDb(url.href);
 type Db=Parameters<typeof accountsUp>[0];
 try{
  await root.schema.createSchema(schema).execute();
  const names=Object.keys(migrations).sort() as (keyof typeof migrations)[];
  for(const name of names.filter(n=>n<'132_'))await db.transaction().execute(trx=>migrations[name].up(trx as unknown as Db));
  const user=(await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Fixture',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
  const warehouse=(await db.insertInto('warehouses').values({code:'MIG177',name:'Kho mẫu'}).returning('id').executeTakeFirstOrThrow()).id;
  const cash=(await sql<{id:string}>`insert into cashbook_cash_accounts(warehouse_id,name) values (${warehouse},'Quỹ mẫu') returning id`.execute(db)).rows[0]!.id;
  for(const [code,category] of [['PT-FIX-1','OTHER_RECEIPT'],['PT-FIX-2','CAPITAL_IN'],['PT-FIX-3',null]]){
   await sql`insert into cashbook_cash_entries(account_id,code,amount_vnd,created_by,posted_at,entry_kind,account_name_snapshot,note,counterparty,category_id)
    values(${cash},${code},100,${user},now(),'MANUAL','Quỹ mẫu','Chỉ mẫu','Người mẫu',${category})`.execute(db);
  }
  const read=async()=>(await sql`select to_jsonb(e)-'other_party_id' as row from cashbook_cash_entries e order by code`.execute(db)).rows;
  const before=await read();
  for(const name of names.filter(n=>n.startsWith('132_')||n.startsWith('133_')))await db.transaction().execute(trx=>migrations[name].up(trx as unknown as Db));
  expect(await read()).toEqual(before);
  expect((await sql`select e.code,a.accounted,a.version from cashbook_cash_entries e join cashbook_voucher_accounting a on a.voucher_id=e.id order by e.code`.execute(db)).rows).toEqual([
   {code:'PT-FIX-1',accounted:true,version:1},{code:'PT-FIX-2',accounted:false,version:1},{code:'PT-FIX-3',accounted:false,version:1}
  ]);
 }finally{
  await db.destroy();try{await root.schema.dropSchema(schema).ifExists().cascade().execute();}finally{await root.destroy();}
 }
},60000);

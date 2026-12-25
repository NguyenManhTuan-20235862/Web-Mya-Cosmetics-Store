import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {expect,it} from 'vitest';
import {makeDb,sql} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';

const stateSql=readFileSync(resolve('infra/trial/reset-state.sql'),'utf8');

it('reset state follows trial setup; seeded names are accented Vietnamese',async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL!);
 if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('isolated test database required');
 const root=makeDb(url.href),name='mya_trialreset_'+randomUUID().slice(0,8)+'_test';
 await sql`create database ${sql.id(name)} template template0`.execute(root);
 url.pathname='/'+name;
 const db=makeDb(url.href);
 const state=async()=>(await sql.raw<{state:string}>(stateSql).execute(db)).rows[0]!.state;
 const seed=()=>spawnSync(process.execPath,['--import','tsx','src/bootstrap/seed-trial.ts'],{cwd:resolve('apps/server'),encoding:'utf8',windowsHide:true,
  env:{...process.env,NODE_ENV:'test',TRIAL_MODE:'1',DATABASE_URL:url.href,OIDC_ISSUER:'https://id.invalid',OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_BUCKET:'fixture',
   TRIAL_ADMIN_SUBJECT:randomUUID(),TRIAL_STAFF_SUBJECT:randomUUID(),TRIAL_DELIVERY_SUBJECT:randomUUID()}});
 try{
  expect(await state()).toBe(name+':EMPTY');
  await migrate(db);
  expect(await state()).toBe(name+':EMPTY');
  const {id}=await db.insertInto('warehouses').values({code:'REAL',name:'Unmarked'}).returning('id').executeTakeFirstOrThrow();
  expect(await state()).toBe(name+':DATA');
  expect(seed().status).not.toBe(0);
  await db.deleteFrom('warehouses').where('id','=',id).execute();

  const seeded=seed();expect(seeded.status,seeded.stderr).toBe(0);
  expect(await state()).toBe(name+':READY');
  expect((await db.selectFrom('products').select('name').orderBy('sku').execute()).map(p=>p.name)).toHaveLength(40);
  expect((await db.selectFrom('customers').select('name').orderBy('code').execute()).map(c=>c.name)).toHaveLength(10);
  expect((await db.selectFrom('users').select('display_name').orderBy('role').execute()).map(u=>u.display_name)).toHaveLength(3);
  expect((await db.selectFrom('products').select('name').orderBy('sku').limit(3).execute()).map(p=>p.name)).toEqual(['Sữa rửa mặt','Kem dưỡng','Son môi']);
  expect((await db.selectFrom('users').select('display_name').orderBy('display_name').execute()).map(u=>u.display_name).sort()).toEqual(['Nhân viên giao hàng mẫu','Nhân viên mẫu','Quản trị mẫu'].sort());
  const balance=await sql<{bad:string}>`select count(*)::text as bad from stock_balances b where b.on_hand<>(select coalesce(sum(m.delta),0) from stock_movements m where m.product_id=b.product_id and m.warehouse_id=b.warehouse_id)`.execute(db);
  expect(balance.rows[0]!.bad).toBe('0');
  expect(seed().status).not.toBe(0);
  await sql`update trial_fixture_marker set state='SEEDING'`.execute(db);
  expect(await state()).toBe(name+':SEEDING');
  await sql`delete from trial_fixture_marker`.execute(db);
  expect(await state()).toBe(name+':DATA');
 }finally{
  await db.destroy();
  await sql`drop database if exists ${sql.id(name)}`.execute(root);
  await root.destroy();
 }
},60000);

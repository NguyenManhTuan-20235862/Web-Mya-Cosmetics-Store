import {randomUUID} from 'node:crypto';
import {expect,it,vi} from 'vitest';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {fetchExportEvents,type ExportEventEnv} from '../../apps/server/src/modules/identity/export-events.js';
import {checkExportRate} from '../../apps/server/src/modules/identity/export-security.js';

// Opt-in native evidence: exactly five wrong passwords submitted via browser in
// a dedicated disposable realm; provide the subject (not any end-user password).
it('178.4 native Keycloak LOGIN_ERROR events drive PostgreSQL lock and expiry without Store password handling',async()=>{
 const issuer=process.env.MYA_EXPORT_NATIVE_ISSUER!,subject=process.env.MYA_EXPORT_NATIVE_SUBJECT!;
 const client=process.env.MYA_EXPORT_NATIVE_CLIENT!,reader=process.env.MYA_EXPORT_NATIVE_READER!;
 if(!issuer||!subject||!client||!reader||!issuer.includes('/realms/mya-178-export-test'))throw Error('Use explicit disposable export fixture realm');
 const url=new URL(process.env.TEST_DATABASE_URL!);
 if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Use isolated loopback *_test DB');
 const env:ExportEventEnv={NODE_ENV:'test',OIDC_ISSUER:issuer,OIDC_CLIENT_ID:'fixture-web',
  EXPORT_REAUTH_CLIENT_ID:client,EXPORT_REAUTH_CLIENT_SECRET:process.env.MYA_EXPORT_NATIVE_CLIENT_SECRET!,
  EXPORT_EVENTS_CLIENT_ID:reader,EXPORT_EVENTS_CLIENT_SECRET:process.env.MYA_EXPORT_NATIVE_READER_SECRET!};
 const all=await fetchExportEvents(env,subject,Date.now()-86400000);
 const failures=all.filter(e=>e.kind==='failure').slice(-5);expect(failures).toHaveLength(5);
 expect(new Set(failures.map(e=>e.id)).size).toBe(5);
 const last=failures[4]!.time,root=makeDb(url.href),schema='stage178_native_export_'+randomUUID().replaceAll('-','');
 await root.schema.createSchema(schema).execute();
 url.searchParams.set('options','-csearch_path='+schema);const db=makeDb(url.href);
 try{
  await migrate(db,schema);
  const actor=(await db.insertInto('users').values({issuer,subject,display_name:'Native export fixture',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow()).id;
  await db.updateTable('export_security').set({enabled:true,version:2,enabled_at:new Date(failures[0]!.time)}).execute();
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(last+1));
  await expect(checkExportRate(db,env,actor)).rejects.toMatchObject({status:429,code:'EXPORT_REAUTH_LOCKED'});
  const row=await db.selectFrom('export_security_activity').selectAll().where('actor_id','=',actor).executeTakeFirstOrThrow();
  expect(row.locked_until?.getTime()).toBe(last+900_000);
  expect(await db.selectFrom('audit_logs').select('action').where('action','=','security.export_locked').execute()).toHaveLength(1);
  vi.setSystemTime(new Date(last+899_999));
  await expect(checkExportRate(db,env,actor)).rejects.toMatchObject({status:429,code:'EXPORT_REAUTH_LOCKED'});
  vi.setSystemTime(new Date(last+900_000));
  await expect(checkExportRate(db,env,actor)).resolves.toBeUndefined();
  expect((await db.selectFrom('export_security_activity').select('locked_until').where('actor_id','=',actor).executeTakeFirstOrThrow()).locked_until).toBeNull();
 }finally{
  vi.useRealTimers();await db.destroy();await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();
 }
},120000);


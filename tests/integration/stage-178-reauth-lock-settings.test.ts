import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {beforeAll,afterAll,it,expect} from 'vitest';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {vietnamToday} from '../../apps/server/src/modules/security/period-lock.js';
const sha=(x:string)=>createHash('sha256').update(x).digest('hex');
const schema='stage178_'+randomUUID().replaceAll('-','');
const origin='http://127.0.0.1:5173';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>,storage:Storage,app:Awaited<ReturnType<typeof createApp>>;
let admin:string,other:string,staff:string,adminId:string;
async function fixture(role:'ADMIN'|'STAFF'){
 const {id}=await db.insertInto('users').values({issuer:origin,subject:randomUUID(),display_name:'Fixture security',role}).returning('id').executeTakeFirstOrThrow();
 const token=randomBytes(32).toString('base64url');await db.insertInto('sessions').values({token_hash:sha(token),user_id:id,expires_at:new Date(Date.now()+60_000)}).execute();
 return {id,token};
}
beforeAll(async()=>{
 const u=new URL(process.env.TEST_DATABASE_URL!);if(u.hostname!=='127.0.0.1'||!u.pathname.endsWith('_test'))throw new Error('Only isolated test DB');
 root=makeDb(u.href);await root.schema.createSchema(schema).execute();u.searchParams.set('options','-csearch_path='+schema);db=makeDb(u.href);await migrate(db,schema);
 const env:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,sales,reports,stocktake',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:u.href,OIDC_ISSUER:origin,OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_REGION:'us-east-1',S3_BUCKET:'stage178-test',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
 storage=new Storage(env);app=await createApp(env,db,storage);await app.init();
 ({token:admin,id:adminId}=await fixture('ADMIN'));other=randomBytes(32).toString('base64url');await db.insertInto('sessions').values({token_hash:sha(other),user_id:adminId,expires_at:new Date(Date.now()+60_000)}).execute();staff=(await fixture('STAFF')).token;
},90000);
afterAll(async()=>{await app?.close();storage?.destroy();await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});
const lock=(session:string,method:'GET'|'PATCH',payload?:object,proof?:string,from=origin)=>app.inject({method,url:'/api/v1/settings/period-lock',headers:{cookie:'mya_session='+session,origin:from,...(proof?{'x-mya-reauth':proof}:{})},...(payload?{payload}:{})});
async function verified(purpose='security:lock',expires=Date.now()+90_000){
 const token=randomBytes(32).toString('base64url');await db.insertInto('reauth_flows').values({state_hash:sha(randomUUID()),token_hash:sha(token),session_hash:sha(admin),user_id:adminId,purpose,verifier:'',nonce:'',issued_at:new Date(),expires_at:new Date(expires),status:'VERIFIED'}).execute();return token;
}
it('Admin-only period lock CAS, no future date and failed updates preserve settings',async()=>{
 expect((await lock(admin,'GET')).json()).toEqual({enabled:false,lockDate:null,version:1});
 expect((await lock(staff,'GET')).statusCode).toBe(403);
 expect((await lock(admin,'PATCH',{enabled:true,lockDate:'9999-12-31',expectedVersion:1})).statusCode).toBe(422);
 expect((await lock(admin,'PATCH',{enabled:true,lockDate:'2026-12-01',expectedVersion:1},undefined,'https://wrong.invalid')).statusCode).toBe(403);
 expect((await lock(admin,'PATCH',{enabled:true,lockDate:'2026-12-01',expectedVersion:1})).json()).toMatchObject({enabled:true,version:2});
 expect((await lock(admin,'PATCH',{enabled:true,lockDate:'2026-12-02',expectedVersion:1})).statusCode).toBe(409);
 expect((await lock(admin,'PATCH',{enabled:false,lockDate:'2026-12-01',expectedVersion:2,reason:'Mẫu'})).statusCode).toBe(428);
 expect((await lock(admin,'GET')).json()).toEqual({enabled:true,lockDate:'2026-12-01',version:2});
 expect(vietnamToday(new Date('2026-11-30T17:00:00Z'))).toBe('2026-12-01');
});
it('verified grant cannot cross session, purpose, expiry, or be reused; exact audit recorded',async()=>{
 const patch={enabled:true,lockDate:'2026-11-30',expectedVersion:2,reason:'Mẫu kiểm chứng'};
 const proof=await verified();
 expect((await lock(other,'PATCH',patch,proof)).statusCode).toBe(428);
 expect((await lock(admin,'PATCH',patch,await verified('security:mfa'))).statusCode).toBe(428);
 expect((await lock(admin,'PATCH',patch,await verified('security:lock',Date.now()-1))).statusCode).toBe(428);
 expect((await lock(admin,'PATCH',patch,proof)).json()).toEqual({enabled:true,lockDate:'2026-11-30',version:3});
 expect((await lock(admin,'PATCH',{enabled:false,lockDate:'2026-11-30',expectedVersion:3,reason:'Mẫu'},proof)).statusCode).toBe(428);
 const audit=await db.selectFrom('audit_logs').select('details').where('action','=','security.period_lock_changed').orderBy('id').execute();
 expect(audit).toHaveLength(2);
 expect(audit.map(r=>r.details)).toContainEqual({before:{enabled:true,lockDate:'2026-12-01',version:2},after:{enabled:true,lockDate:'2026-11-30',version:3},reason:'Mẫu kiểm chứng'});
});

it('179.7 AC-SET-LOCK-07 missing reason and invalid reauth cannot alter configuration; valid disable audited, no permission change',async()=>{
 const before=(await lock(admin,'GET')).json(),permissions=await db.selectFrom('users').selectAll().orderBy('id').execute();
 const auditBefore=await db.selectFrom('audit_logs').select('id').where('action','=','security.period_lock_changed').execute();
 const patch={enabled:false,lockDate:before.lockDate,expectedVersion:before.version};
 const backdate={enabled:true,lockDate:'2026-11-29',expectedVersion:before.version};
 const missingBackdateReason=await lock(admin,'PATCH',backdate,await verified());expect(missingBackdateReason.statusCode).toBe(422);expect(missingBackdateReason.json().code).toBe('LOCK_REASON_REQUIRED');
 expect((await lock(admin,'PATCH',{...backdate,reason:'Mẫu'},randomUUID())).statusCode).toBe(428);
 const absent=await lock(admin,'PATCH',patch,await verified());expect(absent.statusCode).toBe(422);expect(absent.json().code).toBe('LOCK_REASON_REQUIRED');
 expect((await lock(admin,'PATCH',{...patch,reason:'Mẫu'},randomUUID())).statusCode).toBe(428);
 expect((await lock(admin,'GET')).json()).toEqual(before);
 expect(await db.selectFrom('audit_logs').select('id').where('action','=','security.period_lock_changed').execute()).toEqual(auditBefore);
 const good=await lock(admin,'PATCH',{...patch,reason:'Mẫu tắt khóa'},await verified());expect(good.statusCode).toBe(200);
 expect(good.json()).toEqual({...before,enabled:false,version:before.version+1});
 const audit=await db.selectFrom('audit_logs').select('details').where('action','=','security.period_lock_changed').execute();
 expect(audit.map(row=>row.details)).toContainEqual({before,after:good.json(),reason:'Mẫu tắt khóa'});
 expect(await db.selectFrom('users').selectAll().orderBy('id').execute()).toEqual(permissions);
 expect((await lock(staff,'GET')).statusCode).toBe(403);
});

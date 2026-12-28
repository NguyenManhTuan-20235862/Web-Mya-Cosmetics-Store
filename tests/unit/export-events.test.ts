import {expect,it,vi} from 'vitest';
import {fetchExportEvents,nextExportRate,type ExportEventEnv,type ExportEvent} from '../../apps/server/src/modules/identity/export-events.js';
import {exportPurposes} from '../../apps/server/src/modules/identity/export-security.js';

const env:ExportEventEnv={NODE_ENV:'test',OIDC_ISSUER:'http://127.0.0.1:58082/realms/export-fixture',OIDC_CLIENT_ID:'web',
 EXPORT_REAUTH_CLIENT_ID:'export-only',EXPORT_REAUTH_CLIENT_SECRET:'fixture-only',EXPORT_EVENTS_CLIENT_ID:'view-events',EXPORT_EVENTS_CLIENT_SECRET:'fixture-only-reader'};
const subject='subject-a',at=Date.parse('2026-12-29T01:00:00Z');
const native=(id:string,type='LOGIN_ERROR',error='invalid_user_credentials',clientId='export-only',userId=subject,time=at)=>({id,type,error,clientId,userId,time});
const config={eventsEnabled:true,enabledEventTypes:['LOGIN','LOGIN_ERROR'],eventsExpiration:2592000};
function provider(events:unknown[],options:object=config){
 const send=vi.fn<typeof fetch>();
 send.mockResolvedValueOnce(Response.json({access_token:'reader-fixture'})).mockResolvedValueOnce(Response.json(options)).mockResolvedValueOnce(Response.json(events));
 return send;
}
it('178.4 fetches least-privilege native Keycloak events; only dedicated wrong credentials and verified success count',async()=>{
 const send=provider([native('e1'),native('other-client','LOGIN_ERROR','invalid_user_credentials','web'),
  native('other-user','LOGIN_ERROR','invalid_user_credentials','export-only','subject-b'),native('cancel','LOGIN_ERROR','rejected_by_user'),
  native('unknown','LOGIN_ERROR','user_not_found'),native('old','LOGIN_ERROR','invalid_user_credentials','export-only',subject,at-1),
  native('ok','LOGIN','', 'export-only',subject,at+10)]);
 expect(await fetchExportEvents(env,subject,at,send)).toEqual([{id:'e1',time:at,kind:'failure'},{id:'ok',time:at+10,kind:'success'}]);
 const tokenBody=send.mock.calls[0]?.[1]?.body as URLSearchParams;
 expect(tokenBody.get('grant_type')).toBe('client_credentials');expect(tokenBody.get('scope')).toBe('kc-admin-api');
 const url=new URL(String(send.mock.calls[2]?.[0]));expect(url.searchParams.get('client')).toBe('export-only');
 expect(url.searchParams.get('user')).toBe(subject);expect(url.searchParams.getAll('type')).toEqual(['LOGIN','LOGIN_ERROR']);
 expect(url.searchParams.get('dateFrom')).toBe('2026-12-29');
 expect(send.mock.calls[2]?.[1]?.headers).toEqual({Authorization:'Bearer reader-fixture'});
 for(const malformed of [
  provider([], {...config,eventsEnabled:false}),
  provider([], {...config,enabledEventTypes:['LOGIN']}),
  provider(Array.from({length:501},(_,i)=>native('id'+i))),
  provider([{...native('id'),id:null}]),
 ])await expect(fetchExportEvents(env,subject,at,malformed)).rejects.toMatchObject({status:503,code:'EXPORT_EVENTS_UNAVAILABLE'});
 await expect(fetchExportEvents({...env,EXPORT_EVENTS_CLIENT_ID:'export-only'},subject,at,provider([]))).rejects.toMatchObject({status:503});
});
it('178.4 five consecutive native failures lock exactly 15 minutes; duplicate events and success during lock do not bypass',()=>{
 const fresh={lastTime:at,lastIds:[],failures:0,lockedUntil:null};
 const n=(i:number,kind:ExportEvent['kind']='failure'):ExportEvent=>({id:String(i),time:at+i,kind});
 let a=nextExportRate(fresh,[n(1),n(2),n(3),n(4)],at+4);
 expect(a.failures).toBe(4);expect(a.lockedUntil).toBeNull();
 a=nextExportRate(a,[n(4)],at+5);expect(a.failures).toBe(4);
 const reset=nextExportRate(a,[n(5,'success'),n(6)],at+6);expect(reset.failures).toBe(1);expect(reset.lockedUntil).toBeNull();
 const locked=nextExportRate(a,[n(5),n(6,'success'),n(7)],at+7);
 expect(locked.lockedUntil).toBe(at+5+900_000);expect(locked.failures).toBe(0);
 expect(nextExportRate(locked,[],at+5+899_999).lockedUntil).toBe(at+5+900_000);
 const expired=nextExportRate(locked,[],at+5+900_000);expect(expired.lockedUntil).toBeNull();expect(expired.failures).toBe(0);
 expect(nextExportRate(locked,[n(8)],at+900_006).failures).toBe(0); // event during previous lock is ignored
});
it('178.4 explicit export purpose allowlist includes source-based template and excludes blank templates or unrelated reads',()=>{
 expect(exportPurposes.size).toBe(16);
 expect(exportPurposes.has('export:POST:/api/v1/reports/snapshots/:id/export')).toBe(true);
 expect(exportPurposes.has('export:GET:/api/v1/purchase-return-sources/:id/template')).toBe(true);
 for(const path of ['/api/v1/receipt-import-template','/api/v1/customers/import-template','/api/v1/stocktake-template','/api/v1/settings/store-profile'])
  expect(exportPurposes.has('export:GET:'+path)).toBe(false);
});



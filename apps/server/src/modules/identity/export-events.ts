import type {Config} from '../../platform/config.js';
import {Problem} from '../../platform/problem.js';

export type ExportEventEnv=Pick<Config,'OIDC_ISSUER'|'NODE_ENV'|'OIDC_CLIENT_ID'> & {
 EXPORT_REAUTH_CLIENT_ID?:string|undefined;EXPORT_REAUTH_CLIENT_SECRET?:string|undefined;
 EXPORT_EVENTS_CLIENT_ID?:string|undefined;EXPORT_EVENTS_CLIENT_SECRET?:string|undefined;
};
export type ExportEvent={id:string;time:number;kind:'failure'|'success'};
const unavailable=()=>new Problem(503,'EXPORT_EVENTS_UNAVAILABLE','Không xác minh được lượt nhập sai mật khẩu từ Keycloak. Xuất file tạm thời bị chặn.');
export async function fetchExportEvents(env:ExportEventEnv,subject:string,since:number,send:typeof fetch=fetch):Promise<ExportEvent[]>{
 const issuer=new URL(env.OIDC_ISSUER),match=/^(.*)\/realms\/([\w.-]+)$/u.exec(issuer.pathname);
 const client=env.EXPORT_REAUTH_CLIENT_ID,reader=env.EXPORT_EVENTS_CLIENT_ID,secret=env.EXPORT_EVENTS_CLIENT_SECRET;
 if(!client||!env.EXPORT_REAUTH_CLIENT_SECRET||!reader||!secret||client===reader||client===env.OIDC_CLIENT_ID||reader===env.OIDC_CLIENT_ID||
  !match||issuer.search||issuer.hash||issuer.username||issuer.password||
  (issuer.protocol!=='https:'&&!(issuer.protocol==='http:'&&env.NODE_ENV!=='production'&&['localhost','127.0.0.1'].includes(issuer.hostname))))throw unavailable();
 const base=issuer.origin+match[1]+'/admin/realms/'+match[2],signal=AbortSignal.timeout(8000);
 const tokenResponse=await send(env.OIDC_ISSUER+'/protocol/openid-connect/token',{
  method:'POST',redirect:'error',signal,body:new URLSearchParams({grant_type:'client_credentials',scope:'kc-admin-api',client_id:reader,client_secret:secret})
 }).catch(()=>{throw unavailable();});
 if(!tokenResponse.ok)throw unavailable();
 const token=await tokenResponse.json().catch(()=>null);
 if(typeof token?.access_token!=='string'||!token.access_token)throw unavailable();
 const get=async(url:string)=>{
  const res=await send(url,{method:'GET',redirect:'error',signal,headers:{Authorization:'Bearer '+token.access_token}}).catch(()=>{throw unavailable();});
  if(!res.ok)throw unavailable();return res.json().catch(()=>{throw unavailable();});
 };
 const config=await get(base+'/events/config');
 if(config?.eventsEnabled!==true||!Array.isArray(config.enabledEventTypes)||!config.enabledEventTypes.includes('LOGIN')||!config.enabledEventTypes.includes('LOGIN_ERROR')||
  (typeof config.eventsExpiration==='number'&&config.eventsExpiration!==0&&config.eventsExpiration<30*86400))throw unavailable();
 const query=new URLSearchParams({client,user:subject,dateFrom:new Date(since).toISOString().slice(0,10),first:'0',max:'501'});
 query.append('type','LOGIN');query.append('type','LOGIN_ERROR');
 const raw:unknown=await get(base+'/events?'+query);
 if(!Array.isArray(raw)||raw.length>500)throw unavailable();
 const result:ExportEvent[]=[];
 for(const event of raw){
  // A cancellation, unknown user, mismatched client or other Keycloak error is not a wrong password.
  if(event?.userId!==subject||event.clientId!==client||!['LOGIN','LOGIN_ERROR'].includes(event.type))continue;
  if(event.type==='LOGIN_ERROR'&&event.error!=='invalid_user_credentials')continue;
  if(typeof event.id!=='string'||!event.id||!Number.isSafeInteger(event.time))throw unavailable();
  if(event.time<since)continue;
  result.push({id:event.id,time:event.time,kind:event.type==='LOGIN'?'success':'failure'});
 }
 if(new Set(result.map(x=>x.id)).size!==result.length)throw unavailable();
 return result.sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id));
}

export type ExportRateState={lastTime:number;lastIds:string[];failures:number;lockedUntil:number|null};
export function nextExportRate(previous:ExportRateState,events:readonly ExportEvent[],now:number):ExportRateState{
 let {lastTime,lastIds,failures,lockedUntil}=previous;
 lastIds=[...lastIds];
 for(const event of events){
  if(event.time<lastTime||event.time===lastTime&&lastIds.includes(event.id))continue;
  if(event.time>lastTime){lastTime=event.time;lastIds=[];}
  lastIds.push(event.id);
  if(lockedUntil!==null&&event.time<lockedUntil)continue;
  if(lockedUntil!==null){lockedUntil=null;failures=0;}
  if(event.kind==='success')failures=0;
  else if(++failures===5){lockedUntil=event.time+15*60_000;failures=0;}
 }
 if(lockedUntil!==null&&now>=lockedUntil){lockedUntil=null;failures=0;}
 return {lastTime,lastIds,failures,lockedUntil};
}


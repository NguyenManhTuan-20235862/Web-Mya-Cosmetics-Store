import {api} from '@mya/api-client';
import {reauthenticate} from './reauth.js';

// All data exports pass through the typed API client. Keep one clone before the
// body is consumed; retry only an explicit reauth challenge and never on 403/429.
export function installExportReauth(){
 const originals=new WeakMap<Request,Request>();
 const exportPath=(schemaPath:string)=>schemaPath.endsWith('/export')||schemaPath==='/api/v1/purchase-return-sources/{id}/template';
 api.use({
  onRequest({request,schemaPath}){
   if(exportPath(schemaPath))originals.set(request,request.clone());
  },
  async onResponse({request,response,schemaPath}){
   const original=originals.get(request);originals.delete(request);
   if(!original||response.status!==428)return;
   const problem=await response.clone().json().catch(()=>null);
   if(problem?.code!=='REAUTH_REQUIRED')return;
   if(original.signal.aborted)return;
   const purpose='export:'+request.method+':'+schemaPath.replace(/\{([^}]+)\}/gu,':$1');
   const grant=await reauthenticate(purpose);
   if(original.signal.aborted)return;
   const headers=new Headers(original.headers);headers.set('x-mya-reauth',grant);
   // Raw retry bypasses this middleware, ensuring the one-time grant is never
   // attempted twice and no repeated password prompt follows an error.
   return fetch(new Request(original,{headers}));
  }
 });
}


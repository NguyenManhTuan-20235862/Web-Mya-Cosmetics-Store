import {api} from '@mya/api-client';
import {reauthenticate} from './reauth.js';

// Keep exact serialized export bytes before sending. Cloning a Request alone
// tees its body into streams and can change the original upload (even while
// export security is off). Build independent buffered outbound/retry requests.
export function installExportReauth(){
 const originals=new WeakMap<Request,{retry:Request;body:ArrayBuffer|undefined}>();
 const exportPath=(schemaPath:string)=>schemaPath.endsWith('/export')||schemaPath==='/api/v1/purchase-return-sources/{id}/template';
 api.use({
  async onRequest({request,schemaPath}){
   if(!exportPath(schemaPath))return;
   const body=request.body?await request.clone().arrayBuffer():undefined;
   const init=body?{body}:{};
   const outbound=new Request(request,init);
   const retry=new Request(outbound,init);
   originals.set(outbound,{retry,body});
   return outbound;
  },
  async onResponse({request,response,schemaPath}){
   const original=originals.get(request);originals.delete(request);
   if(!original||response.status!==428)return;
   const problem=await response.clone().json().catch(()=>null);
   if(problem?.code!=='REAUTH_REQUIRED'||original.retry.signal.aborted)return;
   const purpose='export:'+request.method+':'+schemaPath.replace(/\{([^}]+)\}/gu,':$1');
   const grant=await reauthenticate(purpose);
   if(original.retry.signal.aborted)return;
   const headers=new Headers(original.retry.headers);headers.set('x-mya-reauth',grant);
   // Raw retry bypasses middleware. Never consume a proof twice.
   return fetch(new Request(original.retry,{headers,...(original.body?{body:original.body}:{})}));
  }
 });
}

// Open immediately from the click, then navigate only to the server-constructed Keycloak URL.
export async function reauthenticate(purpose:string):Promise<string>{
 const popup=window.open('about:blank','_blank','popup,width=520,height=660');
 if(!popup) throw new Error('Trình duyệt đã chặn cửa sổ xác thực. Vui lòng cho phép và thử lại.');
 try {
  const response=await fetch('/api/v1/reauth',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({purpose})});
  if(!response.ok)throw new Error((await response.json().catch(()=>null))?.detail??'Không bắt đầu được xác thực lại.');
  const {challengeToken,authorizationUrl}=await response.json() as {challengeToken:string;authorizationUrl:string};
  popup.opener=null; popup.location.href=authorizationUrl;
  const deadline=Date.now()+300_000;
  while(Date.now()<deadline){
   const status=await fetch('/api/v1/reauth/status',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({challengeToken})});
   if(!status.ok)throw new Error((await status.json().catch(()=>null))?.detail??'Không kiểm tra được xác thực.');
   const {state}=await status.json() as {state:string};
   if(state==='VERIFIED')return challengeToken;
   if(state==='FAILED'||popup.closed)throw new Error('Xác thực chưa thành công hoặc đã hủy.');
   await new Promise(resolve=>window.setTimeout(resolve,750));
  }
  throw new Error('Xác thực đã hết hạn.');
 }finally{if(!popup.closed)popup.close();}
}

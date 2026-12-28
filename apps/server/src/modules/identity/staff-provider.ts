import type { Config } from '../../platform/config.js';
import { Problem } from '../../platform/problem.js';

export interface StaffProvider {
  issuer: string;
  create(username: string, password: string): Promise<string>;
  remove(subject: string): Promise<void>;
  setEnabled(subject: string, active: boolean): Promise<void>;
  resetPassword(subject: string, password: string): Promise<void>;
  nativeMfaReady?():Promise<void>;
  nativeSsoReady?():Promise<boolean>;
  mfaStatus?(subject:string):Promise<{otp:boolean;recovery:boolean}>;
  setMfaRequired?(subject:string,required:boolean):Promise<void>;
  resetMfa?(subject:string):Promise<void>;
  logoutEverywhere?(subject:string):Promise<void>;
}

const unavailable = () => new Problem(503, 'STAFF_PROVIDER_UNAVAILABLE',
  'Không thể đồng bộ tài khoản với Keycloak. Kiểm tra cấu hình và trạng thái trước khi thử lại.');

export function keycloakStaffProvider(env: Pick<Config, 'OIDC_ISSUER' | 'NODE_ENV' | 'STAFF_CLIENT_ID' | 'STAFF_CLIENT_SECRET'>, send: typeof fetch = fetch): StaffProvider {
  const issuer = env.OIDC_ISSUER;
  const temporary = (value: string) => ({ type: 'password', temporary: true, value });
  function pathFor(subject: string) {
    if (!/^[a-zA-Z0-9_-]+$/.test(subject)) throw unavailable();
    return '/' + subject;
  }

  async function connect() {
    const url = new URL(issuer);
    const match = /^(.*)\/realms\/([\w.-]+)$/.exec(url.pathname);
    if (!env.STAFF_CLIENT_ID || !env.STAFF_CLIENT_SECRET || !match || url.search || url.hash ||
        url.username || url.password || (url.protocol !== 'https:' &&
        !(url.protocol === 'http:' && env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(url.hostname)))) {
      throw unavailable();
    }
    const base = url.origin + match[1] + '/admin/realms/' + match[2] + '/users';
    const signal = AbortSignal.timeout(8000);
    const result = await send(issuer + '/protocol/openid-connect/token', {
      method: 'POST', signal, redirect: 'error',
      body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'kc-admin-api', client_id: env.STAFF_CLIENT_ID,
        client_secret: env.STAFF_CLIENT_SECRET }),
    }).catch(() => { throw unavailable(); });
    if (!result.ok) throw unavailable();
    const token = await result.json().catch(() => null);
    if (typeof token?.access_token !== 'string' || !token.access_token) throw unavailable();

    return async (path: string, method: string, body?: object, realm=false) => {
      const response = await send((realm?base.slice(0,-6):base) + path, {
        method, redirect: 'error', signal, headers: { Authorization: 'Bearer ' + token.access_token,
          ...(body ? { 'Content-Type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }).catch(() => { throw unavailable(); });
      if (path === '' && response.status === 409) {
        throw new Problem(409, 'USERNAME_TAKEN', 'Tên đăng nhập đã được sử dụng.');
      }
      if (response.status === 400) throw new Problem(422, 'STAFF_PROVIDER_REJECTED',
        'Keycloak từ chối dữ liệu. Kiểm tra tên đăng nhập và chính sách mật khẩu.');
      if (!response.ok) throw unavailable();
      return response;
    };
  }

  const actionNames=['CONFIGURE_TOTP','CONFIGURE_RECOVERY_AUTHN_CODES'] as const;
  type Request=Awaited<ReturnType<typeof connect>>;
  async function credentials(request:Request,path:string){
    const result:unknown=await (await request(path+'/credentials','GET')).json().catch(()=>null);
    if(!Array.isArray(result)||result.some(row=>!row||typeof row.id!=='string'||typeof row.type!=='string'))throw unavailable();
    return result as {id:string;type:string}[];
  }
  const status=(rows:{type:string}[])=>({otp:rows.some(row=>row.type==='otp'),recovery:rows.some(row=>row.type==='recovery-authn-codes')});
  async function actions(request:Request,path:string,required:boolean){
    const [profile,rows]=await Promise.all([(await request(path,'GET')).json().catch(()=>null),credentials(request,path)]);
    if(!profile||!Array.isArray(profile.requiredActions)||profile.requiredActions.some((action:unknown)=>typeof action!=='string'))throw unavailable();
    const current:string[]=profile.requiredActions;
    const configured=status(rows);
    // Preserve unrelated required actions (e.g. temporary password, profile consent).
    const next=current.filter(action=>!actionNames.some(name=>name===action));
    if(required&&!configured.otp)next.push(actionNames[0]);
    if(required&&!configured.recovery)next.push(actionNames[1]);
    if(current.length!==next.length||current.some((name,index)=>name!==next[index]))await request(path,'PUT',{requiredActions:next});
  }

  return {
    issuer,
    async create(username, password) {
      const request = await connect();
      const created = await request('', 'POST', { username, enabled: true, credentials: [temporary(password)] });
      const subject = created.headers.get('location')?.match(/\/users\/([a-zA-Z0-9_-]+)$/)?.[1];
      if (!subject || created.status !== 201) throw unavailable();
      return subject;
    },
    async remove(subject) {
      const request = await connect();
      await request(pathFor(subject), 'DELETE');
    },
    async setEnabled(subject, active) {
      const request = await connect();
      const path = pathFor(subject);
      await request(path, 'PUT', { enabled: active });
      if (!active) await request(path + '/logout', 'POST');
    },
    async nativeSsoReady(){
      const request=await connect();
      const realm=await (await request('','GET',undefined,true)).json().catch(()=>null);
      const cap=30*86400;
      return realm?.rememberMe===true&&[realm.ssoSessionIdleTimeoutRememberMe,realm.ssoSessionMaxLifespanRememberMe]
        .every(value=>Number.isInteger(value)&&value>0&&value<=cap);
    },
    async nativeMfaReady(){
      const request=await connect();
      const notReady=()=>new Problem(409,'KEYCLOAK_MFA_CONFIGURATION_REQUIRED','Quản trị máy chủ cần cấu hình browser flow OTP + recovery, mã khôi phục và Remember Me giới hạn 30 ngày.');
      const realm=await (await request('','GET',undefined,true)).json().catch(()=>null);
      if(!realm||typeof realm.browserFlow!=='string')throw unavailable();
      const cap=30*86400;
      if(![realm.ssoSessionIdleTimeoutRememberMe,realm.ssoSessionMaxLifespanRememberMe].every(value=>Number.isInteger(value)&&value>0&&value<=cap))throw notReady();
      const [flow,actionsList]=await Promise.all([
        (await request('/authentication/flows/'+encodeURIComponent(realm.browserFlow)+'/executions','GET',undefined,true)).json().catch(()=>null),
        (await request('/authentication/required-actions','GET',undefined,true)).json().catch(()=>null),
      ]);
      if(!Array.isArray(flow)||!Array.isArray(actionsList))throw unavailable();
      if(!actionNames.every(name=>actionsList.some(row=>row?.alias===name&&row.enabled===true)))throw notReady();
      const otp=flow.find(row=>row?.providerId==='auth-otp-form'&&row.requirement==='ALTERNATIVE');
      const recovery=flow.find(row=>row?.providerId==='auth-recovery-authn-code-form'&&row.requirement==='ALTERNATIVE');
      if(!otp||!recovery||otp.level!==recovery.level||
        !flow.some(row=>row?.providerId==='auth-username-password-form'&&row.requirement==='REQUIRED')||
        !flow.some(row=>row?.providerId==='conditional-user-configured'&&row.requirement==='REQUIRED'&&row.level===otp.level))throw notReady();
    },
    async mfaStatus(subject){
      const request=await connect();return status(await credentials(request,pathFor(subject)));
    },
    async setMfaRequired(subject,required){
      const request=await connect();await actions(request,pathFor(subject),required);
    },
    async resetMfa(subject){
      const request=await connect(),path=pathFor(subject);
      const rows=await credentials(request,path);
      for(const row of rows)if(['otp','recovery-authn-codes'].includes(row.type))await request(path+'/credentials'+pathFor(row.id),'DELETE');
      await actions(request,path,true);
      await request(path+'/logout','POST');
    },
    async logoutEverywhere(subject){
      const request=await connect();await request(pathFor(subject)+'/logout','POST');
    },
    async resetPassword(subject, password) {
      const request = await connect();
      const path = pathFor(subject);
      await request(path + '/reset-password', 'PUT', temporary(password));
      await request(path + '/logout', 'POST');
    },
  };
}

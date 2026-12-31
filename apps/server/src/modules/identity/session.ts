import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Kysely } from 'kysely';
import * as oidc from 'openid-client';
import type { Config } from '../../platform/config.js';
import type { Schema } from '../../platform/db.js';
import { sql } from '../../platform/db.js';
import { requirePermissions } from './permissions.js';
import { Problem } from '../../platform/problem.js';
import { LoginLimiter } from './login-limiter.js';
import {enforceStaffMfaAtLogin} from './staff-security.js';
import {keycloakStaffProvider} from './staff-provider.js';

const stateName = 'mya_oidc_state';
const sessionName = 'mya_session';
const logoutMarker='mya_explicit_logout';
const reauthPurpose = /^(?:security:(?:lock|export|mfa)|security:(?:mfa-reset|logout):[0-9a-f-]{36}|export:(?:GET|POST):\/api\/v1\/[a-z0-9_:/.-]+)$/iu;
const SHA = (value: string) => createHash('sha256').update(value).digest('hex');

import {checkExportRate,exportPurposes} from './export-security.js';

export class Auth {
  private discovery?: Promise<oidc.Configuration>;
  private exportDiscovery?: Promise<oidc.Configuration>;
  private readonly loginLimiter = new LoginLimiter();
  private readonly loginAuditLimiter = new LoginLimiter();
  constructor(private readonly db: Kysely<Schema>, private readonly env: Config,
    private readonly log: { warn: (fields: { requestId: string; code: string }, message: string) => void }) {}

  private provider(purpose?:string) {
    const url = new URL(this.env.OIDC_ISSUER);
    const local = this.env.NODE_ENV !== 'production' && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
    if(purpose?.startsWith('export:')){
      if(!this.env.EXPORT_REAUTH_CLIENT_ID||!this.env.EXPORT_REAUTH_CLIENT_SECRET)throw new Problem(503,'EXPORT_REAUTH_NOT_CONFIGURED','Xác thực xuất tệp chưa được cấu hình.');
      this.exportDiscovery??=oidc.discovery(url,this.env.EXPORT_REAUTH_CLIENT_ID,this.env.EXPORT_REAUTH_CLIENT_SECRET,undefined,local?{execute:[oidc.allowInsecureRequests]}:{}).catch(error=>{delete this.exportDiscovery;throw error;});
      return this.exportDiscovery;
    }
    this.discovery ??= oidc.discovery(url, this.env.OIDC_CLIENT_ID, this.env.OIDC_CLIENT_SECRET, undefined,
      local ? { execute: [oidc.allowInsecureRequests] } : {}).catch(error => {
        delete this.discovery;
        throw error;
      });
    return this.discovery;
  }

  private cookie(path: string, seconds: number) {
    return { path, maxAge: seconds, httpOnly: true, sameSite: 'lax' as const, secure: this.env.APP_ORIGIN.startsWith('https:') };
  }

  async start(req: FastifyRequest, reply: FastifyReply) {
    // Use the actual connection peer, never caller-provided X-Forwarded-For.
    const limited = this.loginLimiter.take(req.ip);
    if (limited) {
      if (limited.report) this.log.warn({ requestId: req.id, code: 'LOGIN_RATE_LIMITED' }, 'Login rate limit reached');
      reply.header('retry-after', String(limited.retryAfter));
      throw new Problem(429, 'LOGIN_RATE_LIMITED', 'Có quá nhiều yêu cầu đăng nhập. Vui lòng thử lại sau.');
    }
    const provider = await this.provider();
    const state = oidc.randomState();
    const verifier = oidc.randomPKCECodeVerifier();
    const nonce = oidc.randomNonce();
    await this.db.insertInto('oidc_flows').values({
      state_hash: SHA(state), verifier, nonce, expires_at: new Date(Date.now() + 600_000),
    }).execute();
    // SSO is opt-in, trusted only when the native cap is verified. Explicit local logout
    // forces the next login even if the user cancelled Keycloak's logout confirmation.
    let nativeSso=false;
    if(this.env.OIDC_NATIVE_SSO==='1'&&!req.cookies[logoutMarker]) {
      try{nativeSso=await keycloakStaffProvider(this.env).nativeSsoReady?.()===true;}catch{/* fail back to fresh login */}
    }
    const redirect = oidc.buildAuthorizationUrl(provider, {
      redirect_uri: this.env.APP_ORIGIN + '/auth/callback', scope: 'openid profile', state, nonce,...(!nativeSso?{prompt:'login'}:{}),
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier), code_challenge_method: 'S256',
    });
    return reply.setCookie(stateName, state, this.cookie('/auth/callback', 600)).redirect(redirect.href, 302);
  }

  private async auditLoginFailure(code:string) {
    await this.db.insertInto('audit_logs').values({actor_id:null,entity_id:randomUUID(),action:'auth.login_failed',details:JSON.stringify({code})}).execute();
  }
  async callback(req: FastifyRequest, reply: FastifyReply) {
    const state = (req.query as {state?:unknown}).state;
    if(typeof state==='string' && await this.db.selectFrom('reauth_flows').select('state_hash').where('state_hash','=',SHA(state)).executeTakeFirst()) return this.finishReauth(req,reply,state);
    try { return await this.finishCallback(req,reply); }
    catch(error){
      if(error instanceof Problem && [401,403].includes(error.status)) {
        const limited=this.loginAuditLimiter.take(req.ip);
        try { if(!limited||limited.report)await this.auditLoginFailure(limited?'LOGIN_FAILURES_RATE_LIMITED':error.code); } catch { this.log.warn({requestId:req.id,code:'LOGIN_AUDIT_FAILED'},'Login failure audit unavailable'); }
        // A browser reopening a finished login (history, bookmark, shared link) goes back to the
        // login page instead of a JSON dead end. Only the fixed problem code is passed on.
        if(req.headers.accept?.includes('text/html')) return reply.redirect('/?login_error='+error.code, 302);
      }
      throw error;
    }
  }
  private async finishCallback(req: FastifyRequest, reply: FastifyReply) {
    const state = req.cookies[stateName];
    if (!state) throw new Problem(401, 'LOGIN_EXPIRED', 'Phiên xác thực đã hết hạn');
    const flow = await this.db.deleteFrom('oidc_flows').where('state_hash', '=', SHA(state))
      .where('expires_at', '>', new Date()).returningAll().executeTakeFirst();
    reply.clearCookie(stateName, { path: '/auth/callback' });
    if (!flow) throw new Problem(401, 'LOGIN_EXPIRED', 'Phiên xác thực đã hết hạn');
    const provider = await this.provider();
    let sub: string | undefined;
    try {
      const grant = await oidc.authorizationCodeGrant(provider, new URL(req.url, this.env.APP_ORIGIN), {
        pkceCodeVerifier: flow.verifier, expectedState: state, expectedNonce: flow.nonce, idTokenExpected: true,
      });
      sub = grant.claims()?.sub;
    } catch {
      throw new Problem(401, 'INVALID_LOGIN', 'Không xác thực được phiên đăng nhập');
    }
    if (!sub) throw new Problem(401, 'INVALID_LOGIN', 'Không xác thực được phiên đăng nhập');
    const user = await this.db.selectFrom('users').select('id').where('issuer', '=', this.env.OIDC_ISSUER)
      .where('subject', '=', sub).where('active', '=', true).executeTakeFirst();
    if (!user) throw new Problem(403, 'USER_NOT_PROVISIONED', 'Tài khoản chưa được cấp quyền');
    await enforceStaffMfaAtLogin(this.db,keycloakStaffProvider(this.env),user.id);
    const token = randomBytes(32).toString('base64url');
    await this.db.transaction().execute(async trx => {
      // Serialize issuance with account locks so no session survives a concurrent disable.
      const active = await trx.selectFrom('users').select('id').where('id', '=', user.id)
        .where('active', '=', true).where('security_sync_pending','is',null)
        .where(db=>db.or([db('login_not_before','is',null),db('login_not_before','<=',new Date(flow.expires_at.getTime()-600_000))]))
        .forShare().executeTakeFirst();
      if (!active) throw new Problem(403, 'USER_NOT_PROVISIONED', 'Tài khoản chưa được cấp quyền');
      const previous = req.cookies[sessionName];
      if (previous) await trx.deleteFrom('sessions').where('token_hash', '=', SHA(previous)).execute();
      await trx.insertInto('sessions').values({ token_hash: SHA(token), user_id: user.id, expires_at: new Date(Date.now() + 28_800_000) }).execute();
      await trx.insertInto('audit_logs').values({actor_id:user.id,entity_id:user.id,action:'auth.login_succeeded',details:'{}'}).execute();
    });
    if(this.env.OIDC_NATIVE_SSO==='1'||req.cookies[logoutMarker])reply.clearCookie(logoutMarker,{path:'/auth'});
    return reply.setCookie(sessionName, token, this.cookie('/', 28_800)).redirect('/', 302);
  }

  async require(req: FastifyRequest, ...permissions: string[]) {
    const cookie = req.cookies[sessionName];
    if (!cookie) throw new Problem(401, 'AUTH_REQUIRED', 'Bạn cần đăng nhập');
    const user = await this.db.selectFrom('sessions').innerJoin('users', 'users.id', 'sessions.user_id')
      .select(['users.id', 'users.display_name as displayName', 'users.role'])
      .select(sql<string[]>`case when users.role = 'ADMIN' then array(
        select permission_code from role_permissions where role = 'ADMIN' order by permission_code
      ) else array(
        select permission_code from user_permissions where user_id = users.id order by permission_code
      ) end`.as('permissions'))
      .where('token_hash', '=', SHA(cookie)).where('expires_at', '>', new Date()).where('users.active', '=', true).where('users.security_sync_pending','is',null).executeTakeFirst();
    if (!user) throw new Problem(401, 'AUTH_REQUIRED', 'Bạn cần đăng nhập');
    requirePermissions(user, ...permissions);
    return user;
  }

  async startReauth(req:FastifyRequest,body:unknown) {
    this.checkOrigin(req);
    const actor=await this.require(req);
    const purpose=(body as {purpose?:unknown}|null)?.purpose;
    if(typeof purpose!=='string'||purpose.length>240||!reauthPurpose.test(purpose)) throw new Problem(422,'INVALID_REAUTH_PURPOSE','Thao tác xác thực không hợp lệ.');
    if(purpose.startsWith('security:')&&actor.role!=='ADMIN') throw new Problem(403,'FORBIDDEN','Không có quyền thực hiện.');
    if(purpose.startsWith('export:')){
      if(!exportPurposes.has(purpose))throw new Problem(422,'INVALID_REAUTH_PURPOSE','Thao tác xác thực không hợp lệ.');
      await checkExportRate(this.db,this.env,actor.id);
    }
    const limited=this.loginLimiter.take('reauth:'+actor.id);
    if(limited) throw new Problem(429,'LOGIN_RATE_LIMITED','Có quá nhiều lần xác thực.');
    const provider=await this.provider(purpose), state=oidc.randomState(), verifier=oidc.randomPKCECodeVerifier(), nonce=oidc.randomNonce();
    const challengeToken=randomBytes(32).toString('base64url'), now=new Date();
    await this.db.insertInto('reauth_flows').values({state_hash:SHA(state),token_hash:SHA(challengeToken),session_hash:SHA(req.cookies[sessionName]!),user_id:actor.id,purpose,verifier,nonce,issued_at:now,expires_at:new Date(now.getTime()+300_000),status:'PENDING'}).execute();
    const redirect=oidc.buildAuthorizationUrl(provider,{ redirect_uri:this.env.APP_ORIGIN+'/auth/callback',scope:'openid profile',state,nonce,prompt:'login',max_age:'0',code_challenge:await oidc.calculatePKCECodeChallenge(verifier),code_challenge_method:'S256'});
    return {challengeToken,authorizationUrl:redirect.href};
  }

  private async finishReauth(req:FastifyRequest,reply:FastifyReply,state:string) {
    const actor=await this.require(req);
    const sessionHash=SHA(req.cookies[sessionName]!);
    const flow=await this.db.updateTable('reauth_flows').set({status:'VERIFYING'}).where('state_hash','=',SHA(state)).where('session_hash','=',sessionHash).where('user_id','=',actor.id).where('expires_at','>',new Date()).where('status','=','PENDING').returningAll().executeTakeFirst();
    if(!flow) throw new Problem(401,'REAUTH_EXPIRED','Xác thực đã hết hạn hoặc không đúng phiên.');
    let verified=false;
    try{
      const user=await this.db.selectFrom('users').select(['subject','issuer']).where('id','=',actor.id).where('active','=',true).executeTakeFirstOrThrow();
      const grant=await oidc.authorizationCodeGrant(await this.provider(flow.purpose),new URL(req.url,this.env.APP_ORIGIN),{pkceCodeVerifier:flow.verifier,expectedState:state,expectedNonce:flow.nonce,idTokenExpected:true});
      const claims=grant.claims();
      verified=user.issuer===this.env.OIDC_ISSUER&&claims?.sub===user.subject&&typeof claims.auth_time==='number'&&claims.auth_time>=Math.floor(flow.issued_at.getTime()/1000)&&claims.auth_time<=Math.floor(Date.now()/1000)+5;
    } catch { /* A cancelled/invalid callback never creates a grant. */ }
    await this.db.updateTable('reauth_flows').set({status:verified?'VERIFIED':'FAILED',verifier:'',nonce:'',expires_at:new Date(Date.now()+90_000)}).where('state_hash','=',flow.state_hash).where('status','=','VERIFYING').execute();
    return reply.type('text/html; charset=utf-8').header('content-security-policy',"default-src 'none'; base-uri 'none'; frame-ancestors 'none'").send(verified?'<!doctype html><html lang="vi"><title>Xác thực thành công</title><p>Xác thực thành công. Đóng cửa sổ để tiếp tục.</p></html>':'<!doctype html><html lang="vi"><title>Xác thực thất bại</title><p>Không xác thực được. Đóng cửa sổ và thử lại.</p></html>');
  }

  async reauthStatus(req:FastifyRequest,body:unknown) {
    this.checkOrigin(req); const actor=await this.require(req);
    const token=(body as {challengeToken?:unknown}|null)?.challengeToken;
    if(typeof token!=='string'||!(/^[A-Za-z0-9_-]{43}$/u.test(token))) throw new Problem(422,'INVALID_REAUTH_TOKEN','Mã xác thực không hợp lệ.');
    const flow=await this.db.selectFrom('reauth_flows').select('status').where('token_hash','=',SHA(token)).where('user_id','=',actor.id).where('session_hash','=',SHA(req.cookies[sessionName]!)).where('expires_at','>',new Date()).executeTakeFirst();
    return {state:flow?.status??'FAILED'};
  }

  async consumeReauth(req:FastifyRequest,purpose:string) {
    const actor=await this.require(req);
    if(purpose.startsWith('export:'))await checkExportRate(this.db,this.env,actor.id);
    const token=req.headers['x-mya-reauth'];
    if(typeof token!=='string'||!(/^[A-Za-z0-9_-]{43}$/u.test(token))) throw new Problem(428,'REAUTH_REQUIRED','Vui lòng xác thực lại để thực hiện thao tác.');
    const grant=await this.db.deleteFrom('reauth_flows').where('token_hash','=',SHA(token)).where('session_hash','=',SHA(req.cookies[sessionName]!)).where('user_id','=',actor.id).where('purpose','=',purpose).where('status','=','VERIFIED').where('expires_at','>',new Date()).returning('user_id').executeTakeFirst();
    if(!grant) throw new Problem(428,'REAUTH_REQUIRED','Mã xác thực đã dùng, hết hạn hoặc không đúng thao tác.');
  }

  async account(req:FastifyRequest,reply:FastifyReply) {
    await this.require(req);
    const issuer=new URL(this.env.OIDC_ISSUER);
    issuer.pathname=issuer.pathname.replace(/\/$/u,'')+'/account/';
    issuer.search='';issuer.hash='';
    return reply.redirect(issuer.href,302);
  }

  checkOrigin(req: FastifyRequest) {
    if (req.headers.origin !== this.env.APP_ORIGIN) throw new Problem(403, 'ORIGIN_REJECTED', 'Yêu cầu đến từ nguồn không hợp lệ');
  }

  async logout(req: FastifyRequest, reply: FastifyReply) {
    this.checkOrigin(req);
    const actor=await this.require(req);
    const token = req.cookies[sessionName];
    if (token) await this.db.transaction().execute(async trx=>{
      const deleted=await trx.deleteFrom('sessions').where('token_hash', '=', SHA(token)).returning('user_id').executeTakeFirst();
      if(deleted) await trx.insertInto('audit_logs').values({actor_id:actor.id,entity_id:actor.id,action:'auth.logout',details:'{}'}).execute();
    });
    // The Store session is revoked even if the browser cannot reach Keycloak.
    // Do not retain or expose ID tokens; Keycloak may ask the user to confirm logout.
    const logout = new URL(this.env.OIDC_ISSUER);
    logout.pathname = logout.pathname.replace(/\/$/u, '') + '/protocol/openid-connect/logout';
    logout.search = ''; logout.hash = '';
    logout.searchParams.set('client_id', this.env.OIDC_CLIENT_ID);
    logout.searchParams.set('post_logout_redirect_uri', this.env.APP_ORIGIN + '/');
    if(this.env.OIDC_NATIVE_SSO==='1')reply.setCookie(logoutMarker,'1',this.cookie('/auth',30*86400));
    return reply.clearCookie(sessionName, { path: '/' }).clearCookie(stateName, { path: '/auth/callback' })
      .header('x-mya-logout-url', logout.href).code(204).send();
  }
}

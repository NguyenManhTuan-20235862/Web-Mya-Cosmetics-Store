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

const stateName = 'mya_oidc_state';
const sessionName = 'mya_session';
const SHA = (value: string) => createHash('sha256').update(value).digest('hex');

export class Auth {
  private discovery?: Promise<oidc.Configuration>;
  private readonly loginLimiter = new LoginLimiter();
  private readonly loginAuditLimiter = new LoginLimiter();
  constructor(private readonly db: Kysely<Schema>, private readonly env: Config,
    private readonly log: { warn: (fields: { requestId: string; code: string }, message: string) => void }) {}

  private provider() {
    const url = new URL(this.env.OIDC_ISSUER);
    const local = this.env.NODE_ENV !== 'production' && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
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
    const redirect = oidc.buildAuthorizationUrl(provider, {
      redirect_uri: this.env.APP_ORIGIN + '/auth/callback', scope: 'openid profile', state, nonce, prompt: 'login',
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier), code_challenge_method: 'S256',
    });
    return reply.setCookie(stateName, state, this.cookie('/auth/callback', 600)).redirect(redirect.href, 302);
  }

  private async auditLoginFailure(code:string) {
    await this.db.insertInto('audit_logs').values({actor_id:null,entity_id:randomUUID(),action:'auth.login_failed',details:JSON.stringify({code})}).execute();
  }
  async callback(req: FastifyRequest, reply: FastifyReply) {
    try { return await this.finishCallback(req,reply); }
    catch(error){
      if(error instanceof Problem && [401,403].includes(error.status)) {
        const limited=this.loginAuditLimiter.take(req.ip);
        try { if(!limited||limited.report)await this.auditLoginFailure(limited?'LOGIN_FAILURES_RATE_LIMITED':error.code); } catch { this.log.warn({requestId:req.id,code:'LOGIN_AUDIT_FAILED'},'Login failure audit unavailable'); }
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
    const token = randomBytes(32).toString('base64url');
    await this.db.transaction().execute(async trx => {
      // Serialize issuance with account locks so no session survives a concurrent disable.
      const active = await trx.selectFrom('users').select('id').where('id', '=', user.id)
        .where('active', '=', true)
        .where(db=>db.or([db('login_not_before','is',null),db('login_not_before','<=',new Date(flow.expires_at.getTime()-600_000))]))
        .forShare().executeTakeFirst();
      if (!active) throw new Problem(403, 'USER_NOT_PROVISIONED', 'Tài khoản chưa được cấp quyền');
      const previous = req.cookies[sessionName];
      if (previous) await trx.deleteFrom('sessions').where('token_hash', '=', SHA(previous)).execute();
      await trx.insertInto('sessions').values({ token_hash: SHA(token), user_id: user.id, expires_at: new Date(Date.now() + 28_800_000) }).execute();
      await trx.insertInto('audit_logs').values({actor_id:user.id,entity_id:user.id,action:'auth.login_succeeded',details:'{}'}).execute();
    });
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
      .where('token_hash', '=', SHA(cookie)).where('expires_at', '>', new Date()).where('users.active', '=', true).executeTakeFirst();
    if (!user) throw new Problem(401, 'AUTH_REQUIRED', 'Bạn cần đăng nhập');
    requirePermissions(user, ...permissions);
    return user;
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
    return reply.clearCookie(sessionName, { path: '/' }).clearCookie(stateName, { path: '/auth/callback' })
      .header('x-mya-logout-url', logout.href).code(204).send();
  }
}

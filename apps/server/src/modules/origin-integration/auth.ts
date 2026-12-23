import { createRemoteJWKSet, jwtVerify, errors } from 'jose';
import type { FastifyRequest, FastifyReply } from 'fastify';
import type { Kysely } from 'kysely';
import type { Schema } from '../../platform/db.js';
import { sql } from '../../platform/db.js';
import {originModuleEnabled,type Config} from '../../platform/config.js';
import { Problem } from '../../platform/problem.js';

export type OriginScope = 'catalog.read'|'orders.read'|'orders.write'|'events.read'|'reconcile.read';
export type OriginPrincipal = { clientId: string; actorId: string };
type Bucket = Schema['origin_rate_limits']['bucket'];
// Một định danh máy phục vụ cả website, nên hạn mức đơn và kiểm giỏ phải chịu được nhiều khách cùng lúc.
export const originRate = { catalog:{ perMinute:60, burst:10 }, checkout:{perMinute:600,burst:100}, orders:{perMinute:300,burst:60}, reconcile:{perMinute:10,burst:2} } as const;
export function originBucket(scope: OriginScope, path: string): Bucket {
  return scope==='reconcile.read'?'reconcile':scope.startsWith('orders.')?'orders':path.endsWith('/checkout/validate')?'checkout':'catalog';
}
export async function takeOriginRate(db:Kysely<Schema>,clientId:string,bucket:Bucket) {
  const {perMinute,burst}=originRate[bucket];
  return db.transaction().execute(async trx=>{
    await trx.insertInto('origin_rate_limits').values({client_id:clientId,bucket,tokens:String(burst),updated_at:new Date(0)})
      .onConflict(c=>c.columns(['client_id','bucket']).doNothing()).execute();
    await trx.selectFrom('origin_rate_limits').select('client_id').where('client_id','=',clientId).where('bucket','=',bucket).forUpdate().executeTakeFirstOrThrow();
    const {rows:[row]}=await sql<{available:string;now:Date}>`select least(${burst}::numeric,tokens+greatest(0,extract(epoch from clock_timestamp()-updated_at))*${perMinute}::numeric/60) as available,
      clock_timestamp() as now from origin_rate_limits where client_id=${clientId} and bucket=${bucket}`.execute(trx);
    const available=Number(row!.available);
    await trx.updateTable('origin_rate_limits').set({tokens:String(available>=1?available-1:available),updated_at:row!.now})
      .where('client_id','=',clientId).where('bucket','=',bucket).execute();
    return available>=1?0:Math.max(1,Math.ceil((1-available)*60/perMinute));
  });
}
export class OriginAuth {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
  private readonly principals = new WeakMap<FastifyRequest, OriginPrincipal>();
  authenticatedPrincipal(request: FastifyRequest) { return this.principals.get(request); }
  constructor(private readonly db: Kysely<Schema>,private readonly env:Config) {
    const issuer=new URL(env.OIDC_ISSUER);
    // Keycloak realm endpoint is fixed from trusted configuration; no header-directed key URL.
    const url=new URL(issuer.href.replace(/\/$/u,'')+'/protocol/openid-connect/certs');
    this.jwks=createRemoteJWKSet(url,{timeoutDuration:3000,cooldownDuration:10000,cacheMaxAge:300000});
  }
  async requireOriginIntegration(req:FastifyRequest,reply:FastifyReply,scope:OriginScope):Promise<OriginPrincipal> {
    if(!originModuleEnabled(this.env))throw new Problem(503,'STORE_UNAVAILABLE','Origin integration is disabled');
    if(req.headers.origin||req.headers.cookie)throw new Problem(403,'INTEGRATION_CLIENT_DENIED','Machine client required');
    const header=req.headers.authorization;
    if(!header)throw new Problem(401,'AUTH_REQUIRED','Bearer token required');
    if(!/^Bearer [A-Za-z0-9._-]{1,16384}$/iu.test(header))throw new Problem(401,'TOKEN_INVALID','Invalid bearer token');
    const issuer=new URL(this.env.OIDC_ISSUER);
    if(issuer.protocol!=='https:'&&!(this.env.NODE_ENV!=='production'&&issuer.protocol==='http:'&&['127.0.0.1','localhost'].includes(issuer.hostname)))throw new Problem(503,'STORE_UNAVAILABLE','Integration issuer unavailable');
    let payload;
    try {
      ({payload}=await jwtVerify(header.slice(7),this.jwks,{algorithms:['RS256'],issuer:this.env.OIDC_ISSUER,audience:'mya-store-integration',clockTolerance:30,requiredClaims:['sub','iat','exp'],maxTokenAge:'5m'}));
    }catch(error){
      if(error instanceof errors.JWTExpired)throw new Problem(401,'TOKEN_EXPIRED','Bearer token expired');
      throw new Problem(401,'TOKEN_INVALID','Invalid bearer token');
    }
    const azp=payload.azp;
    if(typeof azp!=='string'||azp===this.env.OIDC_CLIENT_ID||azp===this.env.STAFF_CLIENT_ID||
      (payload.client_id!==undefined&&payload.client_id!==azp)||payload.typ!=='Bearer'||typeof payload.sub!=='string')
      throw new Problem(403,'INTEGRATION_CLIENT_DENIED','Machine client required');
    const client=await this.db.selectFrom('origin_integration_clients as c').innerJoin('users as u','u.id','c.actor_id')
      .select(['c.id','c.actor_id']).where('c.issuer','=',this.env.OIDC_ISSUER).where('c.client_id','=',azp)
      .where('c.subject','=',payload.sub).where('c.enabled','=',true).where('u.issuer','=','urn:mya:origin-service').where('u.active','=',false).executeTakeFirst();
    if(!client)throw new Problem(403,'INTEGRATION_CLIENT_DENIED','Machine client denied');
    if(typeof payload.scope!=='string'||!payload.scope.split(/\s+/u).includes(scope))throw new Problem(403,'INTEGRATION_SCOPE_REQUIRED','Missing integration scope');
    const settings=await this.db.selectFrom('origin_integration_settings').select('enabled').where('singleton','=',true).executeTakeFirst();
    if(!settings?.enabled)throw new Problem(503,'STORE_UNAVAILABLE','Origin integration is disabled');
    const retryAfter=await takeOriginRate(this.db,client.id,originBucket(scope,req.url.split('?')[0]!));
    if(retryAfter){reply.header('retry-after',String(retryAfter));throw new Problem(429,'RATE_LIMITED','Rate limit exceeded');}
    const principal = {clientId:client.id,actorId:client.actor_id};
    this.principals.set(req, principal);
    return principal;
  }
}

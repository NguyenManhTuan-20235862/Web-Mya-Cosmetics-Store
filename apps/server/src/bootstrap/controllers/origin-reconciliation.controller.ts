import {Controller,Get,Inject,Query,Req,Res} from '@nestjs/common';
import type {FastifyReply,FastifyRequest} from 'fastify';
import type {Kysely} from 'kysely';
import {AUTH,DB,ORIGIN_AUTH,ORIGIN_ENABLED} from '../tokens.js';
import type {Schema} from '../../platform/db.js';
import type {OriginAuth} from '../../modules/origin-integration/auth.js';
import type {Auth} from '../../modules/identity/session.js';
import {requireAdmin} from '../../modules/identity/permissions.js';
import {Problem} from '../../platform/problem.js';
import {originReconciliationQuery,readOriginReconciliation,readOriginReconciliationAdmin} from '../../modules/origin-integration/reconciliation.js';

@Controller()
export class OriginReconciliationController {
 constructor(@Inject(DB) private readonly db:Kysely<Schema>,@Inject(ORIGIN_AUTH) private readonly origin:OriginAuth,
  @Inject(AUTH) private readonly auth:Auth,@Inject(ORIGIN_ENABLED) private readonly enabled:boolean){}
 @Get('api/v1/integration/origin/reconciliation')
 async manifest(@Req() req:FastifyRequest,@Res({passthrough:true}) reply:FastifyReply,@Query() query:unknown){
  const principal=await this.origin.requireOriginIntegration(req,reply,'reconcile.read');
  const input=originReconciliationQuery.safeParse(query);
  if(!input.success)throw new Problem(400,'INVALID_REQUEST','Invalid reconciliation query');
  try{return await readOriginReconciliation(this.db,principal.clientId,input.data);}
  catch(error){if(error instanceof Problem&&error.status===429)reply.header('retry-after','60');throw error;}
 }
 @Get('api/v1/settings/origin/reconciliation')
 async admin(@Req() req:FastifyRequest){
  requireAdmin(await this.auth.require(req));
  return readOriginReconciliationAdmin(this.db,this.enabled);
 }
}

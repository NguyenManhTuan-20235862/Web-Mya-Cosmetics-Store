import {Controller,Get,Header,Inject,Query,Req,Res} from '@nestjs/common';
import type {FastifyRequest,FastifyReply} from 'fastify';
import type {Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {OriginAuth} from '../../modules/origin-integration/auth.js';
import {originEventQuery,readOriginEvents} from '../../modules/origin-integration/events.js';
import {DB,ORIGIN_AUTH} from '../tokens.js';
@Controller()
export class OriginEventsController{
 constructor(@Inject(DB) private readonly db:Kysely<Schema>,@Inject(ORIGIN_AUTH) private readonly auth:OriginAuth){}
 @Get('api/v1/integration/origin/events') @Header('Cache-Control','no-store')
 async events(@Req() req:FastifyRequest,@Res({passthrough:true}) reply:FastifyReply,@Query() input:unknown){
  const principal=await this.auth.requireOriginIntegration(req,reply,'events.read');
  const parsed=originEventQuery.safeParse(input);if(!parsed.success)throw new Problem(400,'INVALID_REQUEST','Invalid event query');
  return readOriginEvents(this.db,principal.clientId,parsed.data);
 }
}

import {Body,Controller,Get,Inject,Patch,Req} from '@nestjs/common';
import type {FastifyRequest} from 'fastify';
import type {Kysely} from 'kysely';
import type {Auth} from '../../modules/identity/session.js';
import {requireAdmin} from '../../modules/identity/permissions.js';
import {periodLockPatch,readPeriodLock,updatePeriodLock} from '../../modules/security/period-lock.js';
import type {Schema} from '../../platform/db.js';
import {parse} from '../../platform/problem.js';
import {AUTH,DB} from '../tokens.js';

@Controller()
export class PeriodLockController{
 constructor(@Inject(DB)private readonly db:Kysely<Schema>,@Inject(AUTH)private readonly auth:Auth){}
 @Get('api/v1/settings/period-lock') async read(@Req()req:FastifyRequest){
  requireAdmin(await this.auth.require(req));return readPeriodLock(this.db);
 }
 @Patch('api/v1/settings/period-lock') async patch(@Req()req:FastifyRequest,@Body()body:unknown){
  const actor=await this.auth.require(req);requireAdmin(actor);this.auth.checkOrigin(req);
  return updatePeriodLock(this.db,actor.id,parse(periodLockPatch,body),()=>this.auth.consumeReauth(req,'security:lock'));
 }
}

import {Body,Controller,Get,Inject,Patch,Req} from '@nestjs/common';
import type {FastifyRequest} from 'fastify';
import type {Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {parse} from '../../platform/problem.js';
import type {Auth} from '../../modules/identity/session.js';
import {requireAdmin} from '../../modules/identity/permissions.js';
import type {ExportEventEnv} from '../../modules/identity/export-events.js';
import {exportSecurityInput,readExportSecurity,updateExportSecurity} from '../../modules/identity/export-security.js';
import {AUTH,DB} from '../tokens.js';
export const EXPORT_SECURITY_ENV=Symbol('EXPORT_SECURITY_ENV');
@Controller()
export class ExportSecurityController{
 constructor(@Inject(DB) private readonly db:Kysely<Schema>,@Inject(AUTH) private readonly auth:Auth,
  @Inject(EXPORT_SECURITY_ENV) private readonly env:ExportEventEnv){}
 @Get('api/v1/settings/export-security')
 async read(@Req() req:FastifyRequest){
  requireAdmin(await this.auth.require(req));return readExportSecurity(this.db);
 }
 @Patch('api/v1/settings/export-security')
 async update(@Req() req:FastifyRequest,@Body() body:unknown){
  this.auth.checkOrigin(req);const actor=await this.auth.require(req);requireAdmin(actor);
  const input=parse(exportSecurityInput,body),current=await readExportSecurity(this.db);
  if(current.enabled&&!input.enabled)await this.auth.consumeReauth(req,'security:export');
  return updateExportSecurity(this.db,this.env,actor.id,input);
 }
}


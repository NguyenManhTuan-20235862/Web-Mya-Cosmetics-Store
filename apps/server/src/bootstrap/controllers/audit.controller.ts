import {Body,Controller,Get,Header,Inject,Patch,Query,Req} from '@nestjs/common';
import type {FastifyRequest} from 'fastify';
import type {Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import type {Auth} from '../../modules/identity/session.js';
import {requireAdmin} from '../../modules/identity/permissions.js';
import {parse} from '../../platform/problem.js';
import {auditQuery,auditPreferences,listAudit,readAuditPreferences,updateAuditPreferences} from '../../modules/audit/history.js';
import {DB,AUTH} from '../tokens.js';

@Controller()
export class AuditController {
 constructor(@Inject(DB) private readonly db:Kysely<Schema>,@Inject(AUTH) private readonly auth:Auth){}
 @Get('api/v1/settings/audit') @Header('Cache-Control','no-store')
 async history(@Req() req:FastifyRequest,@Query() query:unknown){requireAdmin(await this.auth.require(req));return listAudit(this.db,parse(auditQuery,query));}
 @Get('api/v1/settings/audit/columns') @Header('Cache-Control','no-store')
 async columns(@Req() req:FastifyRequest){const actor=await this.auth.require(req);requireAdmin(actor);return readAuditPreferences(this.db,actor.id);}
 @Patch('api/v1/settings/audit/columns') @Header('Cache-Control','no-store')
 async saveColumns(@Req() req:FastifyRequest,@Body() body:unknown){this.auth.checkOrigin(req);const actor=await this.auth.require(req);requireAdmin(actor);return updateAuditPreferences(this.db,actor.id,parse(auditPreferences,body));}
}

import {Body,Controller,Get,HttpCode,Inject,Post,Req,Res} from '@nestjs/common';
import type {FastifyRequest,FastifyReply} from 'fastify';
import type {Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {parse} from '../../platform/problem.js';
import type {Auth} from '../../modules/identity/session.js';
import {requireAdmin} from '../../modules/identity/permissions.js';
import {commitPartyImport,partyImportCommitInput,partyImportInput,partyImportTemplate,previewPartyImport,type PartyImportKind} from '../../modules/parties/party-import.js';
import {AUTH,DB} from '../tokens.js';
@Controller()
export class PartyImportController{
 constructor(@Inject(DB) private readonly db:Kysely<Schema>,@Inject(AUTH) private readonly auth:Auth){}
 private async template(req:FastifyRequest,reply:FastifyReply,kind:PartyImportKind){
  requireAdmin(await this.auth.require(req));
  const file=await partyImportTemplate(kind);
  return reply.type(file.type).header('content-disposition','attachment; filename="'+(kind==='customers'?'KhachHang':'NhaCungCap')+'_Mau.xlsx"').send(file.body);
 }
 private async preview(req:FastifyRequest,body:unknown,kind:PartyImportKind){
  this.auth.checkOrigin(req);requireAdmin(await this.auth.require(req));
  return previewPartyImport(this.db,kind,parse(partyImportInput,body));
 }
 private async commit(req:FastifyRequest,body:unknown,kind:PartyImportKind){
  this.auth.checkOrigin(req);const actor=await this.auth.require(req);requireAdmin(actor);
  return commitPartyImport(this.db,actor.id,kind,parse(partyImportCommitInput,body));
 }
 @Get('api/v1/customers/import-template') customerTemplate(@Req() req:FastifyRequest,@Res() reply:FastifyReply){return this.template(req,reply,'customers');}
 @Post('api/v1/customers/import/preview') @HttpCode(200) customerPreview(@Req() req:FastifyRequest,@Body() body:unknown){return this.preview(req,body,'customers');}
 @Post('api/v1/customers/import/commit') @HttpCode(200) customerCommit(@Req() req:FastifyRequest,@Body() body:unknown){return this.commit(req,body,'customers');}
 @Get('api/v1/suppliers/import-template') supplierTemplate(@Req() req:FastifyRequest,@Res() reply:FastifyReply){return this.template(req,reply,'suppliers');}
 @Post('api/v1/suppliers/import/preview') @HttpCode(200) supplierPreview(@Req() req:FastifyRequest,@Body() body:unknown){return this.preview(req,body,'suppliers');}
 @Post('api/v1/suppliers/import/commit') @HttpCode(200) supplierCommit(@Req() req:FastifyRequest,@Body() body:unknown){return this.commit(req,body,'suppliers');}
}

import {Body,Controller,Get,Post,HttpCode,Inject,Query,Req,Res} from '@nestjs/common';
import type {FastifyRequest,FastifyReply} from 'fastify';
import type {Kysely} from 'kysely';
import {createHash} from 'node:crypto';
import type {z} from 'zod';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {DB,ORIGIN_AUTH} from '../tokens.js';
import type {OriginAuth} from '../../modules/origin-integration/auth.js';
import {catalogPageInput,checkoutInput,originCatalogPage,originCatalogChanges,validateOriginCheckout} from '../../modules/origin-integration/catalog.js';
function parseInput<T>(schema:z.ZodType<T>,value:unknown):T{const p=schema.safeParse(value);if(!p.success)throw new Problem(400,'INVALID_REQUEST','Invalid integration request');return p.data;}
@Controller('api/v1/integration/origin')
export class OriginCatalogController{
 constructor(@Inject(DB)private readonly db:Kysely<Schema>,@Inject(ORIGIN_AUTH)private readonly auth:OriginAuth){}
 @Get('catalog')async catalog(@Req()req:FastifyRequest,@Res({passthrough:true})reply:FastifyReply,@Query()query:unknown){
  const actor=await this.auth.requireOriginIntegration(req,reply,'catalog.read'),input=parseInput(catalogPageInput,query);
  const tag=typeof req.headers['if-none-match']==='string'?req.headers['if-none-match']:'';
  const replay=/^"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.[a-f0-9]{64}"$/u.exec(tag)?.[1];
  let result;
  try {
   try{result=await originCatalogPage(this.db,actor.clientId,input,input.cursor?undefined:replay);}catch(error){if(input.cursor||!replay||!(error instanceof Problem)||error.status!==410)throw error;result=await originCatalogPage(this.db,actor.clientId,input);}
  }catch(error){
   // The machine rate guard handles its own 429; the snapshot capacity guard needs an independent retry header.
   if(error instanceof Problem&&error.status===429)reply.header('retry-after','60');
   throw error;
  }
  const etag='"'+result.snapshotId+'.'+createHash('sha256').update(JSON.stringify(result.page)).digest('hex')+'"';reply.header('etag',etag);
  if(tag===etag){reply.code(304);return undefined;}return result.page;
 }
 @Get('catalog/changes')async changes(@Req()req:FastifyRequest,@Res({passthrough:true})reply:FastifyReply,@Query()query:unknown){const actor=await this.auth.requireOriginIntegration(req,reply,'catalog.read');return originCatalogChanges(this.db,actor.clientId,parseInput(catalogPageInput,query));}
 @Post('checkout/validate')@HttpCode(200)async validate(@Req()req:FastifyRequest,@Res({passthrough:true})reply:FastifyReply,@Body()body:unknown){await this.auth.requireOriginIntegration(req,reply,'catalog.read');return validateOriginCheckout(this.db,parseInput(checkoutInput,body));}
}

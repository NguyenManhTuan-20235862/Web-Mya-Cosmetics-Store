import {Body,Controller,Get,Header,Inject,Param,Patch,Req} from '@nestjs/common';
import type {FastifyRequest} from 'fastify';
import type {Kysely} from 'kysely';
import {z} from 'zod';
import {copyDraft,copyKind} from '../../modules/document-metadata/copy.js';
import {metadataKind,patchMetadata,readMetadata} from '../../modules/document-metadata/edit.js';
import {requireAdmin,requirePermissions} from '../../modules/identity/permissions.js';
import type {Auth} from '../../modules/identity/session.js';
import type {Schema} from '../../platform/db.js';
import {parse,Problem} from '../../platform/problem.js';
import {AUTH,DB,LOCAL_BOOKING_POS} from '../tokens.js';

@Controller()
export class DocumentMetadataController {
  constructor(@Inject(DB) private readonly db:Kysely<Schema>,@Inject(AUTH) private readonly auth:Auth,@Inject(LOCAL_BOOKING_POS) private readonly enabled:boolean){}
  private available(){if(!this.enabled)throw new Problem(404,'FEATURE_UNAVAILABLE','Chưa bật module bán hàng.');}
  @Get('api/v1/sales-documents/:kind/:id/metadata') @Header('Cache-Control','no-store')
  async metadata(@Req() req:FastifyRequest,@Param('kind') kind:string,@Param('id') id:string){
    this.available();requireAdmin(await this.auth.require(req));
    return readMetadata(this.db,parse(metadataKind,kind),parse(z.uuid(),id));
  }
  @Patch('api/v1/sales-documents/:kind/:id/metadata') @Header('Cache-Control','no-store')
  async patch(@Req() req:FastifyRequest,@Param('kind') kind:string,@Param('id') id:string,@Body() body:unknown){
    this.available();this.auth.checkOrigin(req);const actor=await this.auth.require(req);requireAdmin(actor);
    return patchMetadata(this.db,actor.id,parse(metadataKind,kind),parse(z.uuid(),id),body);
  }
  @Get('api/v1/sales-documents/:kind/:id/copy-draft') @Header('Cache-Control','no-store')
  async copy(@Req() req:FastifyRequest,@Param('kind') kind:string,@Param('id') id:string){
    this.available();const actor=await this.auth.require(req),k=parse(copyKind,kind);
    if(k==='BOOKING')requirePermissions(actor,'booking.view','booking.create','product.view','product.saleprice.view');
    else if(k==='POS_INVOICE')requirePermissions(actor,'invoice.view','invoice.create','invoice.payment.collect','product.view','product.saleprice.view','customer.view','finance.revenue.view');
    else requireAdmin(actor);
    return copyDraft(this.db,k,parse(z.uuid(),id),actor);
  }
}

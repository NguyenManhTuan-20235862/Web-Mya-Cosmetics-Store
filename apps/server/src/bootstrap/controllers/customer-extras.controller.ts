import {Body,Controller,Delete,Get,Header,Inject,Param,Put,Query,Req,Res} from '@nestjs/common';
import type {FastifyReply,FastifyRequest} from 'fastify';
import type {Kysely} from 'kysely';
import {z} from 'zod';
import {requireAdmin} from '../../modules/identity/permissions.js';
import type {Auth} from '../../modules/identity/session.js';
import {customerVersion} from '../../modules/parties/customer-profile.js';
import {changeCustomerPhoto,customerPhoto} from '../../modules/parties/customer-photo.js';
import {customerSalesPeriod} from '../../modules/parties/customer-sales-period.js';
import type {Schema} from '../../platform/db.js';
import type {Storage} from '../../platform/storage.js';
import {parse} from '../../platform/problem.js';
import {AUTH,DB,STORAGE} from '../tokens.js';

const version=z.strictObject({expectedVersion:z.coerce.number().pipe(customerVersion)});
@Controller()
export class CustomerExtrasController {
  constructor(@Inject(DB) private readonly db:Kysely<Schema>,@Inject(AUTH) private readonly auth:Auth,@Inject(STORAGE) private readonly storage:Storage){}
  @Get('api/v1/customers/:id/photo') @Header('Cache-Control','private, no-store')
  async getCustomerPhoto(@Req() req:FastifyRequest,@Param('id') id:string,@Res() reply:FastifyReply){
    await this.auth.require(req,'customer.view','customer.sensitive.view');
    const photo=await customerPhoto(this.db,this.storage,parse(z.uuid(),id));
    return reply.type(photo.type).send(photo.bytes);
  }
  @Put('api/v1/customers/:id/photo') @Header('Cache-Control','no-store')
  async putCustomerPhoto(@Req() req:FastifyRequest,@Param('id') id:string,@Query() query:unknown,@Body() body:unknown){
    this.auth.checkOrigin(req);
    const actor=await this.auth.require(req,'customer.view','customer.sensitive.view','customer.edit');
    return changeCustomerPhoto(this.db,this.storage,actor.id,parse(z.uuid(),id),parse(version,query).expectedVersion,{bytes:body,type:req.headers['content-type']});
  }
  @Delete('api/v1/customers/:id/photo') @Header('Cache-Control','no-store')
  async deleteCustomerPhoto(@Req() req:FastifyRequest,@Param('id') id:string,@Query() query:unknown){
    this.auth.checkOrigin(req);
    const actor=await this.auth.require(req,'customer.view','customer.sensitive.view','customer.edit');
    return changeCustomerPhoto(this.db,this.storage,actor.id,parse(z.uuid(),id),parse(version,query).expectedVersion);
  }
  @Get('api/v1/customers/:id/sales-period') @Header('Cache-Control','no-store')
  async salesPeriod(@Req() req:FastifyRequest,@Param('id') id:string,@Query() query:unknown){
    requireAdmin(await this.auth.require(req,'customer.view'));
    return customerSalesPeriod(this.db,parse(z.uuid(),id),query);
  }
}

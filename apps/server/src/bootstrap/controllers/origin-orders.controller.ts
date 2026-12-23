import {Body,Controller,Get,HttpCode,Inject,Param,Post,Req,Res} from '@nestjs/common';
import type {FastifyRequest,FastifyReply} from 'fastify';
import type {Kysely} from 'kysely';
import {z} from 'zod';
import {DB,ORIGIN_AUTH} from '../tokens.js';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import type {OriginAuth} from '../../modules/origin-integration/auth.js';
import {orderInput,cancelInput,originOrderId,createOriginOrder,lookupOriginOrder,cancelOriginOrder} from '../../modules/origin-integration/orders.js';
const invalid=()=>new Problem(400,'INVALID_REQUEST','Invalid request');
function validate<T>(schema:z.ZodType<T>,value:unknown){const result=schema.safeParse(value);if(!result.success)throw invalid();return result.data;}
function key(req:FastifyRequest){return validate(z.uuid().toLowerCase(),req.headers['idempotency-key']);}
@Controller('api/v1/integration/origin')
export class OriginOrdersController {
 constructor(@Inject(DB) private readonly db:Kysely<Schema>,@Inject(ORIGIN_AUTH) private readonly auth:OriginAuth){}
 @Post('orders') @HttpCode(201)
 async create(@Req() req:FastifyRequest,@Res({passthrough:true}) reply:FastifyReply,@Body() body:unknown){const principal=await this.auth.requireOriginIntegration(req,reply,'orders.write');const requestKey=key(req);if(body&&typeof body==='object'&&!('shippingFeeVnd' in body))throw new Problem(422,'SHIPPING_FEE_REQUIRED','Shipping fee required');const result=await createOriginOrder(this.db,principal,requestKey,validate(orderInput,body));reply.code(result.replay?200:201);return result.response;}
 @Get('orders/:originOrderId')
 async get(@Req() req:FastifyRequest,@Res({passthrough:true}) reply:FastifyReply,@Param('originOrderId') id:string){const principal=await this.auth.requireOriginIntegration(req,reply,'orders.read');return lookupOriginOrder(this.db,principal.clientId,validate(originOrderId,id));}
 @Post('orders/:originOrderId/cancel') @HttpCode(200)
 async cancel(@Req() req:FastifyRequest,@Res({passthrough:true}) reply:FastifyReply,@Param('originOrderId') id:string,@Body() body:unknown){const principal=await this.auth.requireOriginIntegration(req,reply,'orders.write');const result=await cancelOriginOrder(this.db,principal,key(req),validate(originOrderId,id),validate(cancelInput,body));return {originOrderId:result.originOrderId,webStatus:result.webStatus,version:result.version};}
}

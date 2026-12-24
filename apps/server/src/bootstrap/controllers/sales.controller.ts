import {canReadBookingDemand} from '../../modules/catalog/booking-demand.js';
import {changeSeller,sellerChangeInput} from '../../modules/document-seller/seller.js';
import { posCustomerQuery, posCustomers, posItemQuery, posItems, posOptions } from '../../modules/sales/pos-picker.js';
import { receiveSalesReturn, receiveSalesReturnInput } from '../../modules/sales/return-post.js';
import { confirmSalesRefund, salesRefundInput, salesRefundOptions } from '../../modules/sales/return-refund.js';
import { returnOptions } from '../../modules/sales/return-source.js';
import { listSalesReturns, readSalesReturn, salesReturnQuery } from '../../modules/sales/return-directory.js';
import { invoiceQuery, listInvoices, readInvoice } from '../../modules/sales/invoice-directory.js';
import { checkoutPos, posCheckoutInput } from '../../modules/sales/pos-source.js';
import { Body, Controller, Get, Header, HttpCode, Inject, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { hasPermission, requireAdmin, requirePermissions, forbidden } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import { DB, AUTH, LOCAL_BOOKING_POS } from '../tokens.js';

@Controller()
export class SalesController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(LOCAL_BOOKING_POS) private readonly localBookingPos: boolean,
  ) {}

  private async invoiceAdmin(req: FastifyRequest, writes = false) {
    if (!this.localBookingPos) throw new Problem(404,'INVOICE_DISABLED','Chưa bật module bán hàng.');
    if (writes) this.auth.checkOrigin(req);
    const actor=await this.auth.require(req);
    requireAdmin(actor);
    return actor;
  }

  private async counterAccess(req: FastifyRequest, writes = false) {
    if (!this.localBookingPos) throw new Problem(404, 'INVOICE_DISABLED', 'Chưa bật module bán hàng.');
    if (writes) this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requirePermissions(actor,'invoice.view','product.view','product.saleprice.view','customer.view','finance.revenue.view');
    return actor;
  }
  private async counterCheckout(req: FastifyRequest, writes = false) {
    const actor = await this.counterAccess(req,writes);
    requirePermissions(actor,'invoice.create','invoice.payment.collect');
    return actor;
  }

  @Post('api/v1/pos/checkout') @HttpCode(200) @Header('Cache-Control','no-store')
  async postPosCheckout(@Req() req: FastifyRequest,@Body() body:unknown) {
    const actor=await this.counterCheckout(req,true);
    const input=parse(posCheckoutInput,body);
    const discounted=[input.documentDiscount,...input.lines.map(line=>line.discount)].some(rule=>rule&&rule.value!=='0');
    if(actor.role!=='ADMIN' && (input.allowReceivable||discounted)) throw forbidden();
    return checkoutPos(this.db,actor.id,input);
  }


  @Get('api/v1/pos/options') @Header('Cache-Control','no-store')
  async posChoices(@Req() req: FastifyRequest) {
    await this.counterCheckout(req);
    return posOptions(this.db);
  }

  @Get('api/v1/pos/items') @Header('Cache-Control','no-store')
  async posItemChoices(@Req() req: FastifyRequest,@Query() query:unknown) {
    const actor=await this.counterCheckout(req);
    return posItems(this.db,parse(posItemQuery,query),await canReadBookingDemand(this.db,actor,this.localBookingPos));
  }

  @Get('api/v1/pos/customers') @Header('Cache-Control','no-store')
  async posCustomerChoices(@Req() req: FastifyRequest,@Query() query:unknown) {
    await this.counterCheckout(req);
    return posCustomers(this.db,parse(posCustomerQuery,query).q);
  }

  @Post('api/v1/sales-returns') @HttpCode(200) @Header('Cache-Control','no-store')
  async receiveReturn(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.invoiceAdmin(req,true);
    return receiveSalesReturn(this.db,actor.id,parse(receiveSalesReturnInput,body));
  }

  @Get('api/v1/sales-returns/:id/refund-options') @Header('Cache-Control','no-store')
  async refundOptions(@Req() req:FastifyRequest,@Param('id') id:string) {
    await this.invoiceAdmin(req);
    return salesRefundOptions(this.db,parse(z.uuid(),id));
  }

  @Post('api/v1/sales-returns/:id/refunds') @HttpCode(200) @Header('Cache-Control','no-store')
  async confirmRefund(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.invoiceAdmin(req,true);
    return confirmSalesRefund(this.db,actor.id,parse(z.uuid(),id),parse(salesRefundInput,body));
  }

  @Get('api/v1/sales-returns') @Header('Cache-Control','no-store')
  async salesReturns(@Req() req:FastifyRequest,@Query() query:unknown) {
    await this.invoiceAdmin(req);
    return listSalesReturns(this.db,parse(salesReturnQuery,query));
  }

  @Get('api/v1/sales-returns/:id') @Header('Cache-Control','no-store')
  async salesReturn(@Req() req:FastifyRequest,@Param('id') id:string) {
    await this.invoiceAdmin(req);
    return readSalesReturn(this.db,parse(z.uuid(),id));
  }

  @Get('api/v1/invoices') @Header('Cache-Control','no-store')
  async invoices(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor=await this.counterAccess(req);
    const scope=hasPermission(actor,'invoice.view.others')?undefined:actor.id;
    const parsed=parse(invoiceQuery,query);
    const canReadBookingLink=hasPermission(actor,'booking.view')&&hasPermission(actor,'booking.view.others');
    if(parsed.bookingCode&&!canReadBookingLink) throw forbidden();
    const result=await listInvoices(this.db,parsed,scope);
    return canReadBookingLink?result:{...result,items:result.items.map(row=>({...row,bookingCode:null}))};
  }

  @Get('api/v1/invoices/:id/sales-return-options') @Header('Cache-Control','no-store')
  async salesReturnOptions(@Req() req:FastifyRequest,@Param('id') id:string) {
    await this.invoiceAdmin(req);
    return returnOptions(this.db,parse(z.uuid(),id));
  }

  @Patch('api/v1/invoices/:id/seller')
  async invoiceSeller(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown){
    const actor=await this.invoiceAdmin(req,true);
    return changeSeller(this.db,actor.id,'invoice',parse(z.uuid(),id),parse(sellerChangeInput,body));
  }

  @Get('api/v1/invoices/:id') @Header('Cache-Control','no-store')
  async invoice(@Req() req: FastifyRequest,@Param('id') id: string) {
    const actor=await this.counterAccess(req);
    const scope=hasPermission(actor,'invoice.view.others')?undefined:actor.id;
    const invoice=await readInvoice(this.db,parse(z.uuid(),id),scope);
    const canReadBookingLink=hasPermission(actor,'booking.view')&&hasPermission(actor,'booking.view.others');
    return actor.role==='ADMIN'?invoice:{...invoice,receivableVnd:null,bookingCode:canReadBookingLink?invoice.bookingCode:null};
  }
}

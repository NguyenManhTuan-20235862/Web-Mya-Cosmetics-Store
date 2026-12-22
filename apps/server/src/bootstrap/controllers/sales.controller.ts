import { posCustomerQuery, posCustomers, posItemQuery, posItems, posOptions } from '../../modules/sales/pos-picker.js';
import { receiveSalesReturn, receiveSalesReturnInput } from '../../modules/sales/return-post.js';
import { confirmSalesRefund, salesRefundInput, salesRefundOptions } from '../../modules/sales/return-refund.js';
import { returnOptions } from '../../modules/sales/return-source.js';
import { listSalesReturns, readSalesReturn, salesReturnQuery } from '../../modules/sales/return-directory.js';
import { invoiceQuery, listInvoices, readInvoice } from '../../modules/sales/invoice-directory.js';
import { checkoutPos, posCheckoutInput } from '../../modules/sales/pos-source.js';
import { Body, Controller, Get, Header, HttpCode, Inject, Param, Post, Query, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { requireAdmin } from '../../modules/identity/permissions.js';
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
    if (!this.localBookingPos) throw new Problem(404,'INVOICE_DISABLED','Hóa đơn chỉ bật trên môi trường thử cô lập.');
    if (writes) this.auth.checkOrigin(req);
    const actor=await this.auth.require(req);
    requireAdmin(actor);
    return actor;
  }

  @Post('api/v1/pos/checkout') @HttpCode(200) @Header('Cache-Control','no-store')
  async postPosCheckout(@Req() req: FastifyRequest,@Body() body:unknown) {
    const actor=await this.invoiceAdmin(req,true);
    return checkoutPos(this.db,actor.id,parse(posCheckoutInput,body));
  }


  @Get('api/v1/pos/options') @Header('Cache-Control','no-store')
  async posChoices(@Req() req: FastifyRequest) {
    await this.invoiceAdmin(req);
    return posOptions(this.db);
  }

  @Get('api/v1/pos/items') @Header('Cache-Control','no-store')
  async posItemChoices(@Req() req: FastifyRequest,@Query() query:unknown) {
    await this.invoiceAdmin(req);
    return posItems(this.db,parse(posItemQuery,query));
  }

  @Get('api/v1/pos/customers') @Header('Cache-Control','no-store')
  async posCustomerChoices(@Req() req: FastifyRequest,@Query() query:unknown) {
    await this.invoiceAdmin(req);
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
    await this.invoiceAdmin(req);
    return listInvoices(this.db,parse(invoiceQuery,query));
  }

  @Get('api/v1/invoices/:id/sales-return-options') @Header('Cache-Control','no-store')
  async salesReturnOptions(@Req() req:FastifyRequest,@Param('id') id:string) {
    await this.invoiceAdmin(req);
    return returnOptions(this.db,parse(z.uuid(),id));
  }

  @Get('api/v1/invoices/:id') @Header('Cache-Control','no-store')
  async invoice(@Req() req: FastifyRequest,@Param('id') id: string) {
    await this.invoiceAdmin(req);
    return readInvoice(this.db,parse(z.uuid(),id));
  }
}

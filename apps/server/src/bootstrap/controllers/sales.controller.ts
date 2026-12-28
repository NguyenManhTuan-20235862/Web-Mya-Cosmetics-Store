import {requireExportReauth} from '../../modules/identity/export-security.js';
import {quickReturnInput,receiveQuickReturn} from '../../modules/sales/quick-return.js';
import {exchangeSalesReturn,exchangeInput,confirmExchangeRefund,exchangeRefundInput,exchangeSource,exchangeSourceInput,previewExchange,exchangePreviewInput} from '../../modules/sales-exchange/exchange.js';
import {assertPosInvoice,assertShipment,shipmentOwner} from '../../modules/identity/sales-document-scope.js';
import {canReadBookingDemand} from '../../modules/catalog/booking-demand.js';
import {changeSeller,sellerChangeInput} from '../../modules/document-seller/seller.js';
import { posCustomerQuery, posCustomers, posItemQuery, posItems, posOptions } from '../../modules/sales/pos-picker.js';
import { receiveSalesReturn, receiveSalesReturnInput } from '../../modules/sales/return-post.js';
import { confirmSalesRefund, salesRefundInput, salesRefundOptions } from '../../modules/sales/return-refund.js';
import { returnOptions } from '../../modules/sales/return-source.js';
import { exportSalesReturns, listSalesReturns, readSalesReturn, salesReturnExportInput, salesReturnFilterOptions, salesReturnQuery } from '../../modules/sales/return-directory.js';
import { exportInvoices, invoiceExportInput, invoiceFilterOptions, invoiceQuery, listInvoices, readInvoice, type InvoiceDirectoryAccess, type InvoiceFilters } from '../../modules/sales/invoice-directory.js';
import {sourceDetailQuery} from '../../modules/sales/sales-directory-query.js';
import { checkoutPos, posCheckoutInput } from '../../modules/sales/pos-source.js';
import { Body, Controller, Get, Header, HttpCode, Inject, Param, Patch, Post, Query, Req, Res } from '@nestjs/common';
import type { FastifyRequest, FastifyReply } from 'fastify';
import {sql,type Kysely } from 'kysely';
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
    if(actor.role!=='ADMIN' && (input.allowReceivable||discounted||input.lines.some(l=>l.overrideUnitPriceVnd!==undefined))) throw forbidden();
    return checkoutPos(this.db,actor.id,input);
  }


  @Get('api/v1/pos/options') @Header('Cache-Control','no-store')
  async posChoices(@Req() req: FastifyRequest) {
    const actor=await this.counterAccess(req);
    requirePermissions(actor,'invoice.create');
    if(!hasPermission(actor,'shipment.create'))requirePermissions(actor,'invoice.payment.collect');
    return posOptions(this.db);
  }

  @Get('api/v1/pos/items') @Header('Cache-Control','no-store')
  async posItemChoices(@Req() req: FastifyRequest,@Query() query:unknown) {
    const actor=await this.counterAccess(req);
    requirePermissions(actor,'invoice.create');
    if(!hasPermission(actor,'shipment.create'))requirePermissions(actor,'invoice.payment.collect');
    return posItems(this.db,parse(posItemQuery,query),await canReadBookingDemand(this.db,actor,this.localBookingPos),actor.role==='ADMIN');
  }

  @Get('api/v1/pos/customers') @Header('Cache-Control','no-store')
  async posCustomerChoices(@Req() req: FastifyRequest,@Query() query:unknown) {
    const actor=await this.counterAccess(req);
    requirePermissions(actor,'invoice.create');
    if(!hasPermission(actor,'shipment.create'))requirePermissions(actor,'invoice.payment.collect');
    return posCustomers(this.db,parse(posCustomerQuery,query).q);
  }

  private async exchangeAccess(req:FastifyRequest,writes=false){
    const actor=await this.counterAccess(req,writes);
    requirePermissions(actor,'sales_return.view','sales_return.create');
    return actor;
  }
  private async exchangeSourceAccess(actor:Awaited<ReturnType<SalesController['exchangeAccess']>>,input:{sourceKind:'POS'|'DELIVERY';invoiceId:string}) {
    if(input.sourceKind==='POS')await assertPosInvoice(this.db,input.invoiceId,actor);
    else {requirePermissions(actor,'shipment.view');await assertShipment(this.db,input.invoiceId,actor,true);}
  }

  @Get('api/v1/sales-returns/exchange-options') @Header('Cache-Control','no-store')
  async exchangeOptions(@Req() req:FastifyRequest) {
    const actor=await this.exchangeAccess(req);
    const options=await posOptions(this.db);
    const funds=actor.role==='ADMIN'?(await sql<{id:string;name:string;kind:'CASH'|'BANK'}>`select id,name,kind from cashbook_cash_accounts where active order by kind,name,id`.execute(this.db)).rows:[];
    return {...options,funds};
  }

  @Get('api/v1/sales-returns/exchange-items') @Header('Cache-Control','no-store')
  async exchangeItems(@Req() req:FastifyRequest,@Query() query:unknown) {
    await this.exchangeAccess(req);
    return posItems(this.db,parse(posItemQuery,query),false);
  }

  @Get('api/v1/sales-returns/exchange-source') @Header('Cache-Control','no-store')
  async getExchangeSource(@Req() req:FastifyRequest,@Query() query:unknown) {
    const actor=await this.exchangeAccess(req),input=parse(exchangeSourceInput,query);
    await this.exchangeSourceAccess(actor,input);
    return exchangeSource(this.db,input);
  }

  @Post('api/v1/sales-returns/exchange-preview') @HttpCode(200) @Header('Cache-Control','no-store')
  async exchangePreview(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.exchangeAccess(req,true),input=parse(exchangePreviewInput,body);
    await this.exchangeSourceAccess(actor,input);
    return previewExchange(this.db,input,shipmentOwner(actor));
  }

  @Post('api/v1/sales-returns/quick') @HttpCode(200) @Header('Cache-Control','no-store')
  async quickReturn(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.invoiceAdmin(req,true);
    return receiveQuickReturn(this.db,actor.id,parse(quickReturnInput,body));
  }

  @Post('api/v1/sales-returns/exchange') @HttpCode(200) @Header('Cache-Control','no-store')
  async exchange(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.counterAccess(req,true);
    requirePermissions(actor,'sales_return.view','sales_return.create');
    const input=parse(exchangeInput,body);
    if(actor.role!=='ADMIN'&&input.refundAccountId)throw forbidden();
    if(input.sourceKind==='POS')await assertPosInvoice(this.db,input.invoiceId,actor);
    else requirePermissions(actor,'shipment.view');
    return exchangeSalesReturn(this.db,actor.id,input,shipmentOwner(actor));
  }

  @Post('api/v1/sales-returns/exchanges/:id/refund') @HttpCode(200) @Header('Cache-Control','no-store')
  async exchangeRefund(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.invoiceAdmin(req,true);
    return confirmExchangeRefund(this.db,actor.id,parse(z.uuid(),id),parse(exchangeRefundInput,body));
  }
  @Post('api/v1/sales-returns') @HttpCode(200) @Header('Cache-Control','no-store')
  async receiveReturn(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.counterAccess(req,true);
    requirePermissions(actor,'sales_return.view','sales_return.create');
    const input=parse(receiveSalesReturnInput,body);
    if(actor.role!=='ADMIN')await assertPosInvoice(this.db,input.invoiceId,actor);
    return receiveSalesReturn(this.db,actor.id,input);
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
    const actor=await this.counterAccess(req);
    requirePermissions(actor,'sales_return.view');
    return listSalesReturns(this.db,parse(salesReturnQuery,query),actor.id,actor);
  }

  @Get('api/v1/sales-returns/filter-options') @Header('Cache-Control','no-store')
  async returnListOptions(@Req() req:FastifyRequest) {
    const actor=await this.counterAccess(req);
    requirePermissions(actor,'sales_return.view');
    return salesReturnFilterOptions(this.db,actor);
  }

  @Post('api/v1/sales-returns/export') @HttpCode(200) @Header('Cache-Control','no-store')
  async salesReturnExport(@Req() req:FastifyRequest,@Res() reply:FastifyReply,@Body() body:unknown) {
    const actor=await this.invoiceAdmin(req,true);
    await requireExportReauth(this.db,this.auth,req);
    const file=await exportSalesReturns(this.db,actor.id,parse(salesReturnExportInput,body));
    return reply.type(file.type).header('Content-Disposition','attachment; filename="'+file.name+'"').send(file.body);
  }

  @Get('api/v1/sales-returns/:id') @Header('Cache-Control','no-store')
  async salesReturn(@Req() req:FastifyRequest,@Param('id') id:string,@Query() query:unknown) {
    const actor=await this.counterAccess(req);
    requirePermissions(actor,'sales_return.view');
    return readSalesReturn(this.db,parse(z.uuid(),id),actor.id,parse(sourceDetailQuery,query).sourceKind,actor);
  }

  private invoiceListAccess(actor:Awaited<ReturnType<SalesController['counterAccess']>>,filters?:InvoiceFilters):InvoiceDirectoryAccess {
    const admin=actor.role==='ADMIN';
    const bookingLink=hasPermission(actor,'booking.view')&&hasPermission(actor,'booking.view.others');
    const allowNote=hasPermission(actor,'customer.sensitive.view');
    if(filters&&(filters.bookingCode&&!bookingLink||filters.note&&!allowNote||
      (!hasPermission(actor,'sales_return.view')&&filters.hasReturn!==undefined)||(!hasPermission(actor,'shipment.view')&&(filters.shipmentStates?.length||filters.provinceCode||filters.wardCode))))throw forbidden();
    return {actorId:actor.id,ownerId:hasPermission(actor,'invoice.view.others')?undefined:actor.id,
      allowDelivery:hasPermission(actor,'shipment.view'),deliveryOwner:shipmentOwner(actor),admin,bookingLink,allowNote,allowInactiveProducts:hasPermission(actor,'product.inactive.view'),allowReturnInfo:hasPermission(actor,'sales_return.view')};
  }

  @Get('api/v1/invoices') @Header('Cache-Control','no-store')
  async invoices(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor=await this.counterAccess(req);
    const parsed=parse(invoiceQuery,query);
    return listInvoices(this.db,parsed,this.invoiceListAccess(actor,parsed));
  }

  @Get('api/v1/invoices/filter-options') @Header('Cache-Control','no-store')
  async invoiceListOptions(@Req() req:FastifyRequest) {
    const actor=await this.counterAccess(req);
    return invoiceFilterOptions(this.db,this.invoiceListAccess(actor));
  }

  @Post('api/v1/invoices/export') @HttpCode(200) @Header('Cache-Control','no-store')
  async invoiceExport(@Req() req:FastifyRequest,@Res() reply:FastifyReply,@Body() body:unknown) {
    const actor=await this.counterAccess(req,true);
    requirePermissions(actor,'invoice.export');
    const parsed=parse(invoiceExportInput,body);
    const access=this.invoiceListAccess(actor,parsed.filters);
    await requireExportReauth(this.db,this.auth,req);
    const file=await exportInvoices(this.db,parsed,access);
    return reply.type(file.type).header('Content-Disposition','attachment; filename="'+file.name+'"').send(file.body);
  }

  @Get('api/v1/invoices/:id/sales-return-options') @Header('Cache-Control','no-store')
  async salesReturnOptions(@Req() req:FastifyRequest,@Param('id') id:string) {
    const actor=await this.counterAccess(req);
    requirePermissions(actor,'sales_return.view');
    if(actor.role!=='ADMIN')await assertPosInvoice(this.db,parse(z.uuid(),id),actor);
    return returnOptions(this.db,parse(z.uuid(),id));
  }

  @Patch('api/v1/invoices/:id/seller')
  async invoiceSeller(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown){
    const actor=await this.invoiceAdmin(req,true);
    return changeSeller(this.db,actor.id,'invoice',parse(z.uuid(),id),parse(sellerChangeInput,body));
  }

  @Get('api/v1/invoices/:id') @Header('Cache-Control','no-store')
  async invoice(@Req() req: FastifyRequest,@Param('id') id: string,@Query() query:unknown) {
    const actor=await this.counterAccess(req);
    return readInvoice(this.db,parse(z.uuid(),id),this.invoiceListAccess(actor),parse(sourceDetailQuery,query).sourceKind);
  }
}

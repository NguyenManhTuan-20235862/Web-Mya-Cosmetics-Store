import {requireExportReauth} from '../../modules/identity/export-security.js';
import {changeSeller,sellerChangeInput} from '../../modules/document-seller/seller.js';
import {carrierShortfallInput,recordCarrierShortfall} from '../../modules/delivery/carrier-shortfall.js';
import {confirmDeliveryRefund,deliveredReturnInput,deliveryRefundInput,deliveryRefundOptions,deliveryReturnOptions,receiveDeliveredReturn} from '../../modules/delivery/financial-returns.js';
import { createDeliveryInvoice, deliveryInput, deliverySettings, settingsInput, updateDeliverySettings } from '../../modules/delivery/create.js';
import { codInput, receiveReturn, returnInput, settleCod } from '../../modules/delivery/settlement.js';
import { codOptions, codOptionsQuery } from '../../modules/delivery/cod-options.js';
import { cancelDeliveryInvoice, cancelInput, transitionInput, transitionShipment } from '../../modules/delivery/workflow.js';
import { deliveryOverview, overviewQuery, exportDeliveryOverview, overviewExportInput } from '../../modules/delivery/overview.js';
import {activeAssignees,assignShipment,assignmentInput,assigneeQuery} from '../../modules/delivery/assignment.js';
import { listShipments, readShipment, shipmentQuery,shipmentExportInput,exportShipments,shipmentCreatorQuery,shipmentCreators } from '../../modules/delivery/directory.js';
import { Body, Controller, Get, Header, HttpCode, Inject, Param, Patch, Post, Query, Req,Res } from '@nestjs/common';
import type { FastifyRequest,FastifyReply } from 'fastify';
import { sql,type Kysely } from 'kysely';
import { z } from 'zod';
import {assertShipment,shipmentOwner,shipmentReadPermissions} from '../../modules/identity/sales-document-scope.js';
import { forbidden,hasPermission,requirePermissions,requireAdmin } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import { DB, AUTH, LOCAL_BOOKING_POS } from '../tokens.js';

@Controller()
export class DeliveryController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(LOCAL_BOOKING_POS) private readonly localBookingPos: boolean,
  ) {}

  private async deliveryAdmin(req: FastifyRequest,writes=false) {
    if(!this.localBookingPos) throw new Problem(404,'DELIVERY_DISABLED','Chưa bật module bán hàng.');
    if(writes) this.auth.checkOrigin(req);
    const actor=await this.auth.require(req);
    requireAdmin(actor);
    return actor;
  }


  private async deliveryAccess(req:FastifyRequest,permission:string,writes=false) {
    if(!this.localBookingPos) throw new Problem(404,'DELIVERY_DISABLED','Chưa bật module bán hàng.');
    if(writes) this.auth.checkOrigin(req);
    const actor=await this.auth.require(req);
    // Vận đơn luôn có điện thoại, địa chỉ người nhận nên cần cả quyền xem thông tin liên hệ.
    requirePermissions(actor,...shipmentReadPermissions,permission);
    return actor;
  }

  @Get('api/v1/settings/delivery') @Header('Cache-Control','no-store')
  async deliverySettings(@Req() req:FastifyRequest) {
    await this.deliveryAdmin(req);
    return deliverySettings(this.db);
  }


  @Post('api/v1/settings/delivery') @HttpCode(200) @Header('Cache-Control','no-store')
  async saveDeliverySettings(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.deliveryAdmin(req,true);
    return updateDeliverySettings(this.db,actor.id,parse(settingsInput,body));
  }


  @Patch('api/v1/delivery-invoices/:id/seller')
  async deliverySeller(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown){
    const actor=await this.deliveryAdmin(req,true);
    return changeSeller(this.db,actor.id,'delivery',parse(z.uuid(),id),parse(sellerChangeInput,body));
  }

  @Post('api/v1/delivery-invoices') @HttpCode(200) @Header('Cache-Control','no-store')
  async newDeliveryInvoice(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.deliveryAccess(req,'shipment.create',true);
    requirePermissions(actor,'invoice.create');
    const input=parse(deliveryInput,body);
    if(actor.role!=='ADMIN'){
      if([input.documentDiscount,...input.lines.map(l=>l.discount)].some(d=>d&&d.value!=='0')||input.lines.some(l=>l.overrideUnitPriceVnd!==undefined))throw forbidden();
      if(input.payments?.length)requirePermissions(actor,'invoice.payment.collect');
      if(input.bookingId)requirePermissions(actor,'booking.view');
    }
    return createDeliveryInvoice(this.db,actor.id,input,hasPermission(actor,'booking.view.others')?undefined:actor.id);
  }


  @Get('api/v1/delivery/payment-options') @Header('Cache-Control','no-store')
  async paymentOptions(@Req() req:FastifyRequest) {
    const actor=await this.deliveryAccess(req,'shipment.create');
    requirePermissions(actor,'invoice.payment.collect');
    const {rows:accounts}=await sql<{id:string;name:string;kind:'CASH'|'BANK';warehouseId:string|null;isDefault:boolean;active:boolean}>`select id,name,kind,warehouse_id as "warehouseId",is_default as "isDefault",active from cashbook_cash_accounts where active order by name,id`.execute(this.db);
    return {accounts};
  }

  @Get('api/v1/delivery/cod') @Header('Cache-Control','no-store')
  async deliveryCod(@Req() req:FastifyRequest,@Query() query:unknown) {
    await this.deliveryAdmin(req);
    return codOptions(this.db,parse(codOptionsQuery,query).q);
  }

  @Post('api/v1/delivery/cod') @HttpCode(200) @Header('Cache-Control','no-store')
  async receiveDeliveryCod(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.deliveryAdmin(req,true);
    return settleCod(this.db,actor.id,parse(codInput,body));
  }

  @Post('api/v1/shipments/:id/carrier-shortfall') @HttpCode(200) @Header('Cache-Control','no-store')
  async carrierShortfall(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown){
    const actor=await this.deliveryAdmin(req,true);
    return recordCarrierShortfall(this.db,actor.id,parse(z.uuid(),id),parse(carrierShortfallInput,body));
  }

  @Post('api/v1/shipments/:id/return') @HttpCode(200) @Header('Cache-Control','no-store')
  async receiveShipmentReturn(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.deliveryAccess(req,'shipment.process',true);
    return receiveReturn(this.db,actor.id,parse(z.uuid(),id),parse(returnInput,body),shipmentOwner(actor));
  }

  @Get('api/v1/shipments/:id/sales-return-options') @Header('Cache-Control','no-store')
  async deliverySalesReturnOptions(@Req() req:FastifyRequest,@Param('id') id:string) {
    const actor=await this.deliveryAccess(req,'sales_return.view');
    await assertShipment(this.db,parse(z.uuid(),id),actor);
    return deliveryReturnOptions(this.db,parse(z.uuid(),id),shipmentOwner(actor));
  }
  @Post('api/v1/shipments/:id/sales-returns') @HttpCode(200) @Header('Cache-Control','no-store')
  async deliverySalesReturn(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.deliveryAccess(req,'sales_return.create',true);
    return receiveDeliveredReturn(this.db,actor.id,parse(z.uuid(),id),parse(deliveredReturnInput,body),shipmentOwner(actor));
  }
  @Get('api/v1/delivery-sales-returns/:id/refund-options') @Header('Cache-Control','no-store')
  async deliverySalesRefundOptions(@Req() req:FastifyRequest,@Param('id') id:string) {
    await this.deliveryAdmin(req);
    return deliveryRefundOptions(this.db,parse(z.uuid(),id));
  }
  @Post('api/v1/delivery-sales-returns/:id/refunds') @HttpCode(200) @Header('Cache-Control','no-store')
  async deliverySalesRefund(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.deliveryAdmin(req,true);
    return confirmDeliveryRefund(this.db,actor.id,parse(z.uuid(),id),parse(deliveryRefundInput,body));
  }

  @Post('api/v1/shipments/:id/transitions') @HttpCode(200) @Header('Cache-Control','no-store')
  async moveShipment(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.deliveryAccess(req,'shipment.process',true);
    return transitionShipment(this.db,actor.id,parse(z.uuid(),id),parse(transitionInput,body),shipmentOwner(actor));
  }

  @Post('api/v1/delivery-invoices/:id/cancel') @HttpCode(200) @Header('Cache-Control','no-store')
  async cancelShipmentInvoice(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.deliveryAdmin(req,true);
    return cancelDeliveryInvoice(this.db,actor.id,parse(z.uuid(),id),parse(cancelInput,body));
  }

  @Get('api/v1/delivery/overview') @Header('Cache-Control','no-store')
  async deliveryDashboard(@Req() req:FastifyRequest,@Query() query:unknown) {
    await this.deliveryAdmin(req);
    return deliveryOverview(this.db,parse(overviewQuery,query));
  }

  @Post('api/v1/delivery/overview/export') @HttpCode(200) @Header('Cache-Control','no-store')
  async deliveryOverviewExport(@Req() req:FastifyRequest,@Res() reply:FastifyReply,@Body() body:unknown){
    const actor=await this.deliveryAdmin(req,true);
    await requireExportReauth(this.db,this.auth,req);
    const file=await exportDeliveryOverview(this.db,actor.id,parse(overviewExportInput,body));
    return reply.type(file.type).header('Content-Disposition','attachment; filename="'+file.name+'"').send(file.body);
  }

  @Get('api/v1/shipments') @Header('Cache-Control','no-store')
  async shipments(@Req() req:FastifyRequest,@Query() query:unknown) {
    const actor=await this.deliveryAccess(req,'shipment.view');
    return listShipments(this.db,parse(shipmentQuery,query),actor.id,shipmentOwner(actor));
  }


  @Get('api/v1/shipment-creators') @Header('Cache-Control','no-store')
  async shipmentCreatorOptions(@Req() req:FastifyRequest,@Query() query:unknown){
    const actor=await this.deliveryAccess(req,'shipment.view');
    return shipmentCreators(this.db,actor.id,parse(shipmentCreatorQuery,query),shipmentOwner(actor));
  }

  @Get('api/v1/shipment-assignees') @Header('Cache-Control','no-store')
  async shipmentAssignees(@Req() req:FastifyRequest,@Query() query:unknown) {
    await this.deliveryAdmin(req);
    return activeAssignees(this.db,parse(assigneeQuery,query));
  }

  @Post('api/v1/shipments/:id/assignment') @HttpCode(200) @Header('Cache-Control','no-store')
  async shipmentAssignment(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.deliveryAdmin(req,true);
    return assignShipment(this.db,actor.id,parse(z.uuid(),id),parse(assignmentInput,body));
  }

  @Post('api/v1/shipments/export') @HttpCode(200) @Header('Cache-Control','no-store')
  async shipmentExport(@Req() req:FastifyRequest,@Res() reply:FastifyReply,@Body() body:unknown) {
    const actor=await this.deliveryAdmin(req,true);
    await requireExportReauth(this.db,this.auth,req);
    const file=await exportShipments(this.db,actor.id,parse(shipmentExportInput,body));
    return reply.type(file.type).header('Content-Disposition','attachment; filename="'+file.name+'"').send(file.body);
  }

  @Get('api/v1/shipments/:id') @Header('Cache-Control','no-store')
  async shipment(@Req() req:FastifyRequest,@Param('id') id:string) {
    const actor=await this.deliveryAccess(req,'shipment.view');
    return readShipment(this.db,parse(z.uuid(),id),shipmentOwner(actor),actor.role==='ADMIN',{product:hasPermission(actor,'product.view'),inactive:hasPermission(actor,'product.inactive.view'),customer:hasPermission(actor,'customer.view')});
  }
}

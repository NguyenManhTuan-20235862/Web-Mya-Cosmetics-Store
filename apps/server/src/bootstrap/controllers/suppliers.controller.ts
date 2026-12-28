import {requireExportReauth} from '../../modules/identity/export-security.js';
import { administrativeAreasQuery, listAdministrativeAreas } from '../../modules/administrative-areas/catalog.js';
import { hasFinanceFilters, supplierMoneyFilterKeys } from '../../modules/parties/supplier-directory-filter.js';
import {supplierVoidInput,voidSupplierOperation} from '../../modules/cashbook/supplier-debt-reversal.js';
import { listSupplierDebt, postSupplierDebt, supplierDebtInput, supplierDebtQuery, supplierFinance, supplierFinanceQuery } from '../../modules/parties/supplier-debt.js';
import { Body, Controller, Get, Header, HttpCode, Inject, Param, Patch, Post, Put, Query, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { hasPermission, requireAdmin } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import { exportSuppliers, getSupplierListColumns, saveSupplierListColumns, supplierColumnsInput, supplierExportInput } from '../../modules/parties/supplier-export.js';
import { createSupplier, createSupplierGroup, listSupplierGroups, listSuppliers, readSupplier, supplierCreate, supplierGroupInput, supplierListQuery, supplierPatch, updateSupplier } from '../../modules/parties/suppliers.js';
import { listPurchaseReturns, purchaseReturnHistoryQuery } from '../../modules/receiving/purchase-return-directory.js';
import { listSupplierReceiptHistory, supplierReceiptHistoryQuery } from '../../modules/receiving/receipts.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import { DB, AUTH, LOCAL_BOOKING_POS } from '../tokens.js';

@Controller()
export class SuppliersController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(LOCAL_BOOKING_POS) private readonly localBookingPos: boolean,
  ) {}

  @Get('api/v1/suppliers') async supplierList(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'supplier.view');
    if(query && typeof query === 'object' && supplierMoneyFilterKeys.some(k=>Object.hasOwn(query,k)) &&
      (actor.role !== 'ADMIN' || !this.localBookingPos)) throw new Problem(403,'FORBIDDEN','Không có quyền lọc số tiền nhà cung cấp');
    return listSuppliers(this.db, parse(supplierListQuery, query), actor.role === 'ADMIN');
  }


  @Get('api/v1/suppliers/:id/purchase-returns')
  async supplierPurchaseReturns(@Req() req: FastifyRequest, @Param('id') id: string, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'supplier.view', 'purchase.return.view', 'purchase.view');
    const supplierId = parse(z.uuid(), id);
    const page = parse(purchaseReturnHistoryQuery, query);
    return listPurchaseReturns(this.db, actor, { ...page, status: ['RETURNED'] }, supplierId);
  }


  @Get('api/v1/suppliers/:id/receipts')
  async supplierReceipts(@Req() req: FastifyRequest, @Param('id') id: string, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'supplier.view', 'purchase.view');
    const { page } = parse(supplierReceiptHistoryQuery, query);
    return listSupplierReceiptHistory(this.db, parse(z.uuid(), id), page,
      hasPermission(actor, 'purchase.view.others') ? undefined : actor.id);
  }


  private async debtAdmin(req: FastifyRequest, write=false) {
    if(!this.localBookingPos) throw new Problem(404,'SUPPLIER_DEBT_DISABLED','Chưa bật module bán hàng.');
    if(write)this.auth.checkOrigin(req);
    const actor=await this.auth.require(req,'supplier.view');
    requireAdmin(actor);
    return actor;
  }

  @Get('api/v1/supplier-finance') @Header('Cache-Control','no-store')
  async finance(@Req() req: FastifyRequest,@Query() query:unknown) {
    await this.debtAdmin(req);
    return supplierFinance(this.db,parse(supplierFinanceQuery,query));
  }

  @Get('api/v1/suppliers/:id/debt') @Header('Cache-Control','no-store')
  async supplierDebt(@Req() req:FastifyRequest,@Param('id') id:string,@Query() query:unknown) {
    await this.debtAdmin(req);
    return listSupplierDebt(this.db,parse(z.uuid(),id),parse(supplierDebtQuery,query));
  }

  @Post('api/v1/suppliers/:id/debt') @HttpCode(200)
  async supplierDebtPost(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.debtAdmin(req,true);
    return postSupplierDebt(this.db,actor.id,parse(z.uuid(),id),parse(supplierDebtInput,body));
  }

  @Post('api/v1/suppliers/:id/debt/:operationId/void') @HttpCode(200)
  async supplierDebtVoid(@Req() req:FastifyRequest,@Param('id') id:string,@Param('operationId') operationId:string,@Body() body:unknown) {
    const actor=await this.debtAdmin(req,true);
    return voidSupplierOperation(this.db,actor.id,parse(z.uuid(),id),parse(z.uuid(),operationId),parse(supplierVoidInput,body));
  }

  @Get('api/v1/suppliers/:id') async supplierDetail(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'supplier.view');
    return readSupplier(this.db, parse(z.uuid(), id), actor.role === 'ADMIN');
  }


  @Post('api/v1/suppliers') async addSupplier(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return createSupplier(this.db, actor.id, parse(supplierCreate, body));
  }


  @Patch('api/v1/suppliers/:id') async editSupplier(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return updateSupplier(this.db, actor.id, parse(z.uuid(), id), parse(supplierPatch, body));
  }


  @Get('api/v1/supplier-administrative-areas')
  async supplierAreas(@Req() req: FastifyRequest, @Query() query: unknown) {
    requireAdmin(await this.auth.require(req, 'supplier.view'));
    return listAdministrativeAreas(parse(administrativeAreasQuery, query).provinceCode);
  }

  @Get('api/v1/supplier-list-columns') async supplierColumns(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req, 'supplier.view');
    return getSupplierListColumns(this.db, actor.id, actor.role === 'ADMIN', actor.role === 'ADMIN' && this.localBookingPos);
  }


  @Put('api/v1/supplier-list-columns') async setSupplierColumns(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'supplier.view');
    return saveSupplierListColumns(this.db, actor.id, actor.role === 'ADMIN', parse(supplierColumnsInput, body), actor.role === 'ADMIN' && this.localBookingPos);
  }


  @Post('api/v1/suppliers/export') @HttpCode(200)
  async supplierExport(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'supplier.view');
    requireAdmin(actor);
    const input = parse(supplierExportInput, body);
    if(input.filters && hasFinanceFilters(input.filters) && !this.localBookingPos)
      throw new Problem(403,'FORBIDDEN','Không có quyền lọc số tiền nhà cung cấp');
    await requireExportReauth(this.db,this.auth,req);
    const file = await exportSuppliers(this.db, actor.id, input, this.localBookingPos);
    return reply.type(file.type).header('content-disposition', 'attachment; filename="' + file.name + '"').send(file.body);
  }


  @Get('api/v1/supplier-groups') async supplierGroups(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req, 'supplier.view');
    return listSupplierGroups(this.db, actor.role === 'ADMIN');
  }


  @Post('api/v1/supplier-groups') async addSupplierGroup(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return createSupplierGroup(this.db, actor.id, parse(supplierGroupInput, body));
  }
}

import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Put, Query, Req, Res } from '@nestjs/common';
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
import { parse } from '../../platform/problem.js';
import { DB, AUTH } from '../tokens.js';

@Controller()
export class SuppliersController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
  ) {}

  @Get('api/v1/suppliers') async supplierList(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'supplier.view');
    return listSuppliers(this.db, parse(supplierListQuery, query), actor.role === 'ADMIN');
  }


  @Get('api/v1/suppliers/:id/purchase-returns')
  async supplierPurchaseReturns(@Req() req: FastifyRequest, @Param('id') id: string, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'supplier.view', 'purchase.return.view', 'purchase.view');
    const supplierId = parse(z.uuid(), id);
    const page = parse(purchaseReturnHistoryQuery, query);
    return listPurchaseReturns(this.db, actor, { ...page, status: 'RETURNED' }, supplierId);
  }


  @Get('api/v1/suppliers/:id/receipts')
  async supplierReceipts(@Req() req: FastifyRequest, @Param('id') id: string, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'supplier.view', 'purchase.view');
    const { page } = parse(supplierReceiptHistoryQuery, query);
    return listSupplierReceiptHistory(this.db, parse(z.uuid(), id), page,
      hasPermission(actor, 'purchase.view.others') ? undefined : actor.id);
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


  @Get('api/v1/supplier-list-columns') async supplierColumns(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req, 'supplier.view');
    return getSupplierListColumns(this.db, actor.id, actor.role === 'ADMIN');
  }


  @Put('api/v1/supplier-list-columns') async setSupplierColumns(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'supplier.view');
    return saveSupplierListColumns(this.db, actor.id, actor.role === 'ADMIN', parse(supplierColumnsInput, body));
  }


  @Post('api/v1/suppliers/export') @HttpCode(200)
  async supplierExport(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'supplier.view');
    requireAdmin(actor);
    const file = await exportSuppliers(this.db, actor.id, parse(supplierExportInput, body));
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

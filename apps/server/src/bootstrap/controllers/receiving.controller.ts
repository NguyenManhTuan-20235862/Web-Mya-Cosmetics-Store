import {requireExportReauth} from '../../modules/identity/export-security.js';
import { previewReceiptImport, receiptImportInput, receiptImportTemplate } from '../../modules/receiving/receipt-import.js';
import { listReceiptWorkspaceProducts, listReceiptWorkspaceReceivers, receiptWorkspaceProductQuery } from '../../modules/receiving/receipt-picker.js';
import { cancelReceiptWorkspace, createReceiptWorkspace, receiptWorkspaceCancelInput, receiptWorkspaceCreateInput, receiptWorkspaceNoteInput, receiptWorkspaceUpdateInput, updateCompletedReceiptNote, updateReceiptWorkspace } from '../../modules/receiving/receipt-draft.js';
import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Put, Query, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import { hasPermission, requireAdmin, requirePermissions } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import { exportReceiptDirectory, getReceiptListColumns, receiptColumnsInput, receiptExportInput, receiptFavoriteInput, saveReceiptListColumns, setReceiptFavorite } from '../../modules/receiving/receipt-list-tools.js';
import { listReceiptDirectory, readReceiptWorkspace, receiptDirectoryQuery } from '../../modules/receiving/receipt-directory.js';
import { completeReceipt, createDraft, draftSchema, readCompletedReceipt } from '../../modules/receiving/receipts.js';
import { postWorkspaceReceipt, previewWorkspaceReceipt, receiptPostInput, receiptPreviewInput } from '../../modules/receiving/receipt-workspace-post.js';
import type { Schema } from '../../platform/db.js';
import { parse } from '../../platform/problem.js';
import { DB, AUTH, LOCAL_BOOKING_POS } from '../tokens.js';

@Controller()
export class ReceivingController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(LOCAL_BOOKING_POS) private readonly localBookingPos: boolean,
  ) {}

  @Get('api/v1/receipt-list-columns') async receiptListColumns(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req, 'purchase.view');
    return getReceiptListColumns(this.db, actor);
  }


  @Put('api/v1/receipt-list-columns') async setReceiptListColumns(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view');
    return saveReceiptListColumns(this.db, actor, parse(receiptColumnsInput, body));
  }


  @Put('api/v1/purchase-receipts/:id/favorite') async receiptFavorite(@Req() req: FastifyRequest, @Param('id') rawId: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view');
    const input = parse(receiptFavoriteInput, body);
    return setReceiptFavorite(this.db, actor, parse(z.uuid(), rawId), input.starred);
  }


  @Post('api/v1/purchase-receipts/export') @HttpCode(200)
  async receiptExport(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view');
    requireAdmin(actor);
    await requireExportReauth(this.db,this.auth,req);
    const file = await exportReceiptDirectory(this.db, actor, parse(receiptExportInput, body));
    return reply.type(file.type).header('content-disposition', 'attachment; filename="' + file.name + '"').send(file.body);
  }


  @Get('api/v1/purchase-receipts') async receipts(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req, 'purchase.view');
    const canComplete = hasPermission(actor, 'purchase.complete');
    const canViewOthers = hasPermission(actor, 'purchase.view.others');
    const canCompleteOthers = canViewOthers && hasPermission(actor, 'purchase.edit.others');
    return this.db.selectFrom('purchase_receipts')
      .leftJoin('documents', 'documents.receipt_id', 'purchase_receipts.id')
      .select(['purchase_receipts.id', 'code', 'purchase_receipts.status', 'supplier_name as supplier', 'note',
        'purchase_receipts.created_at as createdAt', 'documents.id as documentId', 'documents.status as documentStatus'])
      .select(sql<boolean>`(purchase_receipts.status = 'DRAFT' and ${canComplete}
        and (${canCompleteOthers} or purchase_receipts.created_by = ${actor.id} or purchase_receipts.assigned_to is not distinct from ${actor.id}))`.as('canComplete'))
      .$if(!canViewOthers, query => query.where(eb => eb.or([
        eb('purchase_receipts.created_by', '=', actor.id), eb('purchase_receipts.assigned_to', '=', actor.id),
      ])))
      .where('purchase_receipts.status', 'in', ['DRAFT', 'COMPLETED'])
      .orderBy('purchase_receipts.created_at', 'desc').orderBy('purchase_receipts.id', 'desc').limit(100).execute();
  }


  @Get('api/v1/receipt-import-template')
  async receiptImportTemplate(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    await this.auth.require(req, 'purchase.view', 'purchase.create');
    const file = await receiptImportTemplate();
    return reply.type(file.type).header('cache-control', 'no-store')
      .header('content-disposition', 'attachment; filename="NhapHang_Mau.xlsx"').send(file.body);
  }

  @Post('api/v1/receipt-import/preview') @HttpCode(200)
  async receiptImportPreview(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    await this.auth.require(req, 'purchase.view', 'purchase.create');
    return previewReceiptImport(this.db, parse(receiptImportInput, body));
  }

  @Get('api/v1/receipt-workspace-products')
  async receiptWorkspaceProducts(@Req() req: FastifyRequest, @Query() value: unknown) {
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.create');
    const { q } = parse(receiptWorkspaceProductQuery, value);
    return listReceiptWorkspaceProducts(this.db, q, actor.role === 'ADMIN');
  }


  @Get('api/v1/receipt-workspace-receivers')
  async receiptWorkspaceReceivers(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.create');
    requireAdmin(actor);
    return listReceiptWorkspaceReceivers(this.db);
  }


  @Post('api/v1/purchase-receipts/workspace')
  async addReceiptWorkspace(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.create');
    return createReceiptWorkspace(this.db, actor, parse(receiptWorkspaceCreateInput, body));
  }


  @Patch('api/v1/purchase-receipts/:id/workspace')
  async editReceiptWorkspace(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.create');
    return updateReceiptWorkspace(this.db, actor, parse(z.uuid(), id), parse(receiptWorkspaceUpdateInput, body));
  }


  @Post('api/v1/purchase-receipts/:id/cancel') @HttpCode(200)
  async cancelReceiptDraft(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view');
    return cancelReceiptWorkspace(this.db, actor, parse(z.uuid(), id), parse(receiptWorkspaceCancelInput, body));
  }


  @Patch('api/v1/purchase-receipts/:id/note')
  async editCompletedReceiptNote(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.create');
    return updateCompletedReceiptNote(this.db, actor, parse(z.uuid(), id), parse(receiptWorkspaceNoteInput, body));
  }


  @Post('api/v1/purchase-receipts') async addReceipt(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.create');
    const input = parse(draftSchema, body);
    if (input.supplierId) requirePermissions(actor, 'supplier.view');
    return createDraft(this.db, actor.id, input);
  }


  @Get('api/v1/purchase-receipts/directory')
  async receiptDirectory(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'purchase.view');
    return listReceiptDirectory(this.db, actor, parse(receiptDirectoryQuery, query));
  }


  @Get('api/v1/purchase-receipts/:id/workspace')
  async receiptWorkspace(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'purchase.view');
    return readReceiptWorkspace(this.db, actor, parse(z.uuid(), id));
  }


  @Get('api/v1/purchase-receipts/:id') async receipt(@Req() req: FastifyRequest, @Param('id') rawId: string) {
    const actor = await this.auth.require(req, 'purchase.view');
    return readCompletedReceipt(this.db, parse(z.uuid(), rawId), hasPermission(actor, 'purchase.view.others') ? undefined : actor.id);
  }


  @Post('api/v1/purchase-receipts/:id/preview') @HttpCode(200)
  async previewReceiptWorkspace(@Req() req: FastifyRequest, @Param('id') rawId: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.complete');
    return previewWorkspaceReceipt(this.db, parse(z.uuid(), rawId), {
      id: actor.id, viewOthers: hasPermission(actor, 'purchase.view.others'),
      editOthers: hasPermission(actor, 'purchase.edit.others'), pay: actor.role === 'ADMIN', bank: this.localBookingPos,
    }, parse(receiptPreviewInput, body).expectedVersion);
  }


  @Post('api/v1/purchase-receipts/:id/post') @HttpCode(200)
  async postReceiptWorkspace(@Req() req: FastifyRequest, @Param('id') rawId: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.complete');
    return postWorkspaceReceipt(this.db, parse(z.uuid(), rawId), {
      id: actor.id, viewOthers: hasPermission(actor, 'purchase.view.others'),
      editOthers: hasPermission(actor, 'purchase.edit.others'), pay: actor.role === 'ADMIN', bank: this.localBookingPos,
    }, parse(receiptPostInput, body));
  }


  @Post('api/v1/purchase-receipts/:id/complete') @HttpCode(200)
  async complete(@Req() req: FastifyRequest, @Param('id') rawId: string) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.complete');
    const id = parse(z.uuid(), rawId);
    return completeReceipt(this.db, actor.id, id,
      (code, attempt) => req.log.warn({ receiptId: id, code, attempt }, 'Retrying receipt completion'), {
        viewOthers: hasPermission(actor, 'purchase.view.others'),
        editOthers: hasPermission(actor, 'purchase.edit.others'),
      });
  }
}

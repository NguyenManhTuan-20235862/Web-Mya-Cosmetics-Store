import {requireExportReauth} from '../../modules/identity/export-security.js';
import { postPurchaseReturn, previewPurchaseReturn, purchaseReturnPostInput, purchaseReturnPreviewInput, previewUnsavedPurchaseReturn, purchaseReturnUnsavedPreviewInput } from '../../modules/purchase-returns/return-post.js';
import { cancelPurchaseReturnDraft, createPurchaseReturnDraft, purchaseReturnCancelInput, purchaseReturnCreateInput, purchaseReturnNoteInput, purchaseReturnUpdateInput, updatePurchaseReturnDraft, updatePurchaseReturnNotes } from '../../modules/receiving/purchase-return-draft.js';
import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Put, Query, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { requireAdmin } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import { exportPurchaseReturnDirectory, getPurchaseReturnListColumns, purchaseReturnColumnsInput, purchaseReturnExportInput, purchaseReturnFavoriteInput, purchaseReturnTemplate, savePurchaseReturnListColumns, setPurchaseReturnFavorite } from '../../modules/receiving/purchase-return-list-tools.js';
import { listPurchaseReturns, listPurchaseReturnSources, purchaseReturnDirectoryQuery, purchaseReturnSourceQuery, readPurchaseReturn, readPurchaseReturnPdfRecord, readPurchaseReturnSourceForViewer } from '../../modules/receiving/purchase-return-directory.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import type { Storage } from '../../platform/storage.js';
import { DB, AUTH, STORAGE } from '../tokens.js';

@Controller()
export class PurchaseReturnsController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(STORAGE) private readonly storage: Storage,
  ) {}

  @Get('api/v1/purchase-return-list-columns') async purchaseReturnListColumns(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.return.view');
    return getPurchaseReturnListColumns(this.db, actor);
  }


  @Put('api/v1/purchase-return-list-columns') async setPurchaseReturnListColumns(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.return.view');
    return savePurchaseReturnListColumns(this.db, actor, parse(purchaseReturnColumnsInput, body));
  }


  @Put('api/v1/purchase-returns/:id/favorite') async purchaseReturnFavorite(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.return.view');
    return setPurchaseReturnFavorite(this.db, actor, parse(z.uuid(), id), parse(purchaseReturnFavoriteInput, body).starred);
  }


  @Post('api/v1/purchase-returns/export') @HttpCode(200)
  async purchaseReturnExport(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.return.view');
    requireAdmin(actor);
    await requireExportReauth(this.db,this.auth,req);
    const file = await exportPurchaseReturnDirectory(this.db, actor, parse(purchaseReturnExportInput, body));
    return reply.type(file.type).header('content-disposition', 'attachment; filename="' + file.name + '"').send(file.body);
  }


  @Get('api/v1/purchase-return-sources/:id/template')
  async returnImportTemplate(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.return.view', 'purchase.return.create');
    await requireExportReauth(this.db,this.auth,req);
    const file = await purchaseReturnTemplate(this.db, actor, parse(z.uuid(), id));
    return reply.type(file.type).header('content-disposition', 'attachment; filename="TraHangNhap_Mau.xlsx"').send(file.body);
  }


  @Get('api/v1/purchase-returns')
  async purchaseReturnDirectory(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'purchase.return.view', 'purchase.view');
    return listPurchaseReturns(this.db, actor, parse(purchaseReturnDirectoryQuery, query));
  }


  @Get('api/v1/purchase-returns/:id')
  async purchaseReturnDetail(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'purchase.return.view', 'purchase.view');
    return readPurchaseReturn(this.db, actor, parse(z.uuid(), id));
  }


  @Get('api/v1/purchase-return-sources')
  async purchaseReturnSources(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'purchase.return.view', 'purchase.view');
    return listPurchaseReturnSources(this.db, actor, parse(purchaseReturnSourceQuery, query));
  }


  @Get('api/v1/purchase-return-sources/:id')
  async purchaseReturnSource(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'purchase.return.view', 'purchase.view');
    return readPurchaseReturnSourceForViewer(this.db, actor, parse(z.uuid(), id));
  }


  @Post('api/v1/purchase-return-sources/:id/preview') @HttpCode(200)
  async previewUnsavedReturn(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.return.view', 'purchase.return.create');
    return previewUnsavedPurchaseReturn(this.db, actor, parse(z.uuid(), id), parse(purchaseReturnUnsavedPreviewInput, body));
  }

  @Post('api/v1/purchase-returns')
  async addPurchaseReturnDraft(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.return.view', 'purchase.return.create');
    return createPurchaseReturnDraft(this.db, actor, parse(purchaseReturnCreateInput, body));
  }


  @Patch('api/v1/purchase-returns/:id')
  async editPurchaseReturnDraft(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.return.view', 'purchase.return.create');
    return updatePurchaseReturnDraft(this.db, actor, parse(z.uuid(), id), parse(purchaseReturnUpdateInput, body));
  }


  @Post('api/v1/purchase-returns/:id/cancel') @HttpCode(200)
  async cancelPurchaseReturn(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.return.view');
    return cancelPurchaseReturnDraft(this.db, actor, parse(z.uuid(), id), parse(purchaseReturnCancelInput, body));
  }


  @Patch('api/v1/purchase-returns/:id/note')
  async editPurchaseReturnNotes(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.return.view', 'purchase.return.create');
    return updatePurchaseReturnNotes(this.db, actor, parse(z.uuid(), id), parse(purchaseReturnNoteInput, body));
  }


  @Post('api/v1/purchase-returns/:id/preview') @HttpCode(200)
  async previewPurchaseReturn(@Req() req: FastifyRequest, @Param('id') rawId: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.return.view', 'purchase.return.complete');
    return previewPurchaseReturn(this.db, actor, parse(z.uuid(), rawId), parse(purchaseReturnPreviewInput, body).expectedVersion);
  }


  @Post('api/v1/purchase-returns/:id/post') @HttpCode(200)
  async postPurchaseReturn(@Req() req: FastifyRequest, @Param('id') rawId: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.return.view', 'purchase.return.complete');
    return postPurchaseReturn(this.db, actor, parse(z.uuid(), rawId), parse(purchaseReturnPostInput, body));
  }


  @Get('api/v1/purchase-returns/:id/pdf')
  async purchaseReturnPdf(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Param('id') rawId: string) {
    const actor = await this.auth.require(req, 'purchase.return.view', 'purchase.view', 'purchase.print');
    const record = await readPurchaseReturnPdfRecord(this.db, actor, parse(z.uuid(), rawId));
    if (!record) throw new Problem(404, 'DOCUMENT_NOT_FOUND', 'Không tìm thấy chứng từ.');
    const key = actor.role === 'ADMIN' ? record.object_key : record.staff_object_key;
    if (record.status !== 'READY' || !key) throw new Problem(409, 'PDF_UNAVAILABLE', 'PDF phiếu trả chưa sẵn sàng.');
    const file = await this.storage.getPdf(key).catch(() => null);
    if (!file?.Body) throw new Problem(503, 'PDF_UNAVAILABLE', 'PDF phiếu trả chưa sẵn sàng.');
    return reply.type('application/pdf').header('content-disposition', 'inline; filename="phieu-tra-hang-nhap.pdf"').send(file.Body);
  }
}

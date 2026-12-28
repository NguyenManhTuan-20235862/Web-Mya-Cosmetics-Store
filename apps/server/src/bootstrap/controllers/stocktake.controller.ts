import {requireExportReauth} from '../../modules/identity/export-security.js';
import { listStocktakeFavorites, setStocktakeFavorite, stocktakeFavoriteInput } from '../../modules/stocktake/favorites.js';
import { copyStocktakeCandidate, editStocktakeDraft, editStocktakeNote, stocktakeEditDraftInput, stocktakeEditNoteInput } from '../../modules/stocktake/draft-mutations.js';
import { balanceStocktake, cancelStocktake, previewStocktake, stocktakeBalanceInput, stocktakeCancelInput, stocktakePreviewInput } from '../../modules/stocktake/finalize.js';
import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Put, Query, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { requireAdmin } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import { exportStocktakeDetail, exportStocktakes, getStocktakeColumns, previewStocktakeImport, saveStocktakeColumns, stocktakeColumnsInput, stocktakeDetailExportInput, stocktakeExportInput, stocktakeImportInput, stocktakeImportTemplate } from '../../modules/stocktake/file-tools.js';
import { createStocktakeDraft, readStocktakeDraft, searchStocktakeProducts, stocktakeDraftInput, stocktakePage, stocktakeSearch } from '../../modules/stocktake/drafts.js';
import { listStocktakeDirectory, stocktakeDirectoryQuery } from '../../modules/stocktake/directory.js';
import { DB, AUTH, STOCKTAKE_ENABLED } from '../tokens.js';

@Controller()
export class StocktakeController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(STOCKTAKE_ENABLED) private readonly businessStatusWrites: boolean,
  ) {}

  // Draft-only stage is exposed in a local/test runtime, not in production.
  private stocktakeAvailable() {
    if (!this.businessStatusWrites) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật phiếu kiểm kho.');
  }


  @Get('api/v1/stocktake-favorites') async stocktakeFavorites(@Req() req: FastifyRequest) {
    this.stocktakeAvailable();
    return listStocktakeFavorites(this.db, await this.auth.require(req,'stocktake.view'));
  }


  @Put('api/v1/stocktakes/:id/favorite')
  async stocktakeFavorite(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.stocktakeAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req,'stocktake.view');
    return setStocktakeFavorite(this.db,actor,parse(z.uuid(),id),parse(stocktakeFavoriteInput,body).starred);
  }


  @Get('api/v1/stocktake-list-columns') async stocktakeListColumns(@Req() req: FastifyRequest) {
    this.stocktakeAvailable();
    return getStocktakeColumns(this.db, await this.auth.require(req, 'stocktake.view'));
  }


  @Put('api/v1/stocktake-list-columns') async setStocktakeListColumns(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.stocktakeAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'stocktake.view');
    return saveStocktakeColumns(this.db, actor, parse(stocktakeColumnsInput, body));
  }


  @Get('api/v1/stocktake-template') async stocktakeTemplate(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    this.stocktakeAvailable();
    await this.auth.require(req, 'stocktake.view', 'stocktake.create');
    const file = await stocktakeImportTemplate();
    return reply.type(file.type).header('content-disposition', 'attachment; filename="KiemKho_Mau.xlsx"').send(file.body);
  }


  @Post('api/v1/stocktake-import/preview') @HttpCode(200)
  async stocktakeImportPreview(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.stocktakeAvailable();
    this.auth.checkOrigin(req);
    const actor=await this.auth.require(req, 'stocktake.view', 'stocktake.create');
    return previewStocktakeImport(this.db, parse(stocktakeImportInput, body),actor);
  }


  @Post('api/v1/stocktakes/export') @HttpCode(200)
  async stocktakesExport(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Body() body: unknown) {
    this.stocktakeAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'stocktake.view');
    requireAdmin(actor);
    await requireExportReauth(this.db,this.auth,req);
    const file = await exportStocktakes(this.db, actor, parse(stocktakeExportInput, body));
    return reply.type(file.type).header('content-disposition', 'attachment; filename="' + file.name + '"').send(file.body);
  }


  @Post('api/v1/stocktakes/:id/export') @HttpCode(200)
  async stocktakeDetailExport(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Param('id') id: string, @Body() body: unknown) {
    this.stocktakeAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'stocktake.view');
    requireAdmin(actor);
    const input = parse(stocktakeDetailExportInput, body);
    await requireExportReauth(this.db,this.auth,req);
    const file = await exportStocktakeDetail(this.db, actor, parse(z.uuid(), id), input.format);
    return reply.type(file.type).header('content-disposition', 'attachment; filename="' + file.name + '"').send(file.body);
  }


  @Get('api/v1/stocktake-products') async stocktakeProducts(@Req() req: FastifyRequest, @Query('q') q?: string, @Query('categoryId') categoryId?: string, @Query('page') page?: string) {
    this.stocktakeAvailable();
    const actor=await this.auth.require(req, 'stocktake.view', 'stocktake.create');
    return searchStocktakeProducts(this.db, parse(stocktakeSearch, q ?? ''),actor,parse(z.uuid().optional(),categoryId),parse(stocktakePage,page??1));
  }


  @Get('api/v1/stocktakes') async stocktakes(@Req() req: FastifyRequest, @Query() query: unknown) {
    this.stocktakeAvailable();
    return listStocktakeDirectory(this.db, await this.auth.require(req, 'stocktake.view'), parse(stocktakeDirectoryQuery, query));
  }


  @Get('api/v1/stocktakes/:id') async stocktake(@Req() req: FastifyRequest, @Param('id') id: string) {
    this.stocktakeAvailable();
    return readStocktakeDraft(this.db, await this.auth.require(req, 'stocktake.view'), parse(z.uuid(), id));
  }


  @Patch('api/v1/stocktakes/:id')
  async editStocktakeDraft(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.stocktakeAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'stocktake.view', 'stocktake.create');
    return editStocktakeDraft(this.db, actor, parse(z.uuid(), id), parse(stocktakeEditDraftInput, body));
  }


  @Patch('api/v1/stocktakes/:id/note')
  async editStocktakeNote(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.stocktakeAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'stocktake.view', 'stocktake.create');
    return editStocktakeNote(this.db, actor, parse(z.uuid(), id), parse(stocktakeEditNoteInput, body));
  }


  @Get('api/v1/stocktakes/:id/copy-candidate')
  async stocktakeCopyCandidate(@Req() req: FastifyRequest, @Param('id') id: string) {
    this.stocktakeAvailable();
    const actor = await this.auth.require(req, 'stocktake.view', 'stocktake.create');
    return copyStocktakeCandidate(this.db, actor, parse(z.uuid(), id));
  }


  @Post('api/v1/stocktakes') async createStocktake(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.stocktakeAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'stocktake.view', 'stocktake.create');
    return createStocktakeDraft(this.db, actor, parse(stocktakeDraftInput, body));
  }


  @Post('api/v1/stocktakes/:id/balance-preview') @HttpCode(200)
  async previewStocktake(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.stocktakeAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'stocktake.view');
    requireAdmin(actor);
    return previewStocktake(this.db, actor, parse(z.uuid(), id), parse(stocktakePreviewInput, body));
  }


  @Post('api/v1/stocktakes/:id/balance') @HttpCode(200)
  async balanceStocktake(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.stocktakeAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'stocktake.view');
    requireAdmin(actor);
    return balanceStocktake(this.db, actor, parse(z.uuid(), id), parse(stocktakeBalanceInput, body));
  }


  @Post('api/v1/stocktakes/:id/cancel') @HttpCode(200)
  async cancelStocktake(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.stocktakeAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'stocktake.view');
    return cancelStocktake(this.db, actor, parse(z.uuid(), id), parse(stocktakeCancelInput, body));
  }
}

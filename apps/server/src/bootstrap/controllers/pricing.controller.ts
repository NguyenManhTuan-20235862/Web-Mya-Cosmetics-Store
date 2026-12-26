import { listPriceMatrix, priceMatrixQuery, priceMatrixColumns, readPriceMatrixColumns, savePriceMatrixColumns } from '../../modules/pricing/price-matrix.js';
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Query, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { requireAdmin } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import { createPriceListSchema, createSalePriceList, listSalePriceLists, priceListQuery, listPriceListItems, priceListItemsQuery, priceListItemWrite, writePriceListItem } from '../../modules/pricing/product-prices.js';
import type { Schema } from '../../platform/db.js';
import { parse } from '../../platform/problem.js';
import { applyPriceOperation, previewPriceOperation, priceOperationApplyInput, priceOperationInput } from '../../modules/pricing/price-operations.js';
import { DB, AUTH } from '../tokens.js';

@Controller()
export class PricingController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
  ) {}

  @Get('api/v1/price-list-matrix') async matrix(@Req() req: FastifyRequest, @Query() query: unknown) {
    requireAdmin(await this.auth.require(req));
    return listPriceMatrix(this.db, parse(priceMatrixQuery, query));
  }

  @Get('api/v1/price-list-matrix/columns') async matrixColumns(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req); requireAdmin(actor);
    return readPriceMatrixColumns(this.db, actor.id);
  }

  @Put('api/v1/price-list-matrix/columns') async saveMatrixColumns(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req); requireAdmin(actor);
    return savePriceMatrixColumns(this.db, actor.id, parse(priceMatrixColumns, body));
  }

  @Get('api/v1/price-lists') async priceLists(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'product.view', 'product.saleprice.view');
    return listSalePriceLists(this.db, parse(priceListQuery, query).activeOnly === 'true', actor.role === 'ADMIN');
  }


  @Post('api/v1/price-lists') async addPriceList(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return createSalePriceList(this.db, actor.id, parse(createPriceListSchema, body));
  }


  @Get('api/v1/price-lists/:id/items')
  async priceListItems(@Req() req: FastifyRequest, @Param('id') id: string, @Query() query: unknown) {
    requireAdmin(await this.auth.require(req));
    return listPriceListItems(this.db, parse(z.uuid().toLowerCase(), id), parse(priceListItemsQuery, query));
  }


  @Post('api/v1/price-lists/:id/operations/preview') @HttpCode(200)
  async preview(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return previewPriceOperation(this.db, actor.id, parse(z.uuid().toLowerCase(), id), parse(priceOperationInput, body));
  }

  @Post('api/v1/price-lists/:id/operations/apply') @HttpCode(200)
  async apply(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    const { operation, token } = parse(priceOperationApplyInput, body);
    return applyPriceOperation(this.db, actor.id, parse(z.uuid().toLowerCase(), id), operation, token);
  }

  @Put('api/v1/price-lists/:id/items/:productId/:unitId')
  async putPriceListItem(@Req() req: FastifyRequest, @Param('id') id: string, @Param('productId') productId: string,
    @Param('unitId') unitId: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    const uuid = z.uuid().toLowerCase();
    return writePriceListItem(this.db, actor.id, parse(uuid, id), parse(uuid, productId), parse(uuid, unitId),
      parse(priceListItemWrite, body));
  }
}

import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Put, Query, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import { attributeSchema, createAttribute, deleteAttribute, listAttributes, renameAttribute } from '../modules/catalog/attributes.js';
import {
  assignBaseUnit, baseUnitSchema, createProduct, listProducts, listRelatedSkus, productSchema, updateProduct, updateProductSchema,
} from '../modules/catalog/service.js';
import { createUnit, deleteUnit, listUnits, renameUnit, unitSchema } from '../modules/catalog/units.js';
import { getProductListColumns, saveProductListColumns } from '../modules/catalog/product-list-columns.js';
import { productFavoriteSchema, setProductFavorite } from '../modules/catalog/product-favorites.js';
import { createProductCopy, productCopySchema, readProductCopy } from '../modules/catalog/product-copy.js';
import { productNotesUpdateSchema, readProductNotes, updateProductNotes } from '../modules/catalog/product-notes.js';
import { createProductGroup, createRelatedSku, productGroupSchema, relatedSkuSchema } from '../modules/catalog/product-variants.js';
import { listProductCatalog, productCatalogQuery } from '../modules/catalog/products-page.js';
import type { Auth } from '../modules/identity/session.js';
import { completeReceipt, createDraft, draftSchema, readCompletedReceipt } from '../modules/receiving/receipts.js';
import type { Schema } from '../platform/db.js';
import { parse, Problem } from '../platform/problem.js';
import type { Storage } from '../platform/storage.js';

export const DB = Symbol('DB');
export const AUTH = Symbol('AUTH');
export const STORAGE = Symbol('STORAGE');
const warehouseRoles = ['ADMIN', 'WAREHOUSE'] as const;
const documentRoles = ['ADMIN', 'WAREHOUSE', 'ACCOUNTING'] as const;
const productCopyKind = z.enum(['single', 'group']);

@Controller()
export class HttpController {
  constructor(@Inject(DB) private readonly db: Kysely<Schema>, @Inject(AUTH) private readonly auth: Auth,
    @Inject(STORAGE) private readonly storage: Storage) {}

  @Get('health/live') live() { return { status: 'ok' }; }

  @Get('health/ready') async ready() {
    try { await sql`select 1`.execute(this.db); }
    catch { throw new Problem(503, 'DATABASE_UNAVAILABLE', 'Cơ sở dữ liệu chưa sẵn sàng'); }
    return { status: 'ok' };
  }

  @Get('auth/login') login(@Res() reply: FastifyReply) { return this.auth.start(reply); }
  @Get('auth/callback') callback(@Req() req: FastifyRequest, @Res() reply: FastifyReply) { return this.auth.callback(req, reply); }
  @Post('auth/logout') logout(@Req() req: FastifyRequest, @Res() reply: FastifyReply) { return this.auth.logout(req, reply); }
  @Get('api/v1/session') session(@Req() req: FastifyRequest) { return this.auth.require(req); }

  @Get('api/v1/products') async products(@Req() req: FastifyRequest, @Query('q') q?: string, @Query('unitStatus') unitStatus?: string) {
    const actor = await this.auth.require(req);
    return listProducts(this.db, parse(z.string().trim().max(100), q ?? ''),
      parse(z.literal('unassigned').optional(), unitStatus), actor.role === 'ADMIN');
  }

  @Get('api/v1/product-catalog') async catalogPage(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req);
    return listProductCatalog(this.db, parse(productCatalogQuery, query), actor);
  }

  @Get('api/v1/product-list-columns') async productListColumns(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req);
    return getProductListColumns(this.db, actor.id);
  }

  @Put('api/v1/product-list-columns') async updateProductListColumns(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    return saveProductListColumns(this.db, actor.id, body);
  }

  @Post('api/v1/products') async addProduct(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, [...warehouseRoles]);
    return createProduct(this.db, actor.id, parse(productSchema, body));
  }

  @Patch('api/v1/products/:id') async patchProduct(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, [...warehouseRoles]);
    return updateProduct(this.db, actor.id, parse(z.uuid(), id), parse(updateProductSchema, body));
  }

  @Get('api/v1/products/:id/notes') async productNotes(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req);
    return readProductNotes(this.db, parse(z.uuid(), id), actor.role);
  }

  @Put('api/v1/products/:id/favorite') async putProductFavorite(@Req() req: FastifyRequest,
    @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    return setProductFavorite(this.db, actor, parse(z.uuid(), id), parse(productFavoriteSchema, body).starred);
  }

  @Patch('api/v1/products/:id/notes') async patchProductNotes(@Req() req: FastifyRequest,
    @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, [...warehouseRoles]);
    return updateProductNotes(this.db, actor.id, parse(z.uuid(), id), parse(productNotesUpdateSchema, body));
  }

  @Post('api/v1/product-groups') async addProductGroup(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, [...warehouseRoles]);
    return createProductGroup(this.db, actor.id, parse(productGroupSchema, body));
  }

  @Get('api/v1/product-copies/:kind/:id') async productCopy(@Req() req: FastifyRequest,
    @Param('kind') kind: string, @Param('id') id: string) {
    await this.auth.require(req, [...warehouseRoles]);
    return readProductCopy(this.db, parse(productCopyKind, kind), parse(z.uuid().toLowerCase(), id));
  }

  @Post('api/v1/product-copies/:kind/:id') async addProductCopy(@Req() req: FastifyRequest,
    @Param('kind') kind: string, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, [...warehouseRoles]);
    return createProductCopy(this.db, actor.id, parse(productCopyKind, kind), parse(z.uuid().toLowerCase(), id), parse(productCopySchema, body));
  }

  @Get('api/v1/product-attributes') async productAttributes(@Req() req: FastifyRequest) {
    await this.auth.require(req, [...warehouseRoles]);
    return listAttributes(this.db);
  }

  @Post('api/v1/product-attributes') async addProductAttribute(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, ['ADMIN']);
    return createAttribute(this.db, actor.id, parse(attributeSchema, body).name);
  }

  @Patch('api/v1/product-attributes/:id') async updateProductAttribute(@Req() req: FastifyRequest,
    @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, ['ADMIN']);
    return renameAttribute(this.db, actor.id, parse(z.uuid(), id), parse(attributeSchema, body).name);
  }

  @Delete('api/v1/product-attributes/:id') @HttpCode(204)
  async removeProductAttribute(@Req() req: FastifyRequest, @Param('id') id: string) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, ['ADMIN']);
    await deleteAttribute(this.db, actor.id, parse(z.uuid(), id));
  }

  @Get('api/v1/units') async units(@Req() req: FastifyRequest) {
    await this.auth.require(req, [...warehouseRoles]);
    return listUnits(this.db);
  }

  @Post('api/v1/units') async addUnit(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, ['ADMIN']);
    return createUnit(this.db, actor.id, parse(unitSchema, body).name);
  }

  @Patch('api/v1/units/:id') async updateUnit(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, ['ADMIN']);
    return renameUnit(this.db, actor.id, parse(z.uuid(), id), parse(unitSchema, body).name);
  }

  @Delete('api/v1/units/:id') @HttpCode(204)
  async removeUnit(@Req() req: FastifyRequest, @Param('id') id: string) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, ['ADMIN']);
    await deleteUnit(this.db, actor.id, parse(z.uuid(), id));
  }

  @Put('api/v1/products/:id/base-unit') async setBaseUnit(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, ['ADMIN']);
    return assignBaseUnit(this.db, actor.id, parse(z.uuid(), id), parse(baseUnitSchema, body).baseUnitId);
  }

  @Get('api/v1/products/:id/related-skus') async relatedSkus(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req);
    return listRelatedSkus(this.db, parse(z.uuid(), id), actor.role);
  }

  @Post('api/v1/products/:id/related-skus') async addRelatedSku(@Req() req: FastifyRequest,
    @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, [...warehouseRoles]);
    return createRelatedSku(this.db, actor.id, parse(z.uuid(), id), parse(relatedSkuSchema, body));
  }

  @Get('api/v1/products/:id/stock-ledger') async ledger(@Req() req: FastifyRequest, @Param('id') rawId: string) {
    await this.auth.require(req, [...documentRoles]);
    const id = parse(z.uuid(), rawId);
    const recentMovements = this.db.selectFrom('stock_movements')
      .select(['id', 'kind', 'delta', 'quantity_before', 'quantity_after', 'occurred_at', 'receipt_line_id'])
      .where('product_id', '=', id).orderBy('occurred_at', 'desc').orderBy('id', 'desc').limit(100);
    const movements = await this.db.selectFrom(recentMovements.as('movement'))
      .innerJoin('purchase_receipt_lines as line', 'line.id', 'movement.receipt_line_id')
      .innerJoin('purchase_receipts as receipt', 'receipt.id', 'line.receipt_id')
      .select(['movement.id', 'movement.kind', 'movement.delta', 'movement.quantity_before as before',
        'movement.quantity_after as after', 'movement.occurred_at as occurredAt', 'receipt.id as receiptId',
        'receipt.code', 'receipt.supplier_name as supplier'])
      .orderBy('movement.occurred_at', 'desc').orderBy('movement.id', 'desc').execute();
    return movements.map(({ receiptId, code, supplier, ...movement }) => ({
      ...movement, receipt: { id: receiptId, code, supplier },
    }));
  }

  @Get('api/v1/purchase-receipts') async receipts(@Req() req: FastifyRequest) {
    await this.auth.require(req, [...documentRoles]);
    return this.db.selectFrom('purchase_receipts')
      .leftJoin('documents', 'documents.receipt_id', 'purchase_receipts.id')
      .select(['purchase_receipts.id', 'code', 'purchase_receipts.status', 'supplier_name as supplier', 'note',
        'purchase_receipts.created_at as createdAt', 'documents.id as documentId', 'documents.status as documentStatus'])
      .orderBy('purchase_receipts.created_at', 'desc').orderBy('purchase_receipts.id', 'desc').limit(100).execute();
  }

  @Post('api/v1/purchase-receipts') async addReceipt(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, [...warehouseRoles]);
    return createDraft(this.db, actor.id, parse(draftSchema, body));
  }

  @Get('api/v1/purchase-receipts/:id') async receipt(@Req() req: FastifyRequest, @Param('id') rawId: string) {
    await this.auth.require(req, [...documentRoles]);
    return readCompletedReceipt(this.db, parse(z.uuid(), rawId));
  }

  @Post('api/v1/purchase-receipts/:id/complete') @HttpCode(200)
  async complete(@Req() req: FastifyRequest, @Param('id') rawId: string) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, [...warehouseRoles]);
    return completeReceipt(this.db, actor.id, parse(z.uuid(), rawId));
  }

  @Get('api/v1/documents/:id/pdf')
  async pdf(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Param('id') rawId: string) {
    await this.auth.require(req, [...documentRoles]);
    const record = await this.db.selectFrom('documents').select(['status', 'object_key']).where('id', '=', parse(z.uuid(), rawId)).executeTakeFirst();
    if (!record) throw new Problem(404, 'DOCUMENT_NOT_FOUND', 'Không tìm thấy chứng từ');
    if (record.status !== 'READY' || !record.object_key) throw new Problem(409, 'PDF_UNAVAILABLE', 'Tệp phiếu nhập chưa sẵn sàng');
    const file = await this.storage.getPdf(record.object_key);
    if (!file.Body) throw new Problem(503, 'PDF_UNAVAILABLE', 'Tệp phiếu nhập chưa sẵn sàng');
    return reply.type('application/pdf').header('content-disposition', 'inline; filename="phieu-nhap.pdf"').send(file.Body);
  }
}

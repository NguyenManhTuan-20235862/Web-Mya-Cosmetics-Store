import {requireExportReauth} from '../../modules/identity/export-security.js';
import {readProductForecast} from '../../modules/catalog/product-forecast-source.js';
import { canReadBookingDemand } from '../../modules/catalog/booking-demand.js';
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Put, Query, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { type Kysely } from 'kysely';
import { z } from 'zod';
import { attributeSchema, createAttribute, deleteAttribute, listAttributes, renameAttribute } from '../../modules/catalog/attributes.js';
import { assignBaseUnit, baseUnitSchema, createProduct, listProducts, listRelatedSkus, productSchema, updateProduct, updateProductSchema } from '../../modules/catalog/service.js';
import { listProductUnitSetup, listReceivingUnits } from '../../modules/catalog/unit-setup.js';
import { createUnit, deleteUnit, listUnits, renameUnit, unitSchema } from '../../modules/catalog/units.js';
import { getProductListColumns, saveProductListColumns } from '../../modules/catalog/product-list-columns.js';
import { productFavoriteSchema, setProductFavorite } from '../../modules/catalog/product-favorites.js';
import { createProductCopy, productCopySchema, readProductCopy } from '../../modules/catalog/product-copy.js';
import { productNotesUpdateSchema, readProductNotes, updateProductNotes } from '../../modules/catalog/product-notes.js';
import { createProductGroup, createRelatedSku, productGroupSchema, relatedSkuSchema } from '../../modules/catalog/product-variants.js';
import { categoryOrder, createMasterData, deleteMasterData, listMasterData, masterInput, masterKind, masterQuery, reorderCategories, updateMasterData } from '../../modules/catalog/master-data.js';
import { discardProductUpload, readProductImage, selectProductImages, uploadProductImage } from '../../modules/catalog/product-images.js';
import { checkProductDeletion, deleteEligibleProduct, productDeletionInput } from '../../modules/catalog/product-deletion.js';
import { catalogExportInput, exportProductCatalog } from '../../modules/catalog/catalog-export.js';
import { applyBulkStatus, bulkStatusInput, bulkStatusPreview, previewBulkStatus } from '../../modules/catalog/bulk-business-status.js';
import { businessStatusInput, businessStatusQuery, businessStatusScope, previewBusinessStatus, updateBusinessStatus } from '../../modules/catalog/business-status.js';
import { applySharedEdit, previewSharedEdit, sharedUpdateSchema } from '../../modules/catalog/group-shared-edit.js';
import { listProductCatalog, productCatalogQuery } from '../../modules/catalog/products-page.js';
import { forbidden, hasPermission, requireAdmin, requirePermissions } from '../../modules/identity/permissions.js';
import type { Auth } from '../../modules/identity/session.js';
import { readStockBalanceCost } from '../../modules/inventory/stock-balance.js';
import { listProductSuppliers, supplierLookup } from '../../modules/parties/product-suppliers.js';
import { readSpecialPrices } from '../../modules/pricing/product-prices.js';
import type { Schema } from '../../platform/db.js';
import { parse, Problem } from '../../platform/problem.js';
import type { Storage } from '../../platform/storage.js';
import { DB, AUTH, STORAGE, GROUP_EDITS, BUSINESS_STATUS_WRITES, LOCAL_BOOKING_POS } from '../tokens.js';

const requiredCategory = { categoryId: z.uuid({ error: 'Cần chọn Nhóm hàng hợp lệ' }).toLowerCase() };
const productCopyKind = z.enum(['single', 'group']);

@Controller()
export class CatalogController {
  constructor(
    @Inject(DB) private readonly db: Kysely<Schema>,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(STORAGE) private readonly storage: Storage,
    @Inject(GROUP_EDITS) private readonly groupEdits: boolean,
    @Inject(BUSINESS_STATUS_WRITES) private readonly businessStatusWrites: boolean,
    @Inject(LOCAL_BOOKING_POS) private readonly salesEnabled: boolean,
  ) {}

  @Get('api/v1/products') async products(@Req() req: FastifyRequest, @Query('q') q?: string, @Query('unitStatus') unitStatus?: string,
    @Query('usage') usage?: string) {
    const purpose = parse(z.literal('receiving').optional(), usage);
    if (purpose === 'receiving') {
      await this.auth.require(req, 'purchase.view', 'purchase.create');
      if (unitStatus !== undefined) throw new Problem(422, 'INVALID_INPUT', 'Không dùng bộ lọc gán đơn vị khi chọn hàng nhập');
      const rows = await listProducts(this.db, parse(z.string().trim().max(100), q ?? ''), undefined, false, true);
      return rows.map(({id,sku,name,baseUnit,active}) => ({id,sku,name,baseUnit,active}));
    }
    const actor = await this.auth.require(req);
    const canView = hasPermission(actor, 'product.view');
    if (!canView && !hasPermission(actor, 'purchase.create')) throw forbidden();
    if (unitStatus !== undefined) requireAdmin(actor);
    const rows = await listProducts(this.db, parse(z.string().trim().max(100), q ?? ''),
      parse(z.literal('unassigned').optional(), unitStatus), actor.role === 'ADMIN');
    return canView ? rows : rows.map(({ id, sku, name, baseUnit }) => ({ id, sku, name, baseUnit }));
  }


  @Get('api/v1/product-catalog') async catalogPage(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'product.view');
    return listProductCatalog(this.db, parse(productCatalogQuery, query), actor, this.salesEnabled);
  }


  @Get('api/v1/products/:id/forecast') async productForecast(@Req() req:FastifyRequest,@Param('id') id:string) {
    const actor=await this.auth.require(req,'product.view');
    return readProductForecast(this.db,parse(z.uuid(),id),actor);
  }

  @Post('api/v1/product-catalog/export') @HttpCode(200)
  async exportCatalog(@Req() req: FastifyRequest, @Body() body: unknown, @Res() reply: FastifyReply) {
    if (!this.businessStatusWrites) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật xuất hàng hóa');
    this.auth.checkOrigin(req);
    const actor=await this.auth.require(req,'product.view');
    await requireExportReauth(this.db,this.auth,req);
    const file=await exportProductCatalog(this.db,actor,parse(catalogExportInput,body));
    return reply.type(file.type).header('content-disposition','attachment; filename="'+file.name+'"').send(file.body);
  }


  @Get('api/v1/product-list-columns') async productListColumns(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req, 'product.view');
    return getProductListColumns(this.db, actor.id, hasPermission(actor, 'product.saleprice.view'));
  }


  @Put('api/v1/product-list-columns') async updateProductListColumns(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view');
    return saveProductListColumns(this.db, actor.id, body, hasPermission(actor, 'product.saleprice.view'));
  }


  @Post('api/v1/products') async addProduct(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view', 'product.create');
    const input = parse(productSchema.extend(requiredCategory), body);
    if (input.supplierIds !== undefined) requirePermissions(actor, 'supplier.view');
    if (input.salePriceVnd !== undefined || input.unitSetup?.conversions?.some(row => row.salePriceVnd !== undefined)) requirePermissions(actor, 'price.edit');
    if (input.specialPrices) requirePermissions(actor, 'product.saleprice.view', 'price.edit');
    return createProduct(this.db, actor.id, input);
  }


  @Patch('api/v1/products/:id') async patchProduct(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view', 'product.edit');
    const input = parse(updateProductSchema, body);
    if (input.salePriceVnd !== undefined || input.unitSetup?.conversions?.some(row => row.salePriceVnd !== undefined)) requirePermissions(actor, 'price.edit');
    if (input.supplierIds !== undefined) requirePermissions(actor, 'supplier.view');
    if (input.specialPrices) requirePermissions(actor, 'product.saleprice.view', 'price.edit');
    return updateProduct(this.db, actor.id, parse(z.uuid(), id), input, hasPermission(actor, 'product.saleprice.view'));
  }


  @Get('api/v1/products/:id/shared-edit') async sharedEditPreview(@Req() req: FastifyRequest, @Param('id') id: string) {
    if (!this.groupEdits) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật sửa thông tin chung');
    await this.auth.require(req, 'product.view', 'product.edit');
    return previewSharedEdit(this.db, parse(z.uuid(), id));
  }


  @Patch('api/v1/products/:id/shared-edit') async updateSharedEdit(@Req() req: FastifyRequest,
    @Param('id') id: string, @Body() body: unknown) {
    if (!this.groupEdits) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật sửa thông tin chung');
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view', 'product.edit');
    return applySharedEdit(this.db, actor.id, parse(z.uuid(), id), parse(sharedUpdateSchema, body));
  }


  @Post('api/v1/product-business-status/bulk/preview') @HttpCode(200)
  async previewBulkBusinessStatus(@Req() req: FastifyRequest, @Body() body: unknown) {
    if (!this.businessStatusWrites) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật đổi trạng thái hàng hóa');
    this.auth.checkOrigin(req);
    const actor=await this.auth.require(req,'product.view','product.edit');
    return previewBulkStatus(this.db,actor,parse(bulkStatusPreview,body));
  }


  @Patch('api/v1/product-business-status/bulk') async updateBulkBusinessStatus(@Req() req: FastifyRequest, @Body() body: unknown) {
    if (!this.businessStatusWrites) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật đổi trạng thái hàng hóa');
    this.auth.checkOrigin(req);
    const actor=await this.auth.require(req,'product.view','product.edit');
    return applyBulkStatus(this.db,actor,parse(bulkStatusInput,body));
  }


  @Get('api/v1/product-business-status/:scope/:id') async businessStatusPreview(@Req() req: FastifyRequest,
    @Param('scope') scope: string, @Param('id') id: string, @Query() query: unknown) {
    if (!this.businessStatusWrites) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật đổi trạng thái hàng hóa');
    const actor = await this.auth.require(req, 'product.view', 'product.edit');
    const { active } = parse(businessStatusQuery, query);
    if (active) requirePermissions(actor, 'product.inactive.view');
    return previewBusinessStatus(this.db, parse(businessStatusScope, scope), parse(z.uuid().toLowerCase(), id), active, hasPermission(actor, 'product.inactive.view'));
  }


  @Patch('api/v1/product-business-status/:scope/:id') async changeBusinessStatus(@Req() req: FastifyRequest,
    @Param('scope') scope: string, @Param('id') id: string, @Body() body: unknown) {
    if (!this.businessStatusWrites) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật đổi trạng thái hàng hóa');
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view', 'product.edit');
    const input = parse(businessStatusInput, body);
    if (input.active) requirePermissions(actor, 'product.inactive.view');
    return updateBusinessStatus(this.db, actor.id, parse(businessStatusScope, scope), parse(z.uuid().toLowerCase(), id), input);
  }


  @Get('api/v1/products/:id/delete-check') async productDeleteCheck(@Req() req: FastifyRequest, @Param('id') id:string) {
    if (!this.businessStatusWrites) throw new Problem(404,'FEATURE_UNAVAILABLE','Chưa bật xóa hàng hóa');
    requireAdmin(await this.auth.require(req));
    return checkProductDeletion(this.db,parse(z.uuid().toLowerCase(),id));
  }


  @Delete('api/v1/products/:id') @HttpCode(204)
  async removeProduct(@Req() req: FastifyRequest, @Param('id') id:string, @Body() body: unknown) {
    if (!this.businessStatusWrites) throw new Problem(404,'FEATURE_UNAVAILABLE','Chưa bật xóa hàng hóa');
    this.auth.checkOrigin(req);
    const actor=await this.auth.require(req);
    requireAdmin(actor);
    await deleteEligibleProduct(this.db,actor.id,parse(z.uuid().toLowerCase(),id),parse(productDeletionInput,body));
  }


  @Get('api/v1/products/:id/notes') async productNotes(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'product.view');
    return readProductNotes(this.db, parse(z.uuid(), id), actor.role, hasPermission(actor, 'product.inactive.view'));
  }


  @Put('api/v1/products/:id/favorite') async putProductFavorite(@Req() req: FastifyRequest,
    @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view');
    return setProductFavorite(this.db, actor, parse(z.uuid(), id), parse(productFavoriteSchema, body).starred);
  }


  @Patch('api/v1/products/:id/notes') async patchProductNotes(@Req() req: FastifyRequest,
    @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view', 'product.edit');
    return updateProductNotes(this.db, actor.id, parse(z.uuid(), id), parse(productNotesUpdateSchema, body));
  }


  @Post('api/v1/product-groups') async addProductGroup(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view', 'product.create', 'price.edit');
    const input = parse(productGroupSchema.extend(requiredCategory), body);
    if (input.supplierIds !== undefined) requirePermissions(actor, 'supplier.view');
    if (input.variants.some(row => row.specialPrices)) requirePermissions(actor, 'product.saleprice.view');
    return createProductGroup(this.db, actor.id, input);
  }


  @Get('api/v1/product-copies/:kind/:id') async productCopy(@Req() req: FastifyRequest,
    @Param('kind') kind: string, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'product.view', 'product.create');
    return readProductCopy(this.db, parse(productCopyKind, kind), parse(z.uuid().toLowerCase(), id),
      hasPermission(actor, 'product.saleprice.view'));
  }


  @Post('api/v1/product-copies/:kind/:id') async addProductCopy(@Req() req: FastifyRequest,
    @Param('kind') kind: string, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view', 'product.create');
    const input = parse(productCopySchema.extend(requiredCategory), body);
    if (input.rows.some(row => row.salePriceVnd !== undefined)) requirePermissions(actor, 'price.edit');
    return createProductCopy(this.db, actor.id, parse(productCopyKind, kind), parse(z.uuid().toLowerCase(), id), input);
  }


  @Get('api/v1/product-attributes') async productAttributes(@Req() req: FastifyRequest) {
    await this.auth.require(req, 'product.view');
    return listAttributes(this.db);
  }


  @Post('api/v1/product-attributes') async addProductAttribute(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return createAttribute(this.db, actor.id, parse(attributeSchema, body).name);
  }


  @Patch('api/v1/product-attributes/:id') async updateProductAttribute(@Req() req: FastifyRequest,
    @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return renameAttribute(this.db, actor.id, parse(z.uuid(), id), parse(attributeSchema, body).name);
  }


  @Delete('api/v1/product-attributes/:id') @HttpCode(204)
  async removeProductAttribute(@Req() req: FastifyRequest, @Param('id') id: string) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    await deleteAttribute(this.db, actor.id, parse(z.uuid(), id));
  }


  @Post('api/v1/product-image-uploads') async uploadImage(@Req() req: FastifyRequest, @Body() body: Buffer) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view');
    if (!hasPermission(actor, 'product.create') && !hasPermission(actor, 'product.edit')) throw forbidden();
    return uploadProductImage(this.db, this.storage, actor.id, body);
  }


  @Delete('api/v1/product-image-uploads/:id') @HttpCode(204)
  async discardImage(@Req() req: FastifyRequest, @Param('id') id: string) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view');
    if (!hasPermission(actor, 'product.create') && !hasPermission(actor, 'product.edit')) throw forbidden();
    await discardProductUpload(this.db, actor.id, parse(z.uuid().toLowerCase(), id));
  }


  @Get('api/v1/products/:id/images') async productImages(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'product.view');
    return selectProductImages(this.db, parse(z.uuid(), id), hasPermission(actor, 'product.inactive.view'));
  }


  @Get('api/v1/product-images/:id') async image(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'product.view');
    const file = await readProductImage(this.db, this.storage, parse(z.uuid(), id), hasPermission(actor, 'product.inactive.view'));
    return reply.type(file.type).header('content-disposition', 'inline')
      .header('content-security-policy', "default-src 'none'; sandbox")
      .header('cross-origin-resource-policy', 'same-origin').send(file.body);
  }


  @Get('api/v1/product-suppliers') async productSuppliers(@Req() req: FastifyRequest, @Query() query: unknown) {
    await this.auth.require(req, 'product.view', 'supplier.view');
    return listProductSuppliers(this.db, parse(supplierLookup, query).q);
  }


  @Get('api/v1/catalog-settings/:kind') async catalogSettings(@Req() req: FastifyRequest,
    @Param('kind') rawKind: string, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'product.view');
    return listMasterData(this.db, parse(masterKind, rawKind), hasPermission(actor, 'product.inactive.view'),
      parse(masterQuery, query).q);
  }


  @Post('api/v1/catalog-settings/:kind') async addCatalogSetting(@Req() req: FastifyRequest,
    @Param('kind') rawKind: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    if (!hasPermission(actor, 'product.create') && !hasPermission(actor, 'product.edit')) throw forbidden();
    const kind = parse(masterKind, rawKind);
    return createMasterData(this.db, actor.id, kind, parse(masterInput(kind), body));
  }


  @Patch('api/v1/catalog-settings/:kind/:id') async patchCatalogSetting(@Req() req: FastifyRequest,
    @Param('kind') rawKind: string, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    const kind = parse(masterKind, rawKind);
    return updateMasterData(this.db, actor.id, kind, parse(z.uuid().toLowerCase(), id), parse(masterInput(kind), body));
  }


  @Delete('api/v1/catalog-settings/:kind/:id') @HttpCode(204)
  async removeCatalogSetting(@Req() req: FastifyRequest, @Param('kind') rawKind: string, @Param('id') id: string) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    await deleteMasterData(this.db, actor.id, parse(masterKind, rawKind), parse(z.uuid().toLowerCase(), id));
  }


  @Put('api/v1/catalog-settings/categories/order') @HttpCode(204)
  async orderCatalogCategories(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    await reorderCategories(this.db, actor.id, parse(categoryOrder, body));
  }


  @Get('api/v1/products/:id/special-prices') async specialPrices(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'product.view', 'product.saleprice.view');
    return readSpecialPrices(this.db, parse(z.uuid(), id), hasPermission(actor, 'product.inactive.view'));
  }


  @Get('api/v1/products/:id/units') async productUnits(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'product.view');
    return listProductUnitSetup(this.db, parse(z.uuid(), id), hasPermission(actor, 'product.inactive.view'), hasPermission(actor, 'product.saleprice.view'));
  }


  @Get('api/v1/products/:id/receiving-units') async receivingUnits(@Req() req: FastifyRequest, @Param('id') id: string) {
    await this.auth.require(req, 'purchase.view', 'purchase.create');
    return listReceivingUnits(this.db, parse(z.uuid(), id));
  }


  @Get('api/v1/units') async units(@Req() req: FastifyRequest) {
    await this.auth.require(req, 'product.view');
    return listUnits(this.db);
  }


  @Post('api/v1/units') async addUnit(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return createUnit(this.db, actor.id, parse(unitSchema, body).name);
  }


  @Patch('api/v1/units/:id') async updateUnit(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return renameUnit(this.db, actor.id, parse(z.uuid(), id), parse(unitSchema, body).name);
  }


  @Delete('api/v1/units/:id') @HttpCode(204)
  async removeUnit(@Req() req: FastifyRequest, @Param('id') id: string) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    await deleteUnit(this.db, actor.id, parse(z.uuid(), id));
  }


  @Put('api/v1/products/:id/base-unit') async setBaseUnit(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return assignBaseUnit(this.db, actor.id, parse(z.uuid(), id), parse(baseUnitSchema, body).baseUnitId);
  }


  @Get('api/v1/products/:id/related-skus') async relatedSkus(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'product.view');
    return listRelatedSkus(this.db, parse(z.uuid(), id), actor.role, hasPermission(actor, 'product.inactive.view'),
      hasPermission(actor, 'product.saleprice.view'), await canReadBookingDemand(this.db, actor, this.salesEnabled));
  }


  @Post('api/v1/products/:id/related-skus') async addRelatedSku(@Req() req: FastifyRequest,
    @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view', 'product.create', 'price.edit');
    const input = parse(relatedSkuSchema.extend(requiredCategory), body);
    if (input.specialPrices) requirePermissions(actor, 'product.saleprice.view');
    if (input.conversion) requirePermissions(actor, 'product.edit', 'product.saleprice.view');
    return createRelatedSku(this.db, actor.id, parse(z.uuid(), id), input);
  }


  @Get('api/v1/products/:id/stock-balance-cost')
  async stockBalanceCost(@Req() req: FastifyRequest, @Param('id') rawId: string, @Res({ passthrough: true }) reply: FastifyReply) {
    const actor = await this.auth.require(req, 'product.view');
    requireAdmin(actor);
    reply.header('cache-control', 'no-store');
    return readStockBalanceCost(this.db, parse(z.uuid(), rawId));
  }
}

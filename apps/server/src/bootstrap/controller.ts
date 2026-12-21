import {readDailyReport} from '../modules/reports/daily.js';
import {renderReportOutput} from '../modules/reports/output.js';
import {exportInput,pageInput,reportInput,reportScope} from '../modules/reports/contract.js';
import {ReportSnapshots,reportPage,sampleSource} from '../modules/reports/snapshots.js';
import {chartQuery,salesChart} from '../modules/dashboard/chart.js';
import {dashboardRanking,rankingQuery} from '../modules/dashboard/ranking.js';
import {salesActivity} from '../modules/dashboard/activity.js';
import {salesSummary} from '../modules/dashboard/revenue.js';
import { reconcileCashbook } from '../modules/cashbook/reconciliation.js';
import { bookingDepositInfo, cancelBookingWithDeposit, cancelDepositInput, receiveBookingDeposit, receiveDepositInput, refundBookingDeposit, refundDepositInput } from '../modules/cashbook/booking-deposits.js';
import { createCashTransfer, createManualVoucher, manualVoucherInput, transferInput, voidCashInput, voidCashTransfer, voidManualVoucher } from '../modules/cashbook/workflow.js';
import { listCashVouchers, readCashVoucher, voucherQuery } from '../modules/cashbook/directory.js';
import { createFund, createFundInput, listFundSettings, removeFund, removeFundInput, updateFund, updateFundInput } from '../modules/cashbook/accounts.js';
import { cashId } from '../modules/cashbook/operations.js';
import { listStocktakeFavorites, setStocktakeFavorite, stocktakeFavoriteInput } from '../modules/stocktake/favorites.js';
import { copyStocktakeCandidate, editStocktakeDraft, editStocktakeNote, stocktakeEditDraftInput, stocktakeEditNoteInput } from '../modules/stocktake/draft-mutations.js';
import { postPurchaseReturn, previewPurchaseReturn, purchaseReturnPostInput, purchaseReturnPreviewInput } from '../modules/purchase-returns/return-post.js';
import { cancelPurchaseReturnDraft, createPurchaseReturnDraft, purchaseReturnCancelInput, purchaseReturnCreateInput,
  purchaseReturnNoteInput, purchaseReturnUpdateInput, updatePurchaseReturnDraft, updatePurchaseReturnNotes } from '../modules/receiving/purchase-return-draft.js';
import { listReceiptWorkspaceProducts, listReceiptWorkspaceReceivers, receiptWorkspaceProductQuery } from '../modules/receiving/receipt-picker.js';
import { cancelReceiptWorkspace, createReceiptWorkspace, receiptWorkspaceCancelInput, receiptWorkspaceCreateInput,
  receiptWorkspaceNoteInput, receiptWorkspaceUpdateInput, updateCompletedReceiptNote, updateReceiptWorkspace } from '../modules/receiving/receipt-draft.js';
import { posCustomerQuery, posCustomers, posItemQuery, posItems, posOptions } from '../modules/sales/pos-picker.js';
import { createDeliveryInvoice, deliveryInput, deliverySettings, settingsInput, updateDeliverySettings } from '../modules/delivery/create.js';
import { codInput, receiveReturn, returnInput, settleCod } from '../modules/delivery/settlement.js';
import { codOptions, codOptionsQuery } from '../modules/delivery/cod-options.js';
import { cancelDeliveryInvoice, cancelInput, transitionInput, transitionShipment } from '../modules/delivery/workflow.js';
import { deliveryOverview, overviewQuery } from '../modules/delivery/overview.js';
import { listShipments, readShipment, shipmentQuery } from '../modules/delivery/directory.js';
import {receiveSalesReturn,receiveSalesReturnInput} from '../modules/sales/return-post.js';
import {confirmSalesRefund,salesRefundInput,salesRefundOptions} from '../modules/sales/return-refund.js';
import {returnOptions} from '../modules/sales/return-source.js';
import {listSalesReturns,readSalesReturn,salesReturnQuery} from '../modules/sales/return-directory.js';
import { invoiceQuery, listInvoices, readInvoice } from '../modules/sales/invoice-directory.js';
import { bookingPosBody, checkoutPos, confirmLocalBookingPos, posCheckoutInput } from '../modules/sales/pos-source.js';
import { listPosCashWarehouses } from '../modules/cashbook/pos-cash.js';
import { canReadBookingDemand } from '../modules/catalog/booking-demand.js';
import { bookingEditInput, editBooking } from '../modules/booking/booking-edit.js';
import { bookingListQuery } from '../modules/booking/booking-search.js';
import { bookingInput, bookingCancelInput, listBookings, createBooking, openBooking, cancelBooking } from '../modules/booking/bookings.js';
import { balanceStocktake, cancelStocktake, previewStocktake, stocktakeBalanceInput, stocktakeCancelInput, stocktakePreviewInput } from '../modules/stocktake/finalize.js';
import { Body, Controller, Delete, Get, Header, HttpCode, Inject, Param, Patch, Post, Put, Query, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import { attributeSchema, createAttribute, deleteAttribute, listAttributes, renameAttribute } from '../modules/catalog/attributes.js';
import {
  assignBaseUnit, baseUnitSchema, createProduct, listProducts, listRelatedSkus, productSchema, updateProduct, updateProductSchema,
} from '../modules/catalog/service.js';
import { listProductUnitSetup, listReceivingUnits } from '../modules/catalog/unit-setup.js';
import { createUnit, deleteUnit, listUnits, renameUnit, unitSchema } from '../modules/catalog/units.js';
import { getProductListColumns, saveProductListColumns } from '../modules/catalog/product-list-columns.js';
import { productFavoriteSchema, setProductFavorite } from '../modules/catalog/product-favorites.js';
import { createProductCopy, productCopySchema, readProductCopy } from '../modules/catalog/product-copy.js';
import { productNotesUpdateSchema, readProductNotes, updateProductNotes } from '../modules/catalog/product-notes.js';
import { createProductGroup, createRelatedSku, productGroupSchema, relatedSkuSchema } from '../modules/catalog/product-variants.js';
import { categoryOrder, createMasterData, deleteMasterData, listMasterData, masterInput, masterKind, masterQuery,
  reorderCategories, updateMasterData } from '../modules/catalog/master-data.js';
import { discardProductUpload, readProductImage, selectProductImages, uploadProductImage } from '../modules/catalog/product-images.js';
import { checkProductDeletion, deleteEligibleProduct, productDeletionInput } from '../modules/catalog/product-deletion.js';
import { catalogExportInput, exportProductCatalog } from '../modules/catalog/catalog-export.js';
import { applyBulkStatus, bulkStatusInput, bulkStatusPreview, previewBulkStatus } from '../modules/catalog/bulk-business-status.js';
import { businessStatusInput, businessStatusQuery, businessStatusScope, previewBusinessStatus, updateBusinessStatus } from '../modules/catalog/business-status.js';
import { applySharedEdit, previewSharedEdit, sharedUpdateSchema } from '../modules/catalog/group-shared-edit.js';
import { listProductCatalog, productCatalogQuery } from '../modules/catalog/products-page.js';
import { forbidden, hasPermission, requireAdmin, requirePermissions } from '../modules/identity/permissions.js';
import type { Auth } from '../modules/identity/session.js';
import { readStaffPermissions, staffPermissionsInput, updateStaffPermissions } from '../modules/identity/staff-permissions.js';
import type { StaffProvider } from '../modules/identity/staff-provider.js';
import { listAvailableEmployees, createStaff, editStaff, setStaffActive, resetStaffPassword,
  staffCreateInput, staffEditInput, staffActiveInput, staffPasswordInput } from '../modules/identity/staff-accounts.js';
import { changeEmployeeStatus,employeeStatus } from '../modules/identity/employee-status.js';
import { employeeAvatar,changeEmployeeAvatar } from '../modules/identity/employee-avatar.js';
import { createEmployee,employeeCreate,employeeEdit,updateEmployee } from '../modules/identity/employee-profile.js';
import { employeeQuery,employeeListColumns,listEmployees,readEmployee,readEmployeeColumns,saveEmployeeColumns } from '../modules/identity/employee-directory.js';
import { listUserAccounts, readUserAccount, userDirectoryQuery } from '../modules/identity/user-directory.js';
import { exportStockLedger, readStockLedger, stockLedgerExportInput } from '../modules/inventory/stock-ledger.js';
import { readStockBalanceCost } from '../modules/inventory/stock-balance.js';
import { exportPurchaseReturnDirectory, getPurchaseReturnListColumns, purchaseReturnColumnsInput, purchaseReturnExportInput,
  purchaseReturnFavoriteInput, purchaseReturnTemplate, savePurchaseReturnListColumns, setPurchaseReturnFavorite } from '../modules/receiving/purchase-return-list-tools.js';
import { exportReceiptDirectory, getReceiptListColumns, receiptColumnsInput, receiptExportInput, receiptFavoriteInput,
  saveReceiptListColumns, setReceiptFavorite } from '../modules/receiving/receipt-list-tools.js';
import { exportSuppliers, getSupplierListColumns, saveSupplierListColumns, supplierColumnsInput, supplierExportInput } from '../modules/parties/supplier-export.js';
import { listProductSuppliers, supplierLookup } from '../modules/parties/product-suppliers.js';
import { changeCustomerStatus, customerAddressInput, customerStatusInput, readCustomerAddresses,
  saveCustomerAddress } from '../modules/parties/customer-addresses.js';
import { customerPolicyInput, readCustomerPolicy, updateCustomerPolicy } from '../modules/parties/customer-policy.js';
import { customerExportInput, exportCustomers } from '../modules/parties/customer-export.js';
import { createCustomer, createCustomerInput, updateCustomer, updateCustomerInput } from '../modules/parties/customer-profile.js';
import { customerSearchInput, readCustomer, searchCustomers } from '../modules/parties/customers.js';
import { createSupplier, createSupplierGroup, listSupplierGroups, listSuppliers, readSupplier,
  supplierCreate, supplierGroupInput, supplierListQuery, supplierPatch, updateSupplier } from '../modules/parties/suppliers.js';
import { createPriceListSchema, createSalePriceList, listSalePriceLists, priceListQuery, readSpecialPrices,
  listPriceListItems, priceListItemsQuery, priceListItemWrite, writePriceListItem } from '../modules/pricing/product-prices.js';
import { listPurchaseReturns, listPurchaseReturnSources, purchaseReturnDirectoryQuery, purchaseReturnHistoryQuery,
  purchaseReturnSourceQuery, readPurchaseReturn, readPurchaseReturnPdfRecord, readPurchaseReturnSourceForViewer } from '../modules/receiving/purchase-return-directory.js';
import { listReceiptDirectory, readReceiptWorkspace, receiptDirectoryQuery } from '../modules/receiving/receipt-directory.js';
import { completeReceipt, createDraft, draftSchema, listSupplierReceiptHistory, readCompletedReceipt, supplierReceiptHistoryQuery } from '../modules/receiving/receipts.js';
import { postWorkspaceReceipt, previewWorkspaceReceipt, receiptPostInput, receiptPreviewInput } from '../modules/receiving/receipt-workspace-post.js';
import type { Schema } from '../platform/db.js';
import { parse, Problem } from '../platform/problem.js';
import type { Storage } from '../platform/storage.js';
import { exportStocktakeDetail, exportStocktakes, getStocktakeColumns, previewStocktakeImport, saveStocktakeColumns,
  stocktakeColumnsInput, stocktakeDetailExportInput, stocktakeExportInput, stocktakeImportInput, stocktakeImportTemplate } from '../modules/stocktake/file-tools.js';
import { createStocktakeDraft, readStocktakeDraft, searchStocktakeProducts,
  stocktakeDraftInput, stocktakeSearch } from '../modules/stocktake/drafts.js';

import { administrativeAreasQuery, listAdministrativeAreas } from '../modules/administrative-areas/catalog.js';
import { putStoreLogo, readCurrentStoreLogo, removeStoreLogo, storeLogoVersion } from '../modules/store-profile/store-logo.js';
import { readStoreProfile, storeProfilePatch, updateStoreProfile } from '../modules/store-profile/store-profile.js';
import { listStocktakeDirectory, stocktakeDirectoryQuery } from '../modules/stocktake/directory.js';

export const LOCAL_BOOKING_POS = Symbol('LOCAL_BOOKING_POS');
export const BUSINESS_STATUS_WRITES = Symbol('BUSINESS_STATUS_WRITES');
export const GROUP_EDITS = Symbol('GROUP_EDITS');
export const STAFF_PROVIDER = Symbol('STAFF_PROVIDER');
export const DB = Symbol('DB');
export const AUTH = Symbol('AUTH');
export const APP_ORIGIN = Symbol('APP_ORIGIN');
export const STORAGE = Symbol('STORAGE');
const requiredCategory = { categoryId: z.uuid({ error: 'Cần chọn Nhóm hàng hợp lệ' }).toLowerCase() };
const productCopyKind = z.enum(['single', 'group']);

@Controller()
export class HttpController {
  constructor(@Inject(DB) private readonly db: Kysely<Schema>, @Inject(AUTH) private readonly auth: Auth,
    @Inject(STAFF_PROVIDER) private readonly staffProvider: StaffProvider,
    @Inject(STORAGE) private readonly storage: Storage, @Inject(GROUP_EDITS) private readonly groupEdits: boolean,
    @Inject(BUSINESS_STATUS_WRITES) private readonly businessStatusWrites: boolean,
    @Inject(LOCAL_BOOKING_POS) private readonly localBookingPos: boolean,
    @Inject(APP_ORIGIN) private readonly appOrigin: string) {}


  @Get('api/v1/dashboard/sales') @Header('Cache-Control','no-store')
  async dashboardSales(@Req() req:FastifyRequest) {
    if(!this.localBookingPos)throw new Problem(404,'DASHBOARD_SALES_DISABLED','Dữ liệu bán hàng chưa được bật.');
    requireAdmin(await this.auth.require(req));
    return salesSummary(this.db);
  }

  @Get('api/v1/dashboard/revenue') @Header('Cache-Control','no-store')
  async dashboardRevenue(@Req() req:FastifyRequest,@Query() input:unknown) {
    if(!this.localBookingPos)throw new Problem(404,'DASHBOARD_SALES_DISABLED','Dữ liệu bán hàng chưa được bật.');
    requireAdmin(await this.auth.require(req));
    return salesChart(this.db,parse(chartQuery,input));
  }

  @Get('api/v1/dashboard/ranking') @Header('Cache-Control','no-store')
  async dashboardRanking(@Req() req:FastifyRequest,@Query() input:unknown) {
    if(!this.localBookingPos)throw new Problem(404,'DASHBOARD_SALES_DISABLED','Dữ liệu bán hàng chưa được bật.');
    requireAdmin(await this.auth.require(req));
    return dashboardRanking(this.db,parse(rankingQuery,input));
  }

  @Get('api/v1/dashboard/activity') @Header('Cache-Control','no-store')
  async dashboardActivity(@Req() req:FastifyRequest) {
    if(!this.localBookingPos)throw new Problem(404,'DASHBOARD_SALES_DISABLED','Dữ liệu bán hàng chưa được bật.');
    requireAdmin(await this.auth.require(req));
    return salesActivity(this.db);
  }

  private readonly reportSnapshots=new ReportSnapshots();

  private async reportActor(req:FastifyRequest,write=false) {
    if(!this.localBookingPos)throw new Problem(404,'REPORT_DISABLED','Báo cáo thử chưa được bật.');
    if(write)this.auth.checkOrigin(req);
    return this.auth.require(req,'report.daily.view');
  }

  @Post('api/v1/reports/snapshots') @Header('Cache-Control','no-store')
  async createReportSnapshot(@Req() req:FastifyRequest,@Body() input:unknown) {
    const actor=await this.reportActor(req,true);
    const filter=parse(reportInput,input);
    const at=new Date();
    if(filter.report==='ENGINE_SAMPLE')return reportPage(this.reportSnapshots.create(actor,filter,sampleSource(at),at),{page:1});
    const scope=reportScope(actor,filter.report);
    const {rows,...projection}=await readDailyReport(this.db,actor,filter,at);
    const current=await this.reportActor(req);
    if(reportScope(current,filter.report).access!==scope.access)throw new Problem(409,'REPORT_ACCESS_CHANGED','Quyền báo cáo đã đổi. Hãy lập lại.');
    return reportPage(this.reportSnapshots.create(current,filter,rows,at,projection),{page:1});
  }

  @Get('api/v1/reports/snapshots/:id') @Header('Cache-Control','no-store')
  async readReportSnapshot(@Req() req:FastifyRequest,@Param('id') id:string,@Query() query:unknown) {
    const actor=await this.reportActor(req);
    return reportPage(this.reportSnapshots.read(actor,parse(z.uuid(),id)),parse(pageInput,query));
  }

  private readonly reportExports=new Set<string>();

  @Post('api/v1/reports/snapshots/:id/export') @HttpCode(200) @Header('Cache-Control','no-store')
  async exportReportSnapshot(@Req() req:FastifyRequest,@Res() reply:FastifyReply,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.reportActor(req,true);
    const input=parse(exportInput,body);
    const s=this.reportSnapshots.read(actor,parse(z.uuid(),id));
    if(s.filters.report!=='ENGINE_SAMPLE')requirePermissions(actor,input.format==='print'?'report.daily.print':'report.daily.export');
    if(this.reportExports.has(actor.id)||this.reportExports.size>=2)
      throw new Problem(429,'REPORT_EXPORT_BUSY','Đang chuẩn bị file. Hãy thử lại sau.');
    this.reportExports.add(actor.id);
    try {
      const file=await renderReportOutput(s,input);
      if(file.body.byteLength>16*1024*1024)throw new Problem(422,'REPORT_OUTPUT_TOO_LARGE','File quá lớn. Hãy thu hẹp kỳ.');
      this.reportSnapshots.read(await this.reportActor(req),s.id);
      await this.db.insertInto('audit_logs').values({actor_id:actor.id,action:s.filters.report==='ENGINE_SAMPLE'?'report.sample.export':'report.daily.export',entity_id:s.id,
        details:JSON.stringify({report:s.filters.report,from:s.filters.from,to:s.filters.to,
          fromTime:s.filters.fromTime,untilTime:s.filters.untilTime,sku:s.filters.sku,asOf:s.asOf,count:s.rows.length,
          format:input.format,orientation:input.orientation})}).execute();
      this.reportSnapshots.read(await this.reportActor(req),s.id);
      return reply.type(file.type).header('Content-Disposition',(input.format==='print'?'inline':'attachment')+'; filename="'+file.name+'"').send(file.body);
    }finally{this.reportExports.delete(actor.id);}
  }

  private async cashbookAdmin(req: FastifyRequest, writes = false) {
    if (!this.localBookingPos) throw new Problem(404, 'CASHBOOK_DISABLED', 'Sổ quỹ chỉ bật trên môi trường thử cô lập.');
    if (writes) this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return actor;
  }

  private async invoiceAdmin(req: FastifyRequest, writes = false) {
    if (!this.localBookingPos) throw new Problem(404,'INVOICE_DISABLED','Hóa đơn chỉ bật trên môi trường thử cô lập.');
    if (writes) this.auth.checkOrigin(req);
    const actor=await this.auth.require(req);
    requireAdmin(actor);
    return actor;
  }
  @Post('api/v1/pos/checkout') @HttpCode(200) @Header('Cache-Control','no-store')
  async postPosCheckout(@Req() req: FastifyRequest,@Body() body:unknown) {
    const actor=await this.invoiceAdmin(req,true);
    return checkoutPos(this.db,actor.id,parse(posCheckoutInput,body));
  }
  private async deliveryAdmin(req: FastifyRequest,writes=false) {
    if(!this.localBookingPos) throw new Problem(404,'DELIVERY_DISABLED','Giao hàng chỉ bật trên môi trường thử cô lập.');
    if(writes) this.auth.checkOrigin(req);
    const actor=await this.auth.require(req);
    requireAdmin(actor);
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

  @Post('api/v1/delivery-invoices') @HttpCode(200) @Header('Cache-Control','no-store')
  async newDeliveryInvoice(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.deliveryAdmin(req,true);
    return createDeliveryInvoice(this.db,actor.id,parse(deliveryInput,body));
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
  @Post('api/v1/shipments/:id/return') @HttpCode(200) @Header('Cache-Control','no-store')
  async receiveShipmentReturn(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.deliveryAdmin(req,true);
    return receiveReturn(this.db,actor.id,parse(z.uuid(),id),parse(returnInput,body));
  }
  @Post('api/v1/shipments/:id/transitions') @HttpCode(200) @Header('Cache-Control','no-store')
  async moveShipment(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.deliveryAdmin(req,true);
    return transitionShipment(this.db,actor.id,parse(z.uuid(),id),parse(transitionInput,body));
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
  @Get('api/v1/shipments') @Header('Cache-Control','no-store')
  async shipments(@Req() req:FastifyRequest,@Query() query:unknown) {
    await this.deliveryAdmin(req);
    return listShipments(this.db,parse(shipmentQuery,query));
  }

  @Get('api/v1/shipments/:id') @Header('Cache-Control','no-store')
  async shipment(@Req() req:FastifyRequest,@Param('id') id:string) {
    await this.deliveryAdmin(req);
    return readShipment(this.db,parse(z.uuid(),id));
  }

  @Get('api/v1/pos/options') @Header('Cache-Control','no-store')
  async posChoices(@Req() req: FastifyRequest) {
    await this.invoiceAdmin(req);
    return posOptions(this.db);
  }
  @Get('api/v1/pos/items') @Header('Cache-Control','no-store')
  async posItemChoices(@Req() req: FastifyRequest,@Query() query:unknown) {
    await this.invoiceAdmin(req);
    return posItems(this.db,parse(posItemQuery,query));
  }
  @Get('api/v1/pos/customers') @Header('Cache-Control','no-store')
  async posCustomerChoices(@Req() req: FastifyRequest,@Query() query:unknown) {
    await this.invoiceAdmin(req);
    return posCustomers(this.db,parse(posCustomerQuery,query).q);
  }
  @Post('api/v1/sales-returns') @HttpCode(200) @Header('Cache-Control','no-store')
  async receiveReturn(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.invoiceAdmin(req,true);
    return receiveSalesReturn(this.db,actor.id,parse(receiveSalesReturnInput,body));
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
    await this.invoiceAdmin(req);
    return listSalesReturns(this.db,parse(salesReturnQuery,query));
  }
  @Get('api/v1/sales-returns/:id') @Header('Cache-Control','no-store')
  async salesReturn(@Req() req:FastifyRequest,@Param('id') id:string) {
    await this.invoiceAdmin(req);
    return readSalesReturn(this.db,parse(z.uuid(),id));
  }
  @Get('api/v1/invoices') @Header('Cache-Control','no-store')
  async invoices(@Req() req: FastifyRequest, @Query() query: unknown) {
    await this.invoiceAdmin(req);
    return listInvoices(this.db,parse(invoiceQuery,query));
  }
  @Get('api/v1/invoices/:id/sales-return-options') @Header('Cache-Control','no-store')
  async salesReturnOptions(@Req() req:FastifyRequest,@Param('id') id:string) {
    await this.invoiceAdmin(req);
    return returnOptions(this.db,parse(z.uuid(),id));
  }
  @Get('api/v1/invoices/:id') @Header('Cache-Control','no-store')
  async invoice(@Req() req: FastifyRequest,@Param('id') id: string) {
    await this.invoiceAdmin(req);
    return readInvoice(this.db,parse(z.uuid(),id));
  }
  @Get('api/v1/cashbook/accounts') @Header('Cache-Control','no-store')
  async fundSettings(@Req() req: FastifyRequest) {
    await this.cashbookAdmin(req);
    return listFundSettings(this.db);
  }

  @Post('api/v1/cashbook/accounts')
  async newFund(@Req() req: FastifyRequest, @Body() body: unknown) {
    return createFund(this.db,(await this.cashbookAdmin(req,true)).id,parse(createFundInput,body));
  }

  @Patch('api/v1/cashbook/accounts/:id')
  async patchFund(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    return updateFund(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(updateFundInput,body));
  }

  @Post('api/v1/cashbook/accounts/:id/remove') @HttpCode(200)
  async removeFund(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    return removeFund(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(removeFundInput,body));
  }


  @Get('api/v1/cashbook/vouchers') @Header('Cache-Control','no-store')
  async cashVouchers(@Req() req: FastifyRequest, @Query() query: unknown) {
    await this.cashbookAdmin(req);
    return listCashVouchers(this.db,parse(voucherQuery,query));
  }

  @Get('api/v1/cashbook/vouchers/:id') @Header('Cache-Control','no-store')
  async cashVoucher(@Req() req: FastifyRequest, @Param('id') id: string) {
    await this.cashbookAdmin(req);
    return readCashVoucher(this.db,parse(cashId,id));
  }


  @Post('api/v1/cashbook/vouchers')
  async newCashVoucher(@Req() req: FastifyRequest, @Body() body: unknown) {
    return createManualVoucher(this.db,(await this.cashbookAdmin(req,true)).id,parse(manualVoucherInput,body));
  }

  @Post('api/v1/cashbook/vouchers/:id/void') @HttpCode(200)
  async voidVoucher(@Req() req: FastifyRequest, @Param('id') id:string, @Body() body: unknown) {
    return voidManualVoucher(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(voidCashInput,body));
  }

  @Post('api/v1/cashbook/transfers')
  async cashTransfer(@Req() req: FastifyRequest, @Body() body:unknown) {
    return createCashTransfer(this.db,(await this.cashbookAdmin(req,true)).id,parse(transferInput,body));
  }

  @Post('api/v1/cashbook/transfers/:id/void') @HttpCode(200)
  async voidTransfer(@Req() req: FastifyRequest, @Param('id') id:string, @Body() body:unknown) {
    return voidCashTransfer(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(voidCashInput,body));
  }


  @Get('api/v1/bookings/:id/deposits') @Header('Cache-Control','no-store')
  async depositInfo(@Req() req:FastifyRequest,@Param('id') id:string) {
    await this.cashbookAdmin(req);
    return bookingDepositInfo(this.db,parse(cashId,id));
  }

  @Post('api/v1/bookings/:id/deposits')
  async depositReceive(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    return receiveBookingDeposit(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(receiveDepositInput,body));
  }

  @Post('api/v1/bookings/:id/deposits/:receiptId/refund') @HttpCode(200)
  async depositRefund(@Req() req:FastifyRequest,@Param('id') id:string,@Param('receiptId') receiptId:string,@Body() body:unknown) {
    return refundBookingDeposit(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(cashId,receiptId),parse(refundDepositInput,body));
  }

  @Post('api/v1/bookings/:id/deposits/cancel-booking') @HttpCode(200)
  async depositCancel(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    return cancelBookingWithDeposit(this.db,(await this.cashbookAdmin(req,true)).id,parse(cashId,id),parse(cancelDepositInput,body));
  }


  @Get('api/v1/cashbook/reconciliation') @Header('Cache-Control','no-store')
  async cashbookReconciliation(@Req() req:FastifyRequest) {
    await this.cashbookAdmin(req);
    return reconcileCashbook(this.db);
  }

  @Get('health/live') live() { return { status: 'ok' }; }

  @Get('health/ready') async ready() {
    try { await sql`select 1`.execute(this.db); }
    catch { throw new Problem(503, 'DATABASE_UNAVAILABLE', 'Cơ sở dữ liệu chưa sẵn sàng'); }
    return { status: 'ok' };
  }

  @Get('auth/login') login(@Res() reply: FastifyReply) { return this.auth.start(reply); }
  @Get('auth/account') account(@Req() req:FastifyRequest,@Res() reply:FastifyReply) { return this.auth.account(req,reply); }
  @Get('auth/callback') callback(@Req() req: FastifyRequest, @Res() reply: FastifyReply) { return this.auth.callback(req, reply); }
  @Post('auth/logout') logout(@Req() req: FastifyRequest, @Res() reply: FastifyReply) { return this.auth.logout(req, reply); }
  @Get('api/v1/session') @Header('Cache-Control', 'no-store') async session(@Req() req: FastifyRequest) {
    return { ...await this.auth.require(req), stocktakeWorkspace: this.businessStatusWrites, cashbookWorkspace: this.localBookingPos };
  }

  @Get('api/v1/settings/store-profile') async storeProfile(@Req() req: FastifyRequest) {
    requireAdmin(await this.auth.require(req));
    return readStoreProfile(this.db, this.appOrigin);
  }

  @Patch('api/v1/settings/store-profile') async patchStoreProfile(@Req() req: FastifyRequest, @Body() body: unknown) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    this.auth.checkOrigin(req);
    return updateStoreProfile(this.db, actor.id, this.appOrigin, parse(storeProfilePatch, body));
  }

  @Get('api/v1/settings/store-profile/logo')
  async storeLogo(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    requireAdmin(await this.auth.require(req));
    const file = await readCurrentStoreLogo(this.db, this.storage);
    return reply.type(file.type).send(file.bytes);
  }

  @Put('api/v1/settings/store-profile/logo')
  async uploadStoreLogo(@Req() req: FastifyRequest, @Query() query: unknown, @Body() body: unknown) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    this.auth.checkOrigin(req);
    return putStoreLogo(this.db, this.storage, actor.id, this.appOrigin, parse(storeLogoVersion, query).expectedVersion,
      body, req.headers['content-type']);
  }

  @Delete('api/v1/settings/store-profile/logo')
  async deleteStoreLogo(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    this.auth.checkOrigin(req);
    return removeStoreLogo(this.db, actor.id, this.appOrigin, parse(storeLogoVersion, query).expectedVersion);
  }

  @Get('api/v1/settings/store-profile/administrative-areas') async storeAdministrativeAreas(@Req() req: FastifyRequest, @Query() query: unknown) {
    requireAdmin(await this.auth.require(req));
    return listAdministrativeAreas(parse(administrativeAreasQuery, query).provinceCode);
  }

  @Get('api/v1/users') async userAccounts(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return listUserAccounts(this.db, actor, parse(userDirectoryQuery, query));
  }

  @Get('api/v1/employees') @Header('Cache-Control','no-store')
  async employees(@Req() req:FastifyRequest,@Query() query:unknown) {
    requireAdmin(await this.auth.require(req));
    return listEmployees(this.db,parse(employeeQuery,query));
  }

  @Get('api/v1/employees/:id') @Header('Cache-Control','no-store')
  async employee(@Req() req:FastifyRequest,@Param('id') id:string) {
    requireAdmin(await this.auth.require(req));
    return readEmployee(this.db,parse(z.uuid(),id));
  }

  @Post('api/v1/employees') @Header('Cache-Control','no-store')
  async createEmployee(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.staffManager(req);
    return createEmployee(this.db,actor,parse(employeeCreate,body));
  }

  @Patch('api/v1/employees/:id') @Header('Cache-Control','no-store')
  async updateEmployee(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.staffManager(req);
    return updateEmployee(this.db,actor,parse(z.uuid(),id),parse(employeeEdit,body));
  }

  @Post('api/v1/employees/:id/status') @HttpCode(200) @Header('Cache-Control','no-store')
  async setEmployeeStatus(@Req() req:FastifyRequest,@Param('id') id:string,@Body() body:unknown) {
    const actor=await this.staffManager(req);
    return changeEmployeeStatus(this.db,this.staffProvider,actor.id,parse(z.uuid(),id),parse(employeeStatus,body));
  }

  @Get('api/v1/employees/:id/avatar') @Header('Cache-Control','no-store')
  async employeeAvatar(@Req() req:FastifyRequest,@Param('id') id:string,@Res() reply:FastifyReply) {
    requireAdmin(await this.auth.require(req));
    const avatar=await employeeAvatar(this.db,this.storage,parse(z.uuid(),id));
    return reply.type(avatar.type).send(avatar.bytes);
  }

  @Put('api/v1/employees/:id/avatar') @Header('Cache-Control','no-store')
  async putEmployeeAvatar(@Req() req:FastifyRequest,@Param('id') id:string,@Query() query:unknown,@Body() body:unknown) {
    const actor=await this.staffManager(req);
    return changeEmployeeAvatar(this.db,this.storage,actor.id,parse(z.uuid(),id),parse(storeLogoVersion,query).expectedVersion,
      {bytes:body,type:req.headers['content-type']});
  }

  @Delete('api/v1/employees/:id/avatar') @Header('Cache-Control','no-store')
  async deleteEmployeeAvatar(@Req() req:FastifyRequest,@Param('id') id:string,@Query() query:unknown) {
    const actor=await this.staffManager(req);
    return changeEmployeeAvatar(this.db,this.storage,actor.id,parse(z.uuid(),id),parse(storeLogoVersion,query).expectedVersion);
  }

  @Get('api/v1/employee-list-columns') @Header('Cache-Control','no-store')
  async employeeColumns(@Req() req:FastifyRequest) {
    const actor=await this.auth.require(req);
    requireAdmin(actor);
    return readEmployeeColumns(this.db,actor.id);
  }

  @Put('api/v1/employee-list-columns') @Header('Cache-Control','no-store')
  async updateEmployeeColumns(@Req() req:FastifyRequest,@Body() body:unknown) {
    const actor=await this.staffManager(req);
    return saveEmployeeColumns(this.db,actor.id,parse(employeeListColumns,body));
  }

  @Get('api/v1/users/available-employees')
  async availableEmployees(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return listAvailableEmployees(this.db, actor);
  }

  private async staffManager(req: FastifyRequest) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return actor;
  }

  @Post('api/v1/users')
  async addStaff(@Req() req: FastifyRequest, @Body() body: unknown) {
    const actor = await this.staffManager(req);
    return createStaff(this.db, actor, this.staffProvider, parse(staffCreateInput, body));
  }

  @Patch('api/v1/users/:id')
  async updateStaff(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.staffManager(req);
    return editStaff(this.db, actor, parse(z.uuid(), id), parse(staffEditInput, body));
  }

  @Post('api/v1/users/:id/status') @HttpCode(200)
  async staffStatus(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.staffManager(req);
    return setStaffActive(this.db, actor, this.staffProvider, parse(z.uuid(), id), parse(staffActiveInput, body));
  }

  @Post('api/v1/users/:id/reset-password') @HttpCode(200)
  async staffPassword(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.staffManager(req);
    return resetStaffPassword(this.db, actor, this.staffProvider, parse(z.uuid(), id), parse(staffPasswordInput, body));
  }

  @Get('api/v1/users/:id/permissions') @Header('Cache-Control', 'no-store')
  async getStaffPermissions(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return readStaffPermissions(this.db, actor, parse(z.uuid(), id), this.businessStatusWrites);
  }

  @Put('api/v1/users/:id/permissions') @Header('Cache-Control', 'no-store')
  async putStaffPermissions(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    const actor = await this.staffManager(req);
    return updateStaffPermissions(this.db, actor, parse(z.uuid(), id), parse(staffPermissionsInput, body), this.businessStatusWrites);
  }

  @Get('api/v1/users/:id') async userAccount(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return readUserAccount(this.db, actor, parse(z.uuid(), id));
  }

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
    return listProductCatalog(this.db, parse(productCatalogQuery, query), actor, this.businessStatusWrites);
  }

  @Post('api/v1/product-catalog/export') @HttpCode(200)
  async exportCatalog(@Req() req: FastifyRequest, @Body() body: unknown, @Res() reply: FastifyReply) {
    if (!this.businessStatusWrites) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật xuất hàng hóa');
    this.auth.checkOrigin(req);
    const actor=await this.auth.require(req,'product.view');
    const file=await exportProductCatalog(this.db,actor,parse(catalogExportInput,body));
    return reply.type(file.type).header('content-disposition','attachment; filename="'+file.name+'"').send(file.body);
  }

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
    const file = await exportPurchaseReturnDirectory(this.db, actor, parse(purchaseReturnExportInput, body));
    return reply.type(file.type).header('content-disposition', 'attachment; filename="' + file.name + '"').send(file.body);
  }

  @Get('api/v1/purchase-return-sources/:id/template')
  async returnImportTemplate(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.return.view', 'purchase.return.create');
    const file = await purchaseReturnTemplate(this.db, actor, parse(z.uuid(), id));
    return reply.type(file.type).header('content-disposition', 'attachment; filename="TraHangNhap_Mau.xlsx"').send(file.body);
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

  @Post('api/v1/customers/search') @HttpCode(200)
  async customerSearch(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'customer.view');
    return searchCustomers(this.db, parse(customerSearchInput, body), hasPermission(actor, 'customer.sensitive.view'));
  }

  @Post('api/v1/customers')
  async customerCreate(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'customer.view', 'customer.sensitive.view', 'customer.create');
    return createCustomer(this.db, actor.id, parse(createCustomerInput, body));
  }

  @Patch('api/v1/customers/:id')
  async customerUpdate(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'customer.view', 'customer.sensitive.view', 'customer.edit');
    const input = parse(updateCustomerInput, body);
    if (input.profileAddress) requirePermissions(actor, 'customer.address.edit');
    return updateCustomer(this.db, actor.id, parse(z.uuid(), id), input);
  }

  @Get('api/v1/settings/customers')
  async customerSettings(@Req() req: FastifyRequest) {
    requireAdmin(await this.auth.require(req));
    return readCustomerPolicy(this.db);
  }

  @Patch('api/v1/settings/customers')
  async customerSettingsUpdate(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req);
    requireAdmin(actor);
    return updateCustomerPolicy(this.db, actor.id, parse(customerPolicyInput, body));
  }

  @Get('api/v1/customer-form-policy')
  async customerFormPolicy(@Req() req: FastifyRequest) {
    const actor = await this.auth.require(req, 'customer.view', 'customer.sensitive.view');
    if (!['customer.create', 'customer.edit'].some(code => hasPermission(actor, code))) throw forbidden();
    return readCustomerPolicy(this.db);
  }

  @Post('api/v1/customers/export') @HttpCode(200)
  async customerExport(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'customer.view', 'customer.export');
    const file = await exportCustomers(this.db, actor.id, parse(customerExportInput, body), hasPermission(actor, 'customer.sensitive.view'));
    return reply.type(file.type).header('content-disposition', 'attachment; filename="' + file.name + '"').send(file.body);
  }

  @Get('api/v1/customer-administrative-areas')
  async customerAreas(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'customer.view');
    if (!['customer.address.edit', 'customer.create', 'customer.edit'].some(code => hasPermission(actor, code))) throw forbidden();
    return listAdministrativeAreas(parse(administrativeAreasQuery, query).provinceCode);
  }

  @Get('api/v1/customers/:id/addresses')
  async customerAddresses(@Req() req: FastifyRequest, @Param('id') id: string) {
    await this.auth.require(req, 'customer.view', 'customer.sensitive.view');
    return readCustomerAddresses(this.db, parse(z.uuid(), id));
  }

  @Put('api/v1/customers/:id/addresses')
  async customerAddressSave(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'customer.view', 'customer.sensitive.view', 'customer.address.edit');
    return saveCustomerAddress(this.db, actor.id, parse(z.uuid(), id), parse(customerAddressInput, body));
  }

  @Patch('api/v1/customers/:id/status')
  async customerStatus(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'customer.view');
    const input = parse(customerStatusInput, body);
    requirePermissions(actor, input.active ? 'customer.reactivate' : 'customer.deactivate');
    return changeCustomerStatus(this.db, actor.id, parse(z.uuid(), id), input);
  }

  @Get('api/v1/customers/:id')
  async customerDetail(@Req() req: FastifyRequest, @Param('id') id: string) {
    const actor = await this.auth.require(req, 'customer.view');
    return readCustomer(this.db, parse(z.uuid(), id), hasPermission(actor, 'customer.sensitive.view'));
  }

  @Get('api/v1/suppliers') async supplierList(@Req() req: FastifyRequest, @Query() query: unknown) {
    const actor = await this.auth.require(req, 'supplier.view');
    return listSuppliers(this.db, parse(supplierListQuery, query), actor.role === 'ADMIN');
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

  @Get('api/v1/price-lists') async priceLists(@Req() req: FastifyRequest, @Query() query: unknown) {
    await this.auth.require(req, 'product.view', 'product.saleprice.view');
    return listSalePriceLists(this.db, parse(priceListQuery, query).activeOnly === 'true');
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
      hasPermission(actor, 'product.saleprice.view'), await canReadBookingDemand(this.db, actor, this.businessStatusWrites));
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

  @Get('api/v1/products/:id/stock-ledger') @Header('Cache-Control', 'no-store') async ledger(@Req() req: FastifyRequest, @Param('id') rawId: string) {
    const actor = await this.auth.require(req, 'product.view', 'product.ledger.view');
    const id = parse(z.uuid(), rawId);
    return readStockLedger(this.db, actor, id, this.businessStatusWrites, this.localBookingPos);
  }

  @Post('api/v1/products/:id/stock-ledger/export') @HttpCode(200)
  async exportLedger(@Req() req: FastifyRequest, @Param('id') rawId: string, @Body() body: unknown, @Res() reply: FastifyReply) {
    if (!this.businessStatusWrites) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật xuất Thẻ kho');
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'product.view', 'product.ledger.view');
    const { format } = parse(stockLedgerExportInput, body);
    const file = await exportStockLedger(this.db, actor, parse(z.uuid(), rawId), format, this.localBookingPos);
    return reply.type(file.type).header('cache-control', 'no-store')
      .header('content-disposition', 'attachment; filename="' + file.name + '"').send(file.body);
  }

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
    await this.auth.require(req, 'stocktake.view', 'stocktake.create');
    return previewStocktakeImport(this.db, parse(stocktakeImportInput, body));
  }

  @Post('api/v1/stocktakes/export') @HttpCode(200)
  async stocktakesExport(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Body() body: unknown) {
    this.stocktakeAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'stocktake.view');
    requireAdmin(actor);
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
    const file = await exportStocktakeDetail(this.db, actor, parse(z.uuid(), id), input.format);
    return reply.type(file.type).header('content-disposition', 'attachment; filename="' + file.name + '"').send(file.body);
  }

  @Get('api/v1/stocktake-products') async stocktakeProducts(@Req() req: FastifyRequest, @Query('q') q?: string) {
    this.stocktakeAvailable();
    await this.auth.require(req, 'stocktake.view', 'stocktake.create');
    return searchStocktakeProducts(this.db, parse(stocktakeSearch, q ?? ''));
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

  private bookingAvailable() {
    if (!this.businessStatusWrites) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật phiếu đặt.');
  }

  @Get('api/v1/bookings') async bookings(@Req() req: FastifyRequest, @Query() query: unknown) {
    this.bookingAvailable();
    const actor = await this.auth.require(req, 'booking.view', 'product.view', 'product.saleprice.view');
    const canConvert = this.localBookingPos && actor.role === 'ADMIN';
    const [list, cashWarehouses] = await Promise.all([
      listBookings(this.db, actor.id, hasPermission(actor, 'booking.view.others'), {
        canOpen: hasPermission(actor, 'booking.create'), canCancel: hasPermission(actor, 'booking.cancel'),
        canCancelOthers: actor.role === 'ADMIN', canConvert,
        canViewCustomer: hasPermission(actor, 'customer.view'), canViewContact: hasPermission(actor, 'customer.sensitive.view'),
        canEdit: hasPermission(actor, 'booking.edit'), canEditOthers: actor.role === 'ADMIN',
      }, parse(bookingListQuery, query)),
      canConvert ? listPosCashWarehouses(this.db) : Promise.resolve([]),
    ]);
    return { ...list, ...(canConvert ? { cashWarehouses } : {}) };
  }

  @Post('api/v1/bookings/:id/confirm-local-pos') @HttpCode(200)
  async confirmBookingPos(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    if (!this.localBookingPos) throw new Problem(404, 'FEATURE_UNAVAILABLE', 'Chưa bật hóa đơn thử.');
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'booking.view', 'product.view', 'product.saleprice.view');
    requireAdmin(actor);
    return confirmLocalBookingPos(this.db, { environment: 'test', actor }, {
      ...parse(bookingPosBody, body), bookingId: parse(z.uuid(), id),
    });
  }

  @Post('api/v1/bookings') async createBooking(@Req() req: FastifyRequest, @Body() body: unknown) {
    this.bookingAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'booking.view', 'booking.create', 'product.view', 'product.saleprice.view');
    return createBooking(this.db, actor.id, parse(bookingInput, body), {
      canViewCustomer: hasPermission(actor, 'customer.view'), canViewContact: hasPermission(actor, 'customer.sensitive.view'),
    });
  }

  @Patch('api/v1/bookings/:id')
  async patchBooking(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.bookingAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'booking.view', 'booking.edit', 'product.view', 'product.saleprice.view');
    return editBooking(this.db, actor.id, parse(z.uuid(), id), parse(bookingEditInput, body), {
      admin: actor.role === 'ADMIN', viewOthers: hasPermission(actor, 'booking.view.others'),
      canViewCustomer: hasPermission(actor, 'customer.view'), canViewContact: hasPermission(actor, 'customer.sensitive.view'),
    });
  }

  @Post('api/v1/bookings/:id/open') @HttpCode(200)
  async openBooking(@Req() req: FastifyRequest, @Param('id') id: string) {
    this.bookingAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'booking.view', 'booking.create', 'product.view', 'product.saleprice.view');
    return openBooking(this.db, actor.id, parse(z.uuid(), id), false, {
      canViewCustomer: hasPermission(actor, 'customer.view'), canViewContact: hasPermission(actor, 'customer.sensitive.view'),
    });
  }

  @Post('api/v1/bookings/:id/cancel') @HttpCode(200)
  async cancelBooking(@Req() req: FastifyRequest, @Param('id') id: string, @Body() body: unknown) {
    this.bookingAvailable();
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'booking.view', 'booking.cancel', 'product.view', 'product.saleprice.view');
    return cancelBooking(this.db, actor.id, parse(z.uuid(), id), parse(bookingCancelInput, body),
      hasPermission(actor, 'booking.view.others'), actor.role === 'ADMIN');
  }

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
    const file = await exportReceiptDirectory(this.db, actor, parse(receiptExportInput, body));
    return reply.type(file.type).header('content-disposition', 'attachment; filename="' + file.name + '"').send(file.body);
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
      editOthers: hasPermission(actor, 'purchase.edit.others'), pay: actor.role === 'ADMIN',
    }, parse(receiptPreviewInput, body).expectedVersion);
  }

  @Post('api/v1/purchase-receipts/:id/post') @HttpCode(200)
  async postReceiptWorkspace(@Req() req: FastifyRequest, @Param('id') rawId: string, @Body() body: unknown) {
    this.auth.checkOrigin(req);
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.complete');
    return postWorkspaceReceipt(this.db, parse(z.uuid(), rawId), {
      id: actor.id, viewOthers: hasPermission(actor, 'purchase.view.others'),
      editOthers: hasPermission(actor, 'purchase.edit.others'), pay: actor.role === 'ADMIN',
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

  @Get('api/v1/documents/:id/pdf')
  async pdf(@Req() req: FastifyRequest, @Res() reply: FastifyReply, @Param('id') rawId: string) {
    const actor = await this.auth.require(req, 'purchase.view', 'purchase.print');
    const record = await this.db.selectFrom('documents as document')
      .innerJoin('purchase_receipts as receipt', 'receipt.id', 'document.receipt_id')
      .select(['document.status', 'document.object_key']).where('document.id', '=', parse(z.uuid(), rawId))
      .$if(!hasPermission(actor, 'purchase.view.others'), query => query.where(eb => eb.or([
        eb('receipt.created_by', '=', actor.id), eb('receipt.assigned_to', '=', actor.id),
      ])))
      .executeTakeFirst();
    if (!record) throw new Problem(404, 'DOCUMENT_NOT_FOUND', 'Không tìm thấy chứng từ');
    if (record.status !== 'READY' || !record.object_key) throw new Problem(409, 'PDF_UNAVAILABLE', 'Tệp phiếu nhập chưa sẵn sàng');
    const file = await this.storage.getPdf(record.object_key);
    if (!file.Body) throw new Problem(503, 'PDF_UNAVAILABLE', 'Tệp phiếu nhập chưa sẵn sàng');
    return reply.type('application/pdf').header('content-disposition', 'inline; filename="phieu-nhap.pdf"').send(file.Body);
  }
}

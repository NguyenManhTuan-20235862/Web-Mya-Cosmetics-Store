import {up as periodLock,down as rollbackPeriodLock} from '../../migrations/135-period-lock.js';
import {up as exportSecurity,down as rollbackExportSecurity} from '../../migrations/136-export-security.js';
import {up as reauth,down as rollbackReauth} from '../../migrations/134-reauth.js';
import {up as bookingMergePrintOrder,down as rollbackBookingMergePrintOrder} from '../../migrations/138-booking-merge-print-order.js';
import {up as staffMfa,down as rollbackStaffMfa} from '../../migrations/137-staff-mfa-policy.js';
import {up as cashOtherParties,down as rollbackCashOtherParties} from '../../migrations/132-cashbook-other-parties.js';
import {up as cashAccounting,down as rollbackCashAccounting} from '../../migrations/133-cashbook-accounting.js';
import {up as partyImport,down as rollbackPartyImport} from '../../migrations/130-party-import-operations.js';
import {up as customerPhoto,down as rollbackCustomerPhoto} from '../../migrations/131-customer-photo.js';
import {up as bookingDepositProof,down as rollbackBookingDepositProof} from '../../migrations/129-booking-deposit-proof.js';
import {up as bookingMergeFinish,down as rollbackBookingMergeFinish} from '../../migrations/128-booking-merge-finish.js';
import {up as bookingFlexibleDates,down as rollbackBookingFlexibleDates} from '../../migrations/127-booking-flexible-dates.js';
import {up as splitSaleLines,down as rollbackSplitSaleLines} from '../../migrations/126-split-sale-lines.js';
import {up as exchangePrint,down as rollbackExchangePrint} from '../../migrations/125-exchange-print-revisions.js';
import {up as salesExchanges,down as rollbackSalesExchanges} from '../../migrations/123-sales-exchanges.js';
import {up as quickSalesReturns,down as rollbackQuickSalesReturns} from '../../migrations/124-quick-sales-returns.js';
import {up as auditClientIp,down as rollbackAuditClientIp} from '../../migrations/120-audit-client-ip.js';
import {up as userColumns,down as rollbackUserColumns} from '../../migrations/119-user-list-column-preferences.js';
import {up as priceMatrixPreferences,down as rollbackPriceMatrixPreferences} from '../../migrations/118-price-list-column-preferences.js';
import {up as bookingCustomerChange,down as rollbackBookingCustomerChange} from '../../migrations/114-booking-customer-change.js';
import {up as receiptDirectoryColumns,down as rollbackReceiptDirectoryColumns} from '../../migrations/117-receipt-list-columns.js';
import {up as deliveryReturnPermissions,down as rollbackDeliveryReturnPermissions} from "../../migrations/113-delivery-return-permissions.js";
import {up as deliveryReturnCashIndex,down as rollbackDeliveryReturnCashIndex} from '../../migrations/112-delivery-return-cash-index.js';
import {up as invoiceLineSearchTrgm,down as rollbackInvoiceLineSearchTrgm} from '../../migrations/110-invoice-line-search-trgm.js';
import {up as invoiceLineNotes,down as rollbackInvoiceLineNotes} from '../../migrations/107-invoice-line-notes.js';
import { up as salesExportPermissions, down as rollbackSalesExportPermissions } from '../../migrations/108-sales-export-permissions.js';
import {up as customerCashDirectoryIndexes,down as rollbackCustomerCashDirectoryIndexes} from '../../migrations/109-customer-cash-directory-indexes.js';
import {up as printBankRefresh,down as rollbackPrintBankRefresh} from '../../migrations/111-print-bank-refresh.js';
import { up as salesListPreferences, down as rollbackSalesListPreferences } from '../../migrations/104-sales-list-preferences.js';
import {up as deliverySourceSnapshots,down as rollbackDeliverySourceSnapshots} from '../../migrations/105-delivery-source-snapshots.js';
import {up as salesDocumentMetadata,down as rollbackSalesDocumentMetadata} from '../../migrations/106-sales-document-metadata.js';
import {up as originReviewFixes,down as rollbackOriginReviewFixes} from '../../migrations/103-origin-review-fixes.js';
import {up as originEventHooks,down as rollbackOriginEventHooks} from '../../migrations/101-origin-event-hooks.js';
import {up as originOrderSnapshot,down as rollbackOriginOrderSnapshot} from '../../migrations/099-origin-order-snapshot.js';
import {up as originCatalog,down as rollbackOriginCatalog} from '../../migrations/100-origin-catalog.js';
import {up as originReconciliation,down as rollbackOriginReconciliation} from '../../migrations/102-origin-reconciliation.js';
import {up as originIntegration,down as rollbackOriginIntegration} from '../../migrations/098-origin-integration.js';
import {up as stockForecastCoverage,down as rollbackStockForecastCoverage} from '../../migrations/095-stock-forecast-coverage.js';
import {up as auditHistory,down as rollbackAuditHistory} from '../../migrations/097-audit-history.js';
import { up as sellerSnapshots, down as rollbackSellerSnapshots } from '../../migrations/096-seller-snapshots.js';
import {up as carrierDebtRefunds,down as rollbackCarrierDebtRefunds} from '../../migrations/093-carrier-debt-refunds.js';
import {up as carrierShortfalls,down as rollbackCarrierShortfalls} from '../../migrations/092-carrier-shortfalls.js';
import {up as deliveryFinancialReturns,down as rollbackDeliveryFinancialReturns} from '../../migrations/086-delivery-financial-returns.js';
import {up as deliveryPrepayments,down as rollbackDeliveryPrepayments} from '../../migrations/089-delivery-prepayments.js';
import { up as customerDebtReversals, down as rollbackCustomerDebtReversals } from '../../migrations/090-customer-debt-reversals.js';
import {up as salesPricing,down as rollbackSalesPricing} from '../../migrations/080-sales-pricing.js';
import { up as posRefundSources, down as rollbackPosRefundSources } from '../../migrations/083-pos-refund-sources.js';
import { up as customerDebt, down as rollbackCustomerDebt } from '../../migrations/071-customer-debt.js';
import {up as supplierDebtReversals,down as rollbackSupplierDebtReversals} from '../../migrations/082-supplier-debt-reversals.js';
import { up as staffCounterPermissions, down as rollbackStaffCounterPermissions } from '../../migrations/084-staff-counter-permissions.js';
import { up as supplierDebtRefund, down as rollbackSupplierDebtRefund } from '../../migrations/068-supplier-debt-refund.js';
import { up as supplierDebtLedger, down as rollbackSupplierDebtLedger } from '../../migrations/067-supplier-debt-ledger.js';
import { up as bookingDeposits, down as rollbackBookingDeposits } from '../../migrations/051-cashbook-booking-deposits.js';
import { up as cashbookVouchers, down as rollbackCashbookVouchers } from '../../migrations/050-cashbook-vouchers.js';
import { up as cashbookAccounts, down as rollbackCashbookAccounts } from '../../migrations/049-cashbook-accounts.js';
import { up as storeBranding, down as rollbackStoreBranding } from '../../migrations/039-store-branding.js';
import { up as purchaseReturnPdf, down as rollbackPurchaseReturnPdf } from '../../migrations/040-purchase-return-pdf.js';
import { up as storeProfile, down as rollbackStoreProfile } from '../../migrations/038-store-profile.js';
import { up as staffAccounts, down as rollbackStaffAccounts } from '../../migrations/037-staff-accounts.js';
import { up as stocktakeFavorites, down as rollbackStocktakeFavorites } from '../../migrations/036-stocktake-favorites.js';
import { up as stocktakeFinalization, down as rollbackStocktakeFinalization } from '../../migrations/033-stocktake-finalization.js';
import { up as stocktakeDraftVersion, down as rollbackStocktakeDraftVersion } from '../../migrations/032-stocktake-draft-version.js';
import { up as purchaseReturnAccounting, down as rollbackPurchaseReturnAccounting } from '../../migrations/030-purchase-return-accounting.js';
import { up as purchaseReturns, down as rollbackPurchaseReturns } from '../../migrations/029-purchase-returns.js';
import { up as stocktakeColumnExpansion, down as rollbackStocktakeColumnExpansion } from '../../migrations/035-stocktake-column-expansion.js';
import { up as stocktakeListColumns, down as rollbackStocktakeListColumns } from '../../migrations/034-stocktake-list-columns.js';
import { up as purchaseReturnListPreferences, down as rollbackPurchaseReturnListPreferences } from '../../migrations/031-purchase-return-list-preferences.js';
import { up as receiptListPreferences, down as rollbackReceiptListPreferences } from '../../migrations/028-receipt-list-preferences.js';
import { up as receiptWorkspace, down as rollbackReceiptWorkspace } from '../../migrations/026-receipt-workspace.js';
import { up as receiptWorkspacePosting, down as rollbackReceiptWorkspacePosting } from '../../migrations/027-workspace-receipt-post.js';
import { up as supplierListColumns, down as rollbackSupplierListColumns } from '../../migrations/025-supplier-list-columns.js';
import { up as supplierDirectory, down as rollbackSupplierDirectory } from '../../migrations/024-supplier-directory.js';
import { up as bookingPosLink, down as rollbackBookingPosLink } from '../../migrations/023-booking-pos-link.js';
import { up as localPosSource, down as rollbackLocalPosSource } from '../../migrations/022-local-pos-source.js';
import { up as bookingDemand, down as rollbackBookingDemand } from '../../migrations/021-booking-demand.js';
import { Migrator, type Kysely } from 'kysely';
import { up as initial } from '../../migrations/001-initial.js';
import { up as productBaseUnits } from '../../migrations/002-product-base-units.js';
import { up as productGroups } from '../../migrations/003-product-groups.js';
import { up as productListColumns } from '../../migrations/004-product-list-column-preferences.js';
import { up as productVariants } from '../../migrations/005-product-variants.js';
import { up as productNotes } from '../../migrations/006-product-notes.js';
import { up as productFavorites } from '../../migrations/007-product-favorites.js';
import { up as productStockThresholds } from '../../migrations/008-product-stock-thresholds.js';
import { up as inventoryLedger } from '../../migrations/009-inventory-ledger.js';
import { up as inventoryCost } from '../../migrations/010-inventory-cost.js';
import { up as catalogMasterData } from '../../migrations/011-catalog-master-data.js';
import { up as productUnits } from '../../migrations/012-product-units.js';
import { up as inventoryPosts } from '../../migrations/013-inventory-posts.js';
import type { Schema } from './db.js';

import { up as accountPermissions } from '../../migrations/014-account-permissions.js';

import { up as salePriceLists, down as rollbackSalePriceLists } from '../../migrations/017-sale-price-lists.js';
import { up as stockLedgerHistory, down as rollbackStockLedgerHistory } from '../../migrations/018-stock-ledger-history.js';
import { up as stocktakeDrafts, down as rollbackStocktakeDrafts } from '../../migrations/019-stocktake-drafts.js';
import { up as productImages, down as rollbackProductImages } from '../../migrations/016-product-images.js';
import { up as documentCounters } from '../../migrations/015-document-counters.js';

import { up as customerFoundation, down as rollbackCustomerFoundation } from '../../migrations/041-customer-directory-foundation.js';

import { up as customerDirectoryRead, down as rollbackCustomerDirectoryRead } from '../../migrations/042-customer-directory-read.js';

import { up as customerProfile, down as rollbackCustomerProfile } from '../../migrations/043-customer-profile.js';

import { up as customerAddresses, down as rollbackCustomerAddresses } from '../../migrations/044-customer-address-permissions.js';

import { up as bookingPosCustomer, down as rollbackBookingPosCustomer } from '../../migrations/048-booking-pos-customer.js';
import {up as dailyReportPermissions,down as rollbackDailyReportPermissions} from '../../migrations/064-daily-report-permissions.js';
import {up as catalogSearchIndexes,down as rollbackCatalogSearchIndexes} from '../../migrations/065-catalog-search-trgm.js';
import {up as balancedStocktakeGuard,down as rollbackBalancedStocktakeGuard} from '../../migrations/066-stocktake-balanced-immutable.js';
import { up as priceListFormula, down as rollbackPriceListFormula } from '../../migrations/069-price-list-formula.js';
import {up as auditLogIndexes,down as rollbackAuditLogIndexes} from '../../migrations/070-audit-log-indexes.js';
import {up as employeeStatus,down as rollbackEmployeeStatus} from '../../migrations/063-employee-status-requests.js';
import {up as employeeAccess,down as rollbackEmployeeAccess} from '../../migrations/062-employee-account-access.js';
import {up as employeeProfile,down as rollbackEmployeeProfile} from '../../migrations/061-employee-profile.js';
import {up as employeeDirectory,down as rollbackEmployeeDirectory} from '../../migrations/060-employee-directory.js';
import {up as salesReturnDisbursements,down as rollbackSalesReturnDisbursements} from '../../migrations/059-sales-return-disbursements.js';
import {up as salesReturnPostings,down as rollbackSalesReturnPostings} from '../../migrations/058-sales-return-postings.js';
import { up as deliverySettlement, down as rollbackDeliverySettlement } from '../../migrations/057-delivery-settlement.js';
import { up as deliverySettings, down as rollbackDeliverySettings } from '../../migrations/056-delivery-settings.js';
import { up as shipmentDirectory, down as rollbackShipmentDirectory } from '../../migrations/055-shipment-directory.js';
import { up as posDebtPrint, down as rollbackPosDebtPrint } from '../../migrations/054-pos-debt-print.js';
import { up as posTenders, down as rollbackPosTenders } from '../../migrations/053-pos-tenders.js';
import { up as posSnapshot, down as rollbackPosSnapshot } from '../../migrations/052-pos-customer-snapshot.js';
import { up as bookingEdits, down as rollbackBookingEdits } from '../../migrations/047-booking-edit.js';
import { up as customerSettings, down as rollbackCustomerSettings } from '../../migrations/045-customer-settings.js';
import { up as bookingCustomer, down as rollbackBookingCustomer } from '../../migrations/046-booking-customer.js';

import {up as shipmentAssignment,down as rollbackShipmentAssignment} from '../../migrations/081-shipment-assignment.js';
import {up as printDocuments,down as rollbackPrintDocuments} from '../../migrations/085-print-documents.js';
import {up as printSourceRevisions,down as rollbackPrintSourceRevisions} from '../../migrations/088-print-source-revisions.js';

import {up as cashbookCategories,down as rollbackCashbookCategories} from '../../migrations/091-cashbook-categories.js';
import { up as supplierProfileColumns, down as rollbackSupplierProfileColumns } from '../../migrations/115-supplier-profile-columns.js';
export const migrations = {
  '001_initial': { up: initial },
  '002_product_base_units': { up: productBaseUnits },
  '003_product_groups': { up: productGroups },
  '004_product_list_column_preferences': { up: productListColumns },
  '005_product_variants': { up: productVariants },
  '006_product_notes': { up: productNotes },
  '007_product_favorites': { up: productFavorites },
  '008_product_stock_thresholds': { up: productStockThresholds },
  '009_inventory_ledger': { up: inventoryLedger },
  '010_inventory_cost': { up: inventoryCost },
  '011_catalog_master_data': { up: catalogMasterData },
  '012_product_units': { up: productUnits },
  '013_inventory_posts': { up: inventoryPosts },
  '014_account_permissions': { up: accountPermissions },
  '015_document_counters': { up: documentCounters },
  '016_product_images': { up: productImages, down: rollbackProductImages },
  '017_sale_price_lists': { up: salePriceLists, down: rollbackSalePriceLists },
  '018_stock_ledger_history': { up: stockLedgerHistory, down: rollbackStockLedgerHistory },
  '019_stocktake_drafts': { up: stocktakeDrafts, down: rollbackStocktakeDrafts },
  '021_booking_demand': { up: bookingDemand, down: rollbackBookingDemand },
  '022_local_pos_source': { up: localPosSource, down: rollbackLocalPosSource },
  '023_booking_pos_link': { up: bookingPosLink, down: rollbackBookingPosLink },
  '024_supplier_directory': { up: supplierDirectory, down: rollbackSupplierDirectory },
  '025_supplier_list_columns': { up: supplierListColumns, down: rollbackSupplierListColumns },
  '026_receipt_workspace': { up: receiptWorkspace, down: rollbackReceiptWorkspace },
  '027_workspace_receipt_post': { up: receiptWorkspacePosting, down: rollbackReceiptWorkspacePosting },
  '028_receipt_list_preferences': { up: receiptListPreferences, down: rollbackReceiptListPreferences },
  '029_purchase_returns': { up: purchaseReturns, down: rollbackPurchaseReturns },
  '030_purchase_return_accounting': { up: purchaseReturnAccounting, down: rollbackPurchaseReturnAccounting },
  '031_purchase_return_list_preferences': { up: purchaseReturnListPreferences, down: rollbackPurchaseReturnListPreferences },
  '032_stocktake_draft_version': { up: stocktakeDraftVersion, down: rollbackStocktakeDraftVersion },
  '033_stocktake_finalization': { up: stocktakeFinalization, down: rollbackStocktakeFinalization },
  '034_stocktake_list_columns': { up: stocktakeListColumns, down: rollbackStocktakeListColumns },
  '035_stocktake_column_expansion': { up: stocktakeColumnExpansion, down: rollbackStocktakeColumnExpansion },
  '036_stocktake_favorites': { up: stocktakeFavorites, down: rollbackStocktakeFavorites },
  '037_staff_accounts': { up: staffAccounts, down: rollbackStaffAccounts },
  '038_store_profile': { up: storeProfile, down: rollbackStoreProfile },
  '039_store_branding': { up: storeBranding, down: rollbackStoreBranding },
  '040_purchase_return_pdf': { up: purchaseReturnPdf, down: rollbackPurchaseReturnPdf },
  '041_customer_directory_foundation': { up: customerFoundation, down: rollbackCustomerFoundation },
  '042_customer_directory_read': { up: customerDirectoryRead, down: rollbackCustomerDirectoryRead },
  '043_customer_profile': { up: customerProfile, down: rollbackCustomerProfile },
  '044_customer_address_permissions': { up: customerAddresses, down: rollbackCustomerAddresses },
  '045_customer_settings': { up: customerSettings, down: rollbackCustomerSettings },
  '046_booking_customer': { up: bookingCustomer, down: rollbackBookingCustomer },
  '047_booking_edit': { up: bookingEdits, down: rollbackBookingEdits },
  '048_booking_pos_customer': { up: bookingPosCustomer, down: rollbackBookingPosCustomer },
  '049_cashbook_accounts': { up: cashbookAccounts, down: rollbackCashbookAccounts },
  '050_cashbook_vouchers': { up: cashbookVouchers, down: rollbackCashbookVouchers },
  '051_cashbook_booking_deposits': { up: bookingDeposits, down: rollbackBookingDeposits },
  '052_pos_customer_snapshot': { up: posSnapshot, down: rollbackPosSnapshot },
  '053_pos_tenders': { up: posTenders, down: rollbackPosTenders },
  '054_pos_debt_print': { up: posDebtPrint, down: rollbackPosDebtPrint },
  '055_shipment_directory': { up: shipmentDirectory, down: rollbackShipmentDirectory },
  '056_delivery_settings': { up: deliverySettings, down: rollbackDeliverySettings },
  '057_delivery_settlement': { up: deliverySettlement, down: rollbackDeliverySettlement },
  '058_sales_return_postings': { up: salesReturnPostings, down: rollbackSalesReturnPostings },
  '059_sales_return_disbursements': { up: salesReturnDisbursements, down: rollbackSalesReturnDisbursements },
  '060_employee_directory': { up: employeeDirectory, down: rollbackEmployeeDirectory },
  '061_employee_profile': { up: employeeProfile, down: rollbackEmployeeProfile },
  '062_employee_account_access': { up: employeeAccess, down: rollbackEmployeeAccess },
  '063_employee_status_requests': { up: employeeStatus, down: rollbackEmployeeStatus },
  '064_daily_report_permissions': { up: dailyReportPermissions, down: rollbackDailyReportPermissions },
  '065_catalog_search_trgm': { up: catalogSearchIndexes, down: rollbackCatalogSearchIndexes },
  '066_stocktake_balanced_immutable': { up: balancedStocktakeGuard, down: rollbackBalancedStocktakeGuard },
  '067_supplier_debt_ledger': { up: supplierDebtLedger, down: rollbackSupplierDebtLedger },
  '068_supplier_debt_refund': { up: supplierDebtRefund, down: rollbackSupplierDebtRefund },
  '069_price_list_formula': { up: priceListFormula, down: rollbackPriceListFormula },
  '070_audit_log_indexes': { up: auditLogIndexes, down: rollbackAuditLogIndexes },
  '071_customer_debt': { up: customerDebt, down: rollbackCustomerDebt },
  '080_sales_pricing': {up:salesPricing,down:rollbackSalesPricing},
  '081_shipment_assignment': {up:shipmentAssignment,down:rollbackShipmentAssignment},
  '082_supplier_debt_reversals': { up: supplierDebtReversals, down: rollbackSupplierDebtReversals },
  '083_pos_refund_sources': { up: posRefundSources, down: rollbackPosRefundSources },
  '084_staff_counter_permissions': { up: staffCounterPermissions, down: rollbackStaffCounterPermissions },
  '085_print_documents': { up: printDocuments, down: rollbackPrintDocuments },
  '086_delivery_financial_returns': {up:deliveryFinancialReturns,down:rollbackDeliveryFinancialReturns},
  '088_print_source_revisions': { up: printSourceRevisions, down: rollbackPrintSourceRevisions },
  '089_delivery_prepayments': {up:deliveryPrepayments,down:rollbackDeliveryPrepayments},
  '090_customer_debt_reversals': {up:customerDebtReversals,down:rollbackCustomerDebtReversals},
  '091_cashbook_categories':{up:cashbookCategories,down:rollbackCashbookCategories},
  '092_carrier_shortfalls': {up:carrierShortfalls,down:rollbackCarrierShortfalls},
  '093_carrier_debt_refunds': {up:carrierDebtRefunds,down:rollbackCarrierDebtRefunds},
  '095_stock_forecast_coverage': {up:stockForecastCoverage,down:rollbackStockForecastCoverage},
  '096_seller_snapshots':{up:sellerSnapshots,down:rollbackSellerSnapshots},
  '097_audit_history':{up:auditHistory,down:rollbackAuditHistory},
  '098_origin_integration':{up:originIntegration,down:rollbackOriginIntegration},
  '099_origin_order_snapshot':{up:originOrderSnapshot,down:rollbackOriginOrderSnapshot},
  '100_origin_catalog':{up:originCatalog,down:rollbackOriginCatalog},
  '101_origin_event_hooks':{up:originEventHooks,down:rollbackOriginEventHooks},
  '102_origin_reconciliation':{up:originReconciliation,down:rollbackOriginReconciliation},
  '103_origin_review_fixes':{up:originReviewFixes,down:rollbackOriginReviewFixes},
  '104_sales_list_preferences': {up: salesListPreferences, down: rollbackSalesListPreferences},
  '105_delivery_source_snapshots':{up:deliverySourceSnapshots,down:rollbackDeliverySourceSnapshots},
  '106_sales_document_metadata':{up:salesDocumentMetadata,down:rollbackSalesDocumentMetadata},
  '107_invoice_line_notes':{up:invoiceLineNotes,down:rollbackInvoiceLineNotes},
  '108_sales_export_permissions': {up: salesExportPermissions, down: rollbackSalesExportPermissions},
  '109_customer_cash_directory_indexes':{up:customerCashDirectoryIndexes,down:rollbackCustomerCashDirectoryIndexes},
  '110_invoice_line_search_trgm':{up:invoiceLineSearchTrgm,down:rollbackInvoiceLineSearchTrgm},
  '111_print_bank_refresh':{up:printBankRefresh,down:rollbackPrintBankRefresh},
  '112_delivery_return_cash_index':{up:deliveryReturnCashIndex,down:rollbackDeliveryReturnCashIndex},
  '113_delivery_return_permissions':{up:deliveryReturnPermissions,down:rollbackDeliveryReturnPermissions},
  '114_booking_customer_change':{up:bookingCustomerChange,down:rollbackBookingCustomerChange},
  '115_supplier_profile_columns': { up: supplierProfileColumns, down: rollbackSupplierProfileColumns },
  '117_receipt_list_columns':{up:receiptDirectoryColumns,down:rollbackReceiptDirectoryColumns},
  '118_price_list_column_preferences':{up:priceMatrixPreferences,down:rollbackPriceMatrixPreferences},
  '119_user_list_column_preferences':{up:userColumns,down:rollbackUserColumns},
  '120_audit_client_ip':{up:auditClientIp,down:rollbackAuditClientIp},
  '123_sales_exchanges':{up:salesExchanges,down:rollbackSalesExchanges},
  '124_quick_sales_returns':{up:quickSalesReturns,down:rollbackQuickSalesReturns},
  '125_exchange_print_revisions':{up:exchangePrint,down:rollbackExchangePrint},
  '126_split_sale_lines':{up:splitSaleLines,down:rollbackSplitSaleLines},
  '127_booking_flexible_dates':{up:bookingFlexibleDates,down:rollbackBookingFlexibleDates},
  '128_booking_merge_finish':{up:bookingMergeFinish,down:rollbackBookingMergeFinish},
  '129_booking_deposit_proof':{up:bookingDepositProof,down:rollbackBookingDepositProof},
  '130_party_import_operations':{up:partyImport,down:rollbackPartyImport},
  '131_customer_photo':{up:customerPhoto,down:rollbackCustomerPhoto},
  '132_cashbook_other_parties':{up:cashOtherParties,down:rollbackCashOtherParties},
  '133_cashbook_accounting':{up:cashAccounting,down:rollbackCashAccounting},
  '134_reauth':{up:reauth,down:rollbackReauth},
  '135_period_lock':{up:periodLock,down:rollbackPeriodLock},
  '136_export_security':{up:exportSecurity,down:rollbackExportSecurity},
  '137_staff_mfa_policy':{up:staffMfa,down:rollbackStaffMfa},
  '138_booking_merge_print_order':{up:bookingMergePrintOrder,down:rollbackBookingMergePrintOrder},
};

export async function migrate(db: Kysely<Schema>, migrationTableSchema?: string, target?: keyof typeof migrations) {
  const migrator = new Migrator({ db, ...(migrationTableSchema ? { migrationTableSchema } : {}), provider: { async getMigrations() { return migrations; } } });
  const result = target ? await migrator.migrateTo(target) : await migrator.migrateToLatest();
  if (result.error) throw result.error;
  return result.results ?? [];
}

import { SalesListPreferencesController } from './controllers/sales-list-preferences.controller.js';
import { DocumentMetadataController } from './controllers/document-metadata.controller.js';
import { AuditController } from './controllers/audit.controller.js';
import { DashboardController } from './controllers/dashboard.controller.js';
import { ReportsController } from './controllers/reports.controller.js';
import { CashbookController } from './controllers/cashbook.controller.js';
import { SalesController } from './controllers/sales.controller.js';
import { DeliveryController } from './controllers/delivery.controller.js';
import { HealthController } from './controllers/health.controller.js';
import { IdentityController } from './controllers/identity.controller.js';
import { PeriodLockController } from './controllers/period-lock.controller.js';
import {ExportSecurityController} from './controllers/export-security.controller.js';
import { SettingsController } from './controllers/settings.controller.js';
import { StaffController } from './controllers/staff.controller.js';
import { EmployeesController } from './controllers/employees.controller.js';
import { CatalogController } from './controllers/catalog.controller.js';
import { PurchaseReturnsController } from './controllers/purchase-returns.controller.js';
import { PartyImportController } from './controllers/party-import.controller.js';
import { CustomersController } from './controllers/customers.controller.js';
import {CustomerExtrasController} from './controllers/customer-extras.controller.js';
import { SuppliersController } from './controllers/suppliers.controller.js';
import { PricingController } from './controllers/pricing.controller.js';
import { InventoryController } from './controllers/inventory.controller.js';
import { StocktakeController } from './controllers/stocktake.controller.js';
import { BookingsController } from './controllers/bookings.controller.js';
import { ReceivingController } from './controllers/receiving.controller.js';
import { DocumentsController } from './controllers/documents.controller.js';
import { PrintDocumentsController } from './controllers/print-documents.controller.js';

import { OriginEventsController } from './controllers/origin-events.controller.js';
import { OriginAdminSettingsController } from './controllers/origin-admin-settings.controller.js';

import { OriginCatalogController } from './controllers/origin-catalog.controller.js';
import { OriginOrdersController } from './controllers/origin-orders.controller.js';
import { OriginReconciliationController } from './controllers/origin-reconciliation.controller.js';

export const controllers = [
  OriginEventsController,
  OriginCatalogController,
  OriginOrdersController,
  OriginReconciliationController,
  OriginAdminSettingsController,
  AuditController,
  DashboardController,
  ReportsController,
  CashbookController,
  DocumentMetadataController,
  SalesController,
  SalesListPreferencesController,
  DeliveryController,
  HealthController,
  IdentityController,
  SettingsController,
  PeriodLockController,
  ExportSecurityController,
  StaffController,
  EmployeesController,
  CatalogController,
  PurchaseReturnsController,
  CustomersController,
  CustomerExtrasController,
  PartyImportController,
  SuppliersController,
  PricingController,
  InventoryController,
  StocktakeController,
  BookingsController,
  ReceivingController,
  DocumentsController,
  PrintDocumentsController,
];

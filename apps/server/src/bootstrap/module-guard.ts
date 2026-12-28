import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { ModuleName } from '../platform/config.js';
import { Problem } from '../platform/problem.js';

// Whole controllers belong to one module; the few shared settings/directory
// controllers retain their existing per-operation authorization.
const groups: Record<string, ModuleName> = {
  CatalogController: 'goods', InventoryController: 'goods', PricingController: 'goods',
  ReceivingController: 'goods', PurchaseReturnsController: 'goods', DocumentsController: 'goods', SuppliersController: 'goods',
  StocktakeController: 'stocktake', BookingsController: 'sales', CashbookController: 'sales',
  DocumentMetadataController: 'sales', SalesController: 'sales', SalesListPreferencesController: 'sales', DeliveryController: 'sales', ReportsController: 'reports',
  OriginCatalogController: 'origin', OriginEventsController: 'origin', OriginOrdersController: 'origin',
  OriginReconciliationController: 'origin', OriginAdminSettingsController: 'origin',
};
export function moduleGuard(modules: readonly ModuleName[]): CanActivate {
  return {
    canActivate(context: ExecutionContext) {
      const controller=context.getClass().name;
      const handler=context.getHandler().name;
      if(controller==='CustomerExtrasController' && handler==='salesPeriod' && (!modules.includes('sales') || !modules.includes('reports')))throw new Problem(404,'FEATURE_UNAVAILABLE','Module unavailable');
      const required=groups[controller] ?? (controller==='PartyImportController' && handler.startsWith('supplier') ? 'goods' : undefined) ?? (controller==='DashboardController' ? handler==='dashboardStock' ? 'goods' : 'sales' : undefined);
      if(required && !modules.includes(required)) throw new Problem(404,'FEATURE_UNAVAILABLE','Module unavailable');
      return true;
    },
  };
}

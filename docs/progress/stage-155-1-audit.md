# 155.1 — Audit history (BE-39 / FE-36)

## Status & limits

- Admin-only read API, filter (Vietnam day, employee, feature/action, folded code/name), newest-first stable pagination and expandable redacted detail. Column configuration is per-account, minimum one; no delete, rollback or export routes.
- Migration 097: actor name snapshot for new rows; legacy rows retain their original actor FK and explicitly label current name. System actor is NULL plus fixed label. Append-only triggers prevent ordinary UPDATE/DELETE/TRUNCATE; rollback refuses when new audit evidence exists. Existing records are not rewritten. Privileged DB migration/backup access remains operationally controlled.
- New audit inserts recursively scrub credential-shaped keys. Existing business audit rows are preserved; API uses conservative allowlisted fields, code/quantity/status values and masks free text/PII. Historical missing before/after cannot be reconstructed. IP not historically collected; optional IP column shows not recorded. OAuth callback success/failure and logout are now logged without token, password, IP or raw provider response; failures inside IdP login UI that never call Store remain provider-side only. Repeated unauthenticated callback failures are bounded per process/peer with a rate-limit audit marker, without changing HTTP failure status.
- Automatic successful/terminal PDF status events are recorded from transaction triggers; technical cache/temp-file housekeeping is excluded. No audit export (AC07 deferred), no personal-data backfill, no production enablement.
- AC01–03/05/06/08: scoped audit API and browser tests passed as below. AC04: per-account columns and minimum one verified; IP shown unknown until trusted-proxy/request context in 160.2. AC05 source direct links are not fabricated when historical entity IDs lack a safe live target. AC06 provider-only events and some historical before/after data unavailable; AC08 remains partial for IP and external IdP event coverage. Do not mark complete acceptance.

## Verification (isolated local)

- Audit integration 3/3: actual unit create, rename, duplicate rejection, no-op, snapshots, redaction, immutability, filters, per-account columns, invalid OIDC callback.
- Stage 145 security + OpenAPI contract 11/11; both app typechecks and scoped lint passed.
- Chromium 2/2 mocked API: Admin audit route, list/filter/one detail, column persistence; Staff route blocked. Actual API integration separate. Synthetic database dropped.

## Write-route inventory (static code inspection, not proof of a passed transaction)

Each listed route is classified by source family; domain events are emitted in transaction by the named module. Read-only previews/search and display/favorite preferences are outside business-event scope. Existing action payloads may lack old/new fields; do not infer them. Temporary product-image upload/discard are source preparation and business attachment is recorded by product.images; no isolated audit of uncommitted uploads. Existing auth IdP admin operations are scoped to Store-visible events.

| Controller / operation | Existing audit family or scope |
|---|---|
| PATCH api/v1/settings/audit/columns | Personal display preference; excluded |
| PATCH api/v1/bookings/:id/seller | booking.* / pos.local_completed / booking.seller_changed |
| POST api/v1/bookings/:id/confirm-local-pos | booking.* / pos.local_completed / booking.seller_changed |
| POST api/v1/bookings | booking.* / pos.local_completed / booking.seller_changed |
| PATCH api/v1/bookings/:id | booking.* / pos.local_completed / booking.seller_changed |
| POST api/v1/bookings/:id/open | booking.* / pos.local_completed / booking.seller_changed |
| POST api/v1/bookings/:id/cancel | booking.* / pos.local_completed / booking.seller_changed |
| POST api/v1/cashbook/accounts | cashbook.* / customer.debt.void / supplier.debt.* |
| PATCH api/v1/cashbook/accounts/:id | cashbook.* / customer.debt.void / supplier.debt.* |
| POST api/v1/cashbook/accounts/:id/remove | cashbook.* / customer.debt.void / supplier.debt.* |
| POST api/v1/cashbook/categories | cashbook.* / customer.debt.void / supplier.debt.* |
| POST api/v1/cashbook/categories/:id/disable | cashbook.* / customer.debt.void / supplier.debt.* |
| POST api/v1/cashbook/vouchers/export | cashbook.* / customer.debt.void / supplier.debt.* |
| POST api/v1/cashbook/vouchers | cashbook.* / customer.debt.void / supplier.debt.* |
| POST api/v1/cashbook/vouchers/:id/void | cashbook.* / customer.debt.void / supplier.debt.* |
| POST api/v1/cashbook/transfers | cashbook.* / customer.debt.void / supplier.debt.* |
| POST api/v1/cashbook/transfers/:id/void | cashbook.* / customer.debt.void / supplier.debt.* |
| POST api/v1/bookings/:id/deposits | cashbook.* / customer.debt.void / supplier.debt.* |
| POST api/v1/bookings/:id/deposits/:receiptId/refund | cashbook.* / customer.debt.void / supplier.debt.* |
| POST api/v1/bookings/:id/deposits/cancel-booking | cashbook.* / customer.debt.void / supplier.debt.* |
| POST api/v1/product-catalog/export | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| PUT api/v1/product-list-columns | Personal display preference; excluded |
| POST api/v1/products | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| PATCH api/v1/products/:id | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| PATCH api/v1/products/:id/shared-edit | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| POST api/v1/product-business-status/bulk/preview | Read-only preview/search; excluded |
| PATCH api/v1/product-business-status/bulk | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| PATCH api/v1/product-business-status/:scope/:id | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| DELETE api/v1/products/:id | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| PUT api/v1/products/:id/favorite | Personal display preference; excluded |
| PATCH api/v1/products/:id/notes | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| POST api/v1/product-groups | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| POST api/v1/product-copies/:kind/:id | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| POST api/v1/product-attributes | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| PATCH api/v1/product-attributes/:id | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| DELETE api/v1/product-attributes/:id | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| POST api/v1/product-image-uploads | Temporary attachment preparation; attached product images audited |
| DELETE api/v1/product-image-uploads/:id | Temporary attachment preparation; attached product images audited |
| POST api/v1/catalog-settings/:kind | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| PATCH api/v1/catalog-settings/:kind/:id | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| DELETE api/v1/catalog-settings/:kind/:id | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| PUT api/v1/catalog-settings/categories/order | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| POST api/v1/units | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| PATCH api/v1/units/:id | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| DELETE api/v1/units/:id | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| PUT api/v1/products/:id/base-unit | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| POST api/v1/products/:id/related-skus | product.* / product_attribute.* / unit.* / category.* / brand.* / location.* / catalog-setting family |
| POST api/v1/customers/search | Read-only preview/search; excluded |
| POST api/v1/customers | customer.* |
| PATCH api/v1/customers/:id | customer.* |
| POST api/v1/customers/export | customer.* |
| PUT api/v1/customers/:id/addresses | customer.* |
| PATCH api/v1/customers/:id/status | customer.* |
| POST api/v1/customers/:id/debt/receipts | customer.* |
| POST api/v1/customers/:id/debt/allocations | customer.* |
| POST api/v1/customers/:id/debt/adjustments | customer.* |
| POST api/v1/settings/delivery | delivery.* / booking.delivery_completed / delivery.seller_changed |
| PATCH api/v1/delivery-invoices/:id/seller | delivery.* / booking.delivery_completed / delivery.seller_changed |
| POST api/v1/delivery-invoices | delivery.* / booking.delivery_completed / delivery.seller_changed |
| POST api/v1/delivery/cod | delivery.* / booking.delivery_completed / delivery.seller_changed |
| POST api/v1/shipments/:id/carrier-shortfall | delivery.* / booking.delivery_completed / delivery.seller_changed |
| POST api/v1/shipments/:id/return | delivery.* / booking.delivery_completed / delivery.seller_changed |
| POST api/v1/shipments/:id/sales-returns | delivery.* / booking.delivery_completed / delivery.seller_changed |
| POST api/v1/delivery-sales-returns/:id/refunds | delivery.* / booking.delivery_completed / delivery.seller_changed |
| POST api/v1/shipments/:id/transitions | delivery.* / booking.delivery_completed / delivery.seller_changed |
| POST api/v1/delivery-invoices/:id/cancel | delivery.* / booking.delivery_completed / delivery.seller_changed |
| POST api/v1/shipments/:id/assignment | delivery.* / booking.delivery_completed / delivery.seller_changed |
| POST api/v1/shipments/export | delivery.* / booking.delivery_completed / delivery.seller_changed |
| POST auth/logout | auth.logout; callback success/failure added (GET) |
| POST api/v1/products/:id/stock-ledger/export | stock ledger export audit |
| POST api/v1/price-lists | price_list.create / product.special_prices |
| POST api/v1/price-lists/:id/operations/preview | Read-only preview/search; excluded |
| POST api/v1/price-lists/:id/operations/apply | price_list.create / product.special_prices |
| PUT api/v1/price-lists/:id/items/:productId/:unitId | price_list.create / product.special_prices |
| PUT api/v1/purchase-return-list-columns | Personal display preference; excluded |
| PUT api/v1/purchase-returns/:id/favorite | Personal display preference; excluded |
| POST api/v1/purchase-returns/export | purchase_return.* via draft/post/export helpers |
| POST api/v1/purchase-returns | purchase_return.* via draft/post/export helpers |
| PATCH api/v1/purchase-returns/:id | purchase_return.* via draft/post/export helpers |
| POST api/v1/purchase-returns/:id/cancel | purchase_return.* via draft/post/export helpers |
| PATCH api/v1/purchase-returns/:id/note | purchase_return.* via draft/post/export helpers |
| POST api/v1/purchase-returns/:id/preview | Read-only preview/search; excluded |
| POST api/v1/purchase-returns/:id/post | purchase_return.* via draft/post/export helpers |
| PUT api/v1/receipt-list-columns | Personal display preference; excluded |
| PUT api/v1/purchase-receipts/:id/favorite | Personal display preference; excluded |
| POST api/v1/purchase-receipts/export | receipt.* via draft/post/export helpers |
| POST api/v1/receipt-import/preview | Read-only preview/search; excluded |
| POST api/v1/purchase-receipts/workspace | receipt.* via draft/post/export helpers |
| PATCH api/v1/purchase-receipts/:id/workspace | receipt.* via draft/post/export helpers |
| POST api/v1/purchase-receipts/:id/cancel | receipt.* via draft/post/export helpers |
| PATCH api/v1/purchase-receipts/:id/note | receipt.* via draft/post/export helpers |
| POST api/v1/purchase-receipts | receipt.* via draft/post/export helpers |
| POST api/v1/purchase-receipts/:id/preview | Read-only preview/search; excluded |
| POST api/v1/purchase-receipts/:id/post | receipt.* via draft/post/export helpers |
| POST api/v1/purchase-receipts/:id/complete | receipt.* via draft/post/export helpers |
| POST api/v1/reports/snapshots | Computed report snapshot; report export audited; snapshot creation not separately audited |
| POST api/v1/reports/snapshots/:id/export | report.* export; snapshot is read-only computed report, no ledger mutation |
| POST api/v1/pos/checkout | pos.* / sales_return.* / invoice.seller_changed |
| POST api/v1/sales-returns | pos.* / sales_return.* / invoice.seller_changed |
| POST api/v1/sales-returns/:id/refunds | pos.* / sales_return.* / invoice.seller_changed |
| PATCH api/v1/invoices/:id/seller | pos.* / sales_return.* / invoice.seller_changed |
| PATCH api/v1/settings/store-profile | store_profile.* / customer.policy_changed |
| PUT api/v1/settings/store-profile/logo | store_profile.* / customer.policy_changed |
| DELETE api/v1/settings/store-profile/logo | store_profile.* / customer.policy_changed |
| PATCH api/v1/settings/customers | store_profile.* / customer.policy_changed |
| POST api/v1/employees | employee.* / staff account/password/permission audit |
| PATCH api/v1/employees/:id | employee.* / staff account/password/permission audit |
| POST api/v1/employees/:id/status | employee.* / staff account/password/permission audit |
| PUT api/v1/employees/:id/avatar | employee.* / staff account/password/permission audit |
| DELETE api/v1/employees/:id/avatar | employee.* / staff account/password/permission audit |
| PUT api/v1/employee-list-columns | Personal display preference; excluded |
| POST api/v1/users | employee.* / staff account/password/permission audit |
| PATCH api/v1/users/:id | employee.* / staff account/password/permission audit |
| POST api/v1/users/:id/status | employee.* / staff account/password/permission audit |
| POST api/v1/users/:id/reset-password | employee.* / staff account/password/permission audit |
| PUT api/v1/users/:id/permissions | employee.* / staff account/password/permission audit |
| PUT api/v1/stocktakes/:id/favorite | Personal display preference; excluded |
| PUT api/v1/stocktake-list-columns | Personal display preference; excluded |
| POST api/v1/stocktake-import/preview | Read-only preview/search; excluded |
| POST api/v1/stocktakes/export | stocktake.* via draft/mutation/finalize/export helpers |
| POST api/v1/stocktakes/:id/export | stocktake.* via draft/mutation/finalize/export helpers |
| PATCH api/v1/stocktakes/:id | stocktake.* via draft/mutation/finalize/export helpers |
| PATCH api/v1/stocktakes/:id/note | stocktake.* via draft/mutation/finalize/export helpers |
| POST api/v1/stocktakes | stocktake.* via draft/mutation/finalize/export helpers |
| POST api/v1/stocktakes/:id/balance-preview | Read-only preview/search; excluded |
| POST api/v1/stocktakes/:id/balance | stocktake.* via draft/mutation/finalize/export helpers |
| POST api/v1/stocktakes/:id/cancel | stocktake.* via draft/mutation/finalize/export helpers |
| POST api/v1/suppliers/:id/debt | supplier.* / supplier_group.* |
| POST api/v1/suppliers/:id/debt/:operationId/void | supplier.* / supplier_group.* |
| POST api/v1/suppliers | supplier.* / supplier_group.* |
| PATCH api/v1/suppliers/:id | supplier.* / supplier_group.* |
| PUT api/v1/supplier-list-columns | Personal display preference; excluded |
| POST api/v1/suppliers/export | supplier.* / supplier_group.* |
| POST api/v1/supplier-groups | supplier.* / supplier_group.* |

### Source audit symbols (literal and helper calls)

Inspect this inventory when adding a new write. Dynamic action families are resolved in their owning module; no unsafe catch-all HTTP middleware records a mutation as successful before commit.

- modules/audit/history.ts: dynamic event helper / inspect caller
- modules/booking/booking-edit.ts: booking.edit
- modules/booking/bookings.ts: booking.cancel, booking.draft, booking.open, pu.factor, pu.sale_price_vnd, pu.unit_id
- modules/cashbook/accounts.ts: account.create, account.remove, account.update, cashbook.account.create, cashbook.account.default, cashbook.account.remove, cashbook.account.update
- modules/cashbook/booking-deposits.ts: booking.deposit, booking.deposit.cancel, booking.deposit.refund, cashbook.booking.deposit, cashbook.booking.refund
- modules/cashbook/categories.ts: cashbook.category.create, cashbook.category.disable, category.create, category.disable
- modules/cashbook/customer-debt-reversal.ts: cashbook.voucher.void, customer.debt.void
- modules/cashbook/directory.ts: cashbook.export
- modules/cashbook/operations.ts: dynamic event helper / inspect caller
- modules/cashbook/supplier-debt-reversal.ts: cashbook.voucher.void, supplier.debt.void
- modules/cashbook/workflow.ts: cashbook.transfer.create, cashbook.transfer.void, cashbook.voucher.create, cashbook.voucher.void, transfer.create, transfer.void, voucher.create, voucher.void
- modules/catalog/attributes.ts: product_attribute.create, product_attribute.delete, product_attribute.rename
- modules/catalog/business-status.ts: product.business_status
- modules/catalog/catalog-export.ts: product.catalog_export, product.saleprice.view
- modules/catalog/group-shared-edit.ts: product.group_shared_update
- modules/catalog/master-data.ts: category.reorder
- modules/catalog/product-copy.ts: attribute.id, attribute.name, product.copy, product_groups.id, products.id, products.name, products.product_group_id, products.sale_price_vnd, products.sku, variant.attribute_id, variant.value
- modules/catalog/product-deletion.ts: product.delete
- modules/catalog/product-images.ts: image.object_key, image.product_id, product.id, product.images
- modules/catalog/product-notes.ts: product.notes_update
- modules/catalog/product-variants.ts: product.convert_to_group, product.group_create, product.related_sku_create
- modules/catalog/service.ts: product.base_unit_assigned, product.create, product.update, products.base_unit_id, products.id, products.name, products.sku, units.id
- modules/catalog/unit-setup.ts: product.units, pu.active, pu.factor, pu.unit_id, pu.used
- modules/catalog/units.ts: unit.create, unit.delete, unit.rename, units.id, units.name
- modules/catalog/variant-values.ts: product.variant_values_update
- modules/delivery/assignment.ts: delivery.assignee_changed
- modules/delivery/carrier-shortfall.ts: delivery.carrier_shortfall.recorded
- modules/delivery/create.ts: booking.delivery_completed, delivery.invoice_created, delivery.settings_updated
- modules/delivery/directory.ts: delivery.shipment_export
- modules/delivery/financial-returns.ts: delivery.sales_return.received, delivery.sales_return.refund_confirmed
- modules/delivery/settlement.ts: delivery.cod_settled
- modules/delivery/workflow.ts: booking.delivery_reopened, delivery.prepayment_refunded, delivery.state_changed
- modules/document-seller/seller.ts: dynamic event helper / inspect caller
- modules/identity/employee-profile.ts: dynamic event helper / inspect caller
- modules/identity/session.ts: auth.login_failed, auth.login_succeeded, auth.logout, sessions.user_id, users.id, users.role
- modules/identity/staff-accounts.ts: dynamic event helper / inspect caller
- modules/identity/staff-permissions.ts: booking.view, customer.sensitive.view, customer.view, finance.revenue.view, invoice.create, invoice.view, product.saleprice.view, product.view, purchase.return.view, purchase.view, purchase.view.others, report.daily.money, report.daily.view, staff.permissions_updated, stocktake.view
- modules/inventory/stock-ledger.ts: line.id, line.receipt_id, movement.delta, movement.document_id, movement.kind, movement.line_id, movement.product_id, movement.receipt_line_id, movement.warehouse_id, original.id, product.inactive.view, product.stock_ledger_export, purchase.return.view, purchase.view, purchase.view.others, receipt.id, stocktake.view, stocktake.view.others, stocktake_line.stocktake_id
- modules/parties/customer-addresses.ts: customer.address_saved, customer.status_changed
- modules/parties/customer-debt.ts: customer.debt.adjust, customer.debt.allocate, customer.debt.collect
- modules/parties/customer-export.ts: customer.directory_export
- modules/parties/customer-policy.ts: customer.policy_changed
- modules/parties/customer-profile.ts: customer.create, customer.update
- modules/parties/supplier-debt.ts: supplier.debt, supplier.debt.post
- modules/parties/supplier-export.ts: supplier.directory_export
- modules/parties/suppliers.ts: supplier.create, supplier.update, supplier_group.create
- modules/pricing/price-operations.ts: product.special_prices, pu.factor
- modules/pricing/product-prices.ts: price_list.create, product.special_prices, pu.product_id, pu.unit_id
- modules/purchase-returns/return-post.ts: line.return_id, purchase.return.complete, purchase.return.view, purchase.view.others, purchase_return.post, receipt.id
- modules/receiving/purchase-return-draft.ts: purchase.view.others, purchase_return.cancel, purchase_return.draft.create, purchase_return.draft.update, purchase_return.note, receipt.id, ret.code, ret.create_request_hash, ret.note, ret.receipt_id, ret.status, ret.version
- modules/receiving/purchase-return-list-tools.ts: purchase_return.directory_export
- modules/receiving/receipt-draft.ts: pu.factor, pu.unit_id, purchase.edit.others, purchase.view.others, receipt.cancel, receipt.note, receipt.workspace.create, receipt.workspace.update, supplier.view
- modules/receiving/receipt-list-tools.ts: purchase.view.others, receipt.directory_export
- modules/receiving/receipt-workspace-post.ts: line.product_id, line.unit_id, receipt.complete, unit.active, unit.factor, unit.product_id, unit.unit_id
- modules/receiving/receipts.ts: creator.id, document.receipt_id, document.snapshot, pu.factor, pu.unit_id, receipt.complete, receipt.created_by, receipt.draft, receipt.id
- modules/sales/pos-source.ts: booking.local_pos_completed, pos.checkout_completed, pos.local_completed, pos.local_return_completed
- modules/sales/return-post.ts: sales_return.received
- modules/sales/return-refund.ts: sales_return.refund_confirmed
- modules/stocktake/draft-mutations.ts: stocktake.draft.edit, stocktake.note, stocktake.view.others
- modules/stocktake/drafts.ts: stocktake.draft
- modules/stocktake/file-tools.ts: stocktake.export
- modules/stocktake/finalize.ts: stocktake.balance, stocktake.cancel
- modules/store-profile/store-logo.ts: store_profile.logo_removed
- modules/store-profile/store-profile.ts: store_profile.updated

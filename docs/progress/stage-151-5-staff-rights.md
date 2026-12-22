# Stage 151.5 — scoped counter rights

Local fixture only; no production enablement. Migration 084 inserts six permission codes, never auto-grants a Staff user, and refuses rollback while any counter grant remains. Owner behavior is unchanged.

- `invoice.view` requires product.view, product.saleprice.view, customer.view and finance.revenue.view. List and detail enforce creator scope in SQL, including a caller-supplied createdBy filter and list totals. Explicit `invoice.view.others` expands only POS invoice reads. Staff receivable values are redacted; no cost/profit/contact fields returned. Booking code/filter is withheld unless both booking.view and booking.view.others are granted.
- `invoice.create` plus `invoice.payment.collect` permit counter options, product/customer pickers and checkout after the view dependencies are checked. Until customer debt integration, Staff cannot create a receivable. Cash and bank settlement use existing checkout. Delivery, COD, return/refund, deposit, manual cashbook, reconciliation and settings remain Admin-only.
- `invoice.print` gates existing browser UI; real PDF authorization and immutable source scope are pending stage 151.6. Data displayed in a normal invoice is not made secret by blocking a print UI.
- Cashbook is Admin-only by default and remains so here. An explicit scoped cashbook read-grant attempt was blocked; no Staff cashbook read code or capability is introduced. Do not expand via `invoice.payment.collect`.
- Existing App permission refresh unmounts old routes and clears cached data. Staff route navigation and counter controls exclude delivery, credit and unauthorized print. The production/test fixture gate remains unchanged.

Verification: isolated schema in local mya_test; tests/integration/stage-151-counter-permissions.test.ts and staff-permissions-http.test.ts passed (2 files, 6 tests). Test covers 401, 403, cross-Origin refusal, actual bank-funded Staff checkout, own/other filter/list/detail and 404, grant/revoke on same session, financial routes denied, production gate. New debt allocation/discount/PDF routes need final integration and verification.

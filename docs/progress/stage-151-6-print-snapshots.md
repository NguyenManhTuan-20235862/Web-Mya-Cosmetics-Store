# Stage 151.6 — immutable private print foundation

Migrations 085 and 088 add private local-fixture PDF routes. Admin may access all sources; Staff needs explicit invoice.print plus invoice-view dependencies and ownership (or explicit invoice.view.others) for POS invoices only. Nothing is enabled on production.

- New source transactions queue A4/K80 POS, delivery invoices and sales returns (both POS and delivery); A4 bookings, shipments, balanced stocktakes and cash receipts/payments. Legacy receipt/return PDF endpoints and storage remain unchanged.
- The worker claims jobs with expiring leases, renders from frozen source and brand data, pins the logo asset, writes private content-addressed PDFs and retries errors. Database constraints prevent snapshot/PDF replacement or deletion. Previous versions remain historical and are not regenerated. Current download routes reject a superseded version rather than exposing stale payment instructions. No historical rows are backfilled.
- VietQR is generated offline from the configured default account, supported bank BIN, positive unpaid amount and invoice code. Unknown or unsupported account details, zero amount, or unsupported payment references omit the QR rather than synthesizing payment details. These PDFs describe the state at capture time, not a live balance or proof of payment.

## Integrated financial source versions

Migration 088 captures persisted net line values, current POS debt and verified collections, delivery COD and actual payment/prepayment/deposit, verified delivery/POS return offsets and disbursements, cancellation and stocktake updates, and cash reversals at transaction end. A default-bank change revises unpaid invoice snapshots; unsupported internal bank labels omit QR. Original creator and brand/logo remain pinned across revisions. Existing saved files and snapshots remain unchanged.

Fixture Admin detail screens use PDF status/download routes for POS invoices, both sales return types, bookings, shipments, delivery invoices, balanced stocktakes, and cash vouchers. Staff can print only granted visible POS invoices and revocation applies at the server for status and bytes. Legacy supplier receipt/return A4 routes and non-fixture stocktake behavior are preserved.

No production release is implied. Full production configuration and accepted bank catalogue remain deployment prerequisites. Archived prior PDF bytes are retained privately; historical retrieval is not exposed as the current print route.

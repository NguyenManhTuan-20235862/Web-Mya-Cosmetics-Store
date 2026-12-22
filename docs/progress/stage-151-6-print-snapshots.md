# Stage 151.6 — immutable private print foundation

This branch adds migration 085 and private, Admin-only, local-fixture-gated routes. It is not a production release or a completed Stage 151.6.

- New source transactions queue A4/K80 POS, delivery invoices and sales returns; A4 bookings, shipments, balanced stocktakes and cash receipts/payments. Legacy receipt/return PDF endpoints and storage remain unchanged.
- The worker claims jobs with expiring leases, renders from frozen source and brand data, pins the logo asset, writes private content-addressed PDFs and retries errors. Database constraints prevent snapshot/PDF replacement or deletion. Previous versions remain historical and are not regenerated, and no historical rows are backfilled.
- VietQR is generated offline from the configured default account, supported bank BIN, positive unpaid amount and invoice code. Unknown or unsupported account details, zero amount, or unsupported payment references omit the QR rather than synthesizing payment details. These PDFs describe the state at capture time, not a live balance or proof of payment.

## Integration before enabling

Stage 151.1–5 source schemas and accounting must be integrated first. Migration 085 currently captures the Stage 148 source structures only. Replace line and payment totals with persisted post-discount allocations and authoritative current debt/refund/COD amounts, create new immutable versions (not overwrite older files) on later debt payments/returns/cancellation, and ensure current print requests never surface a historical QR as current payment instructions. Fixture Admin detail screens now use PDF status/download routes for POS invoices, sales returns, bookings, shipments and delivery invoices, balanced stocktakes, and cash vouchers. Prior stocktake print behavior outside the fixture remains untouched. Further test all source types, customer/warehouse/brand/logo fields, and permission grants/revocations for Staff. Supplier receipt/return PDFs still use their legacy A4 implementation; unify them only if necessary without breaking legacy routes. No production or Staff enablement was added by this branch.

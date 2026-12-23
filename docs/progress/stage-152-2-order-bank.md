# 152.2 — Order settings, booking discounts and supported bank catalogue

- Admin-only settings links from bookings, invoices and POS; existing route authorization is retained.
- Booking discount edits use existing explicit booking.edit rights, own-booking scope, optimistic version and idempotent request. Missing rules preserve stored discounts; explicitly setting zero removes a discount. Changes that affect pricing or allocation require deposit refund before edit. Pricing audit records old/new snapshots. Converted or cancelled documents cannot be edited. Staff POS discount remains denied. Conversion shows the persisted total discount before confirmation.
- Bank choices are derived from the same supported VietQR catalogue as QR generation. New or changed bank codes outside the list are rejected; historic unsupported codes remain visible separately and cannot produce QR. No new bank connectivity or account verification is implied.
- No migration number added and no production enablement. Historical migration 088 remains byte-for-byte unchanged; migration 092 owns the live capture-function catalogue update using the immutable V1 export.

- Catalogue V1 moved to neutral `platform/vietqr-bank-catalogue.ts`; `documents/vietqr.ts` uses and re-exports it, cashbook and new migration share the same list. This avoids a cashbook→documents→receiving→inventory→cashbook module cycle, retaining the existing architecture test. Historical 088 unchanged.

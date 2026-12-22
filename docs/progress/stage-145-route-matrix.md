# Chặng 145 · Ma trận route và quyền (SEC-01 / rà bổ sung SEC-02)

Mốc mã ứng dụng: `f27458a`. Đối chiếu OpenAPI với route Fastify của cả hai cấu hình chạy trên DB thử PostgreSQL 18. Không gọi hệ thống thật. Mỗi dòng là một cặp method/path (không tính HEAD tự sinh của Fastify).

- **Công khai**: 4 route health/OIDC; callback vẫn cần state/nonce hợp lệ. Login thử với IdP giả lập local.
- **Phiên**: 3 route tài khoản, session, đăng xuất; mọi tài khoản đã xác thực được dùng.
- **Admin**: 97 route yêu cầu vai trò chủ shop, không thể thay thế bằng quyền Staff.
- **Quyền**: 107 route dùng quyền Staff theo mã hoặc điều kiện/phạm vi đối tượng; cột quyền là guard chính, không thay thế kiểm tra trường và đối tượng trong service.
- **Tắt PROD**: 79 route chỉ bật trong cấu hình thử hoặc không phải production; phản hồi 404 khi tắt. Đây là kiểm tra cấu hình ứng dụng, chưa phải triển khai staging/production.
- Trong fixture bật đầy đủ: 207/207 route cần phiên trả 401 khi không có phiên hoặc phiên hết hạn; 204/204 route nghiệp vụ trả 403 cho Staff không quyền; 114/114 lệnh không phải GET trả 403 khi Origin sai, kể cả Admin. Logout làm mất phiên thử. Dòng công khai không áp dụng cùng điều kiện.
- UUID giả và đầu vào tối thiểu dùng để quan sát guard trước nghiệp vụ. Các kiểm thử đối tượng thật trong fixture riêng bổ sung cho ma trận; không coi đây là phủ hết mọi biến thể tham số.

| Method và path | Controller:dòng | Phân loại | Guard chính | PROD |
|---|---|---|---|---|
| `POST /api/v1/reports/snapshots/{id}/export` | reports.controller.ts:57 | Quyền | report.daily.view + phạm vi/trường/xuất; điều kiện: print, report.daily.print, report.daily.export | Tắt (404) |
| `POST /api/v1/reports/snapshots` | reports.controller.ts:33 | Quyền | report.daily.view + phạm vi/trường/xuất | Tắt (404) |
| `GET /api/v1/reports/snapshots/{id}` | reports.controller.ts:47 | Quyền | report.daily.view + phạm vi/trường/xuất | Tắt (404) |
| `GET /api/v1/dashboard/activity` | dashboard.controller.ts:46 | Admin | Admin | Tắt (404) |
| `GET /api/v1/dashboard/ranking` | dashboard.controller.ts:38 | Admin | Admin | Tắt (404) |
| `GET /api/v1/dashboard/revenue` | dashboard.controller.ts:30 | Admin | Admin | Tắt (404) |
| `GET /api/v1/dashboard/sales` | dashboard.controller.ts:22 | Admin | Admin | Tắt (404) |
| `POST /api/v1/employees/{id}/status` | staff.controller.ts:52 | Admin | Admin | Đăng ký |
| `GET /api/v1/employees/{id}/avatar` | employees.controller.ts:36 | Admin | Admin | Đăng ký |
| `PUT /api/v1/employees/{id}/avatar` | staff.controller.ts:59 | Admin | Admin | Đăng ký |
| `DELETE /api/v1/employees/{id}/avatar` | staff.controller.ts:67 | Admin | Admin | Đăng ký |
| `GET /api/v1/employees` | employees.controller.ts:22 | Admin | Admin | Đăng ký |
| `POST /api/v1/employees` | staff.controller.ts:38 | Admin | Admin | Đăng ký |
| `GET /api/v1/employees/{id}` | employees.controller.ts:29 | Admin | Admin | Đăng ký |
| `PATCH /api/v1/employees/{id}` | staff.controller.ts:45 | Admin | Admin | Đăng ký |
| `GET /api/v1/employee-list-columns` | employees.controller.ts:44 | Admin | Admin | Đăng ký |
| `PUT /api/v1/employee-list-columns` | staff.controller.ts:74 | Admin | Admin | Đăng ký |
| `POST /api/v1/shipments/{id}/return` | delivery.controller.ts:67 | Admin | Admin | Tắt (404) |
| `GET /api/v1/delivery/cod` | delivery.controller.ts:55 | Admin | Admin | Tắt (404) |
| `POST /api/v1/delivery/cod` | delivery.controller.ts:61 | Admin | Admin | Tắt (404) |
| `POST /api/v1/shipments/{id}/transitions` | delivery.controller.ts:73 | Admin | Admin | Tắt (404) |
| `POST /api/v1/delivery-invoices/{id}/cancel` | delivery.controller.ts:79 | Admin | Admin | Tắt (404) |
| `GET /api/v1/delivery/overview` | delivery.controller.ts:85 | Admin | Admin | Tắt (404) |
| `GET /api/v1/settings/delivery` | delivery.controller.ts:34 | Admin | Admin | Tắt (404) |
| `POST /api/v1/settings/delivery` | delivery.controller.ts:41 | Admin | Admin | Tắt (404) |
| `POST /api/v1/delivery-invoices` | delivery.controller.ts:48 | Admin | Admin | Tắt (404) |
| `GET /api/v1/shipments` | delivery.controller.ts:91 | Admin | Admin | Tắt (404) |
| `GET /api/v1/shipments/{id}` | delivery.controller.ts:98 | Admin | Admin | Tắt (404) |
| `POST /api/v1/pos/checkout` | sales.controller.ts:34 | Admin | Admin | Tắt (404) |
| `GET /api/v1/pos/options` | sales.controller.ts:41 | Admin | Admin | Tắt (404) |
| `GET /api/v1/pos/items` | sales.controller.ts:47 | Admin | Admin | Tắt (404) |
| `GET /api/v1/pos/customers` | sales.controller.ts:53 | Admin | Admin | Tắt (404) |
| `POST /api/v1/sales-returns` | sales.controller.ts:59 | Admin | Admin | Tắt (404) |
| `GET /api/v1/sales-returns` | sales.controller.ts:77 | Admin | Admin | Tắt (404) |
| `GET /api/v1/sales-returns/{id}` | sales.controller.ts:83 | Admin | Admin | Tắt (404) |
| `GET /api/v1/invoices/{id}/sales-return-options` | sales.controller.ts:95 | Admin | Admin | Tắt (404) |
| `GET /api/v1/sales-returns/{id}/refund-options` | sales.controller.ts:65 | Admin | Admin | Tắt (404) |
| `POST /api/v1/sales-returns/{id}/refunds` | sales.controller.ts:71 | Admin | Admin | Tắt (404) |
| `GET /api/v1/invoices` | sales.controller.ts:89 | Admin | Admin | Tắt (404) |
| `GET /api/v1/invoices/{id}` | sales.controller.ts:101 | Admin | Admin | Tắt (404) |
| `GET /api/v1/cashbook/reconciliation` | cashbook.controller.ts:124 | Admin | Admin | Tắt (404) |
| `GET /api/v1/bookings/{id}/deposits` | cashbook.controller.ts:98 | Admin | Admin | Tắt (404) |
| `POST /api/v1/bookings/{id}/deposits` | cashbook.controller.ts:105 | Admin | Admin | Tắt (404) |
| `POST /api/v1/bookings/{id}/deposits/{receiptId}/refund` | cashbook.controller.ts:111 | Admin | Admin | Tắt (404) |
| `POST /api/v1/bookings/{id}/deposits/cancel-booking` | cashbook.controller.ts:117 | Admin | Admin | Tắt (404) |
| `POST /api/v1/cashbook/vouchers/{id}/void` | cashbook.controller.ts:79 | Admin | Admin | Tắt (404) |
| `POST /api/v1/cashbook/transfers` | cashbook.controller.ts:85 | Admin | Admin | Tắt (404) |
| `POST /api/v1/cashbook/transfers/{id}/void` | cashbook.controller.ts:91 | Admin | Admin | Tắt (404) |
| `POST /api/v1/cashbook/vouchers` | cashbook.controller.ts:73 | Admin | Admin | Tắt (404) |
| `GET /api/v1/cashbook/vouchers` | cashbook.controller.ts:58 | Admin | Admin | Tắt (404) |
| `GET /api/v1/cashbook/vouchers/{id}` | cashbook.controller.ts:65 | Admin | Admin | Tắt (404) |
| `GET /api/v1/cashbook/accounts` | cashbook.controller.ts:32 | Admin | Admin | Tắt (404) |
| `POST /api/v1/cashbook/accounts` | cashbook.controller.ts:39 | Admin | Admin | Tắt (404) |
| `PATCH /api/v1/cashbook/accounts/{id}` | cashbook.controller.ts:45 | Admin | Admin | Tắt (404) |
| `POST /api/v1/cashbook/accounts/{id}/remove` | cashbook.controller.ts:51 | Admin | Admin | Tắt (404) |
| `GET /api/v1/settings/customers` | settings.controller.ts:71 | Admin | Admin | Đăng ký |
| `PATCH /api/v1/settings/customers` | settings.controller.ts:78 | Admin | Admin | Đăng ký |
| `GET /api/v1/customer-form-policy` | customers.controller.ts:50 | Quyền | customer.view, customer.sensitive.view + customer.create hoặc customer.edit | Đăng ký |
| `POST /api/v1/customers/export` | customers.controller.ts:58 | Quyền | customer.view, customer.export | Đăng ký |
| `GET /api/v1/customer-administrative-areas` | customers.controller.ts:67 | Quyền | customer.view + customer.address.edit hoặc customer.create hoặc customer.edit | Đăng ký |
| `GET /api/v1/customers/{id}/addresses` | customers.controller.ts:75 | Quyền | customer.view, customer.sensitive.view | Đăng ký |
| `PUT /api/v1/customers/{id}/addresses` | customers.controller.ts:82 | Quyền | customer.view, customer.sensitive.view, customer.address.edit | Đăng ký |
| `PATCH /api/v1/customers/{id}/status` | customers.controller.ts:90 | Quyền | customer.view; điều kiện: customer.reactivate, customer.deactivate + customer.deactivate hoặc customer.reactivate | Đăng ký |
| `POST /api/v1/customers` | customers.controller.ts:32 | Quyền | customer.view, customer.sensitive.view, customer.create | Đăng ký |
| `POST /api/v1/customers/search` | customers.controller.ts:24 | Quyền | customer.view | Đăng ký |
| `PATCH /api/v1/customers/{id}` | customers.controller.ts:40 | Quyền | customer.view, customer.sensitive.view, customer.edit; điều kiện: customer.address.edit | Đăng ký |
| `GET /api/v1/customers/{id}` | customers.controller.ts:100 | Quyền | customer.view | Đăng ký |
| `GET /api/v1/settings/store-profile/logo` | settings.controller.ts:38 | Admin | Admin | Đăng ký |
| `PUT /api/v1/settings/store-profile/logo` | settings.controller.ts:46 | Admin | Admin | Đăng ký |
| `DELETE /api/v1/settings/store-profile/logo` | settings.controller.ts:56 | Admin | Admin | Đăng ký |
| `GET /api/v1/purchase-returns/{id}/pdf` | purchase-returns.controller.ts:138 | Quyền | purchase.return.view, purchase.view, purchase.print | Đăng ký |
| `GET /api/v1/settings/store-profile` | settings.controller.ts:24 | Admin | Admin | Đăng ký |
| `PATCH /api/v1/settings/store-profile` | settings.controller.ts:30 | Admin | Admin | Đăng ký |
| `GET /api/v1/settings/store-profile/administrative-areas` | settings.controller.ts:65 | Admin | Admin | Đăng ký |
| `GET /api/v1/users` | staff.controller.ts:31 | Admin | Admin | Đăng ký |
| `POST /api/v1/users` | staff.controller.ts:97 | Admin | Admin | Đăng ký |
| `GET /api/v1/users/available-employees` | staff.controller.ts:81 | Admin | Admin | Đăng ký |
| `GET /api/v1/users/{id}/permissions` | staff.controller.ts:125 | Admin | Admin | Đăng ký |
| `PUT /api/v1/users/{id}/permissions` | staff.controller.ts:133 | Admin | Admin | Đăng ký |
| `GET /api/v1/users/{id}` | staff.controller.ts:140 | Admin | Admin | Đăng ký |
| `PATCH /api/v1/users/{id}` | staff.controller.ts:104 | Admin | Admin | Đăng ký |
| `POST /api/v1/users/{id}/status` | staff.controller.ts:111 | Admin | Admin | Đăng ký |
| `POST /api/v1/users/{id}/reset-password` | staff.controller.ts:118 | Admin | Admin | Đăng ký |
| `GET /auth/login` | identity.controller.ts:14 | Công khai | OIDC start | Đăng ký |
| `GET /auth/callback` | identity.controller.ts:18 | Công khai | State/PKCE/nonce + user active | Đăng ký |
| `GET /auth/account` | identity.controller.ts:16 | Phiên | Phiên hợp lệ | Đăng ký |
| `GET /health/live` | health.controller.ts:13 | Công khai | Health | Đăng ký |
| `GET /health/ready` | health.controller.ts:16 | Công khai | Health | Đăng ký |
| `POST /auth/logout` | identity.controller.ts:20 | Phiên | Phiên hợp lệ + Origin | Đăng ký |
| `POST /api/v1/stocktakes/{id}/balance-preview` | stocktake.controller.ts:153 | Admin | Admin + stocktake.view | Tắt (404) |
| `POST /api/v1/stocktakes/{id}/balance` | stocktake.controller.ts:163 | Admin | Admin + stocktake.view | Tắt (404) |
| `POST /api/v1/stocktakes/{id}/cancel` | stocktake.controller.ts:173 | Quyền | stocktake.view | Tắt (404) |
| `GET /api/v1/bookings` | bookings.controller.ts:30 | Quyền | booking.view, product.view, product.saleprice.view | Tắt (404) |
| `POST /api/v1/bookings` | bookings.controller.ts:59 | Quyền | booking.view, booking.create, product.view, product.saleprice.view | Tắt (404) |
| `PATCH /api/v1/bookings/{id}` | bookings.controller.ts:69 | Quyền | booking.view, booking.edit, product.view, product.saleprice.view | Tắt (404) |
| `POST /api/v1/bookings/{id}/open` | bookings.controller.ts:81 | Quyền | booking.view, booking.create, product.view, product.saleprice.view | Tắt (404) |
| `POST /api/v1/bookings/{id}/cancel` | bookings.controller.ts:92 | Quyền | booking.view, booking.cancel, product.view, product.saleprice.view | Tắt (404) |
| `POST /api/v1/bookings/{id}/confirm-local-pos` | bookings.controller.ts:47 | Admin | Admin + booking.view, product.view, product.saleprice.view | Tắt (404) |
| `GET /api/v1/stocktake-favorites` | stocktake.controller.ts:31 | Quyền | stocktake.view | Tắt (404) |
| `PUT /api/v1/stocktakes/{id}/favorite` | stocktake.controller.ts:37 | Quyền | stocktake.view | Tắt (404) |
| `GET /api/v1/stocktake-list-columns` | stocktake.controller.ts:46 | Quyền | stocktake.view | Tắt (404) |
| `PUT /api/v1/stocktake-list-columns` | stocktake.controller.ts:52 | Quyền | stocktake.view | Tắt (404) |
| `GET /api/v1/stocktake-template` | stocktake.controller.ts:60 | Quyền | stocktake.view, stocktake.create | Tắt (404) |
| `POST /api/v1/stocktake-import/preview` | stocktake.controller.ts:68 | Quyền | stocktake.view, stocktake.create | Tắt (404) |
| `POST /api/v1/stocktakes/export` | stocktake.controller.ts:77 | Admin | Admin + stocktake.view | Tắt (404) |
| `POST /api/v1/stocktakes/{id}/export` | stocktake.controller.ts:88 | Admin | Admin + stocktake.view | Tắt (404) |
| `GET /api/v1/stocktake-products` | stocktake.controller.ts:100 | Quyền | stocktake.view, stocktake.create | Tắt (404) |
| `GET /api/v1/stocktakes` | stocktake.controller.ts:107 | Quyền | stocktake.view | Tắt (404) |
| `POST /api/v1/stocktakes` | stocktake.controller.ts:145 | Quyền | stocktake.view, stocktake.create | Tắt (404) |
| `PATCH /api/v1/stocktakes/{id}/note` | stocktake.controller.ts:128 | Quyền | stocktake.view, stocktake.create | Tắt (404) |
| `GET /api/v1/stocktakes/{id}/copy-candidate` | stocktake.controller.ts:137 | Quyền | stocktake.view, stocktake.create | Tắt (404) |
| `GET /api/v1/stocktakes/{id}` | stocktake.controller.ts:113 | Quyền | stocktake.view | Tắt (404) |
| `PATCH /api/v1/stocktakes/{id}` | stocktake.controller.ts:119 | Quyền | stocktake.view, stocktake.create | Tắt (404) |
| `GET /api/v1/products/{id}/delete-check` | catalog.controller.ts:170 | Admin | Admin | Tắt (404) |
| `POST /api/v1/product-catalog/export` | catalog.controller.ts:71 | Quyền | product.view | Tắt (404) |
| `POST /api/v1/product-business-status/bulk/preview` | catalog.controller.ts:132 | Quyền | product.view, product.edit | Tắt (404) |
| `PATCH /api/v1/product-business-status/bulk` | catalog.controller.ts:141 | Quyền | product.view, product.edit | Tắt (404) |
| `GET /api/v1/product-business-status/{scope}/{id}` | catalog.controller.ts:149 | Quyền | product.view, product.edit; điều kiện: product.inactive.view | Tắt (404) |
| `PATCH /api/v1/product-business-status/{scope}/{id}` | catalog.controller.ts:159 | Quyền | product.view, product.edit; điều kiện: product.inactive.view | Tắt (404) |
| `GET /api/v1/price-lists/{id}/items` | pricing.controller.ts:33 | Admin | Admin | Đăng ký |
| `PUT /api/v1/price-lists/{id}/items/{productId}/{unitId}` | pricing.controller.ts:40 | Admin | Admin | Đăng ký |
| `GET /api/v1/price-lists` | pricing.controller.ts:19 | Quyền | product.view, product.saleprice.view | Đăng ký |
| `POST /api/v1/price-lists` | pricing.controller.ts:25 | Admin | Admin | Đăng ký |
| `GET /api/v1/products/{id}/special-prices` | catalog.controller.ts:353 | Quyền | product.view, product.saleprice.view | Đăng ký |
| `GET /api/v1/products/{id}/shared-edit` | catalog.controller.ts:116 | Quyền | product.view, product.edit | Tắt (404) |
| `PATCH /api/v1/products/{id}/shared-edit` | catalog.controller.ts:123 | Quyền | product.view, product.edit | Tắt (404) |
| `GET /api/v1/products/{id}/units` | catalog.controller.ts:359 | Quyền | product.view | Đăng ký |
| `GET /api/v1/products/{id}/receiving-units` | catalog.controller.ts:365 | Quyền | purchase.view, purchase.create | Đăng ký |
| `POST /api/v1/product-image-uploads` | catalog.controller.ts:269 | Quyền | product.view + product.create hoặc product.edit | Đăng ký |
| `DELETE /api/v1/product-image-uploads/{id}` | catalog.controller.ts:277 | Quyền | product.view + product.create hoặc product.edit | Đăng ký |
| `GET /api/v1/products/{id}/images` | catalog.controller.ts:286 | Quyền | product.view | Đăng ký |
| `GET /api/v1/product-images/{id}` | catalog.controller.ts:292 | Quyền | product.view | Đăng ký |
| `GET /api/v1/suppliers` | suppliers.controller.ts:22 | Quyền | supplier.view | Đăng ký |
| `POST /api/v1/suppliers` | suppliers.controller.ts:52 | Admin | Admin | Đăng ký |
| `GET /api/v1/purchase-returns` | purchase-returns.controller.ts:62 | Quyền | purchase.return.view, purchase.view | Đăng ký |
| `POST /api/v1/purchase-returns` | purchase-returns.controller.ts:90 | Quyền | purchase.view, purchase.return.view, purchase.return.create | Đăng ký |
| `GET /api/v1/purchase-returns/{id}` | purchase-returns.controller.ts:69 | Quyền | purchase.return.view, purchase.view | Đăng ký |
| `PATCH /api/v1/purchase-returns/{id}` | purchase-returns.controller.ts:98 | Quyền | purchase.view, purchase.return.view, purchase.return.create | Đăng ký |
| `POST /api/v1/purchase-returns/{id}/cancel` | purchase-returns.controller.ts:106 | Quyền | purchase.view, purchase.return.view | Đăng ký |
| `PATCH /api/v1/purchase-returns/{id}/note` | purchase-returns.controller.ts:114 | Quyền | purchase.view, purchase.return.view, purchase.return.create | Đăng ký |
| `GET /api/v1/purchase-return-sources` | purchase-returns.controller.ts:76 | Quyền | purchase.return.view, purchase.view | Đăng ký |
| `GET /api/v1/purchase-return-sources/{id}` | purchase-returns.controller.ts:83 | Quyền | purchase.return.view, purchase.view | Đăng ký |
| `GET /api/v1/suppliers/{id}/purchase-returns` | suppliers.controller.ts:28 | Quyền | supplier.view, purchase.return.view, purchase.view | Đăng ký |
| `GET /api/v1/suppliers/{id}/receipts` | suppliers.controller.ts:37 | Quyền | supplier.view, purchase.view | Đăng ký |
| `GET /api/v1/suppliers/{id}` | suppliers.controller.ts:46 | Quyền | supplier.view | Đăng ký |
| `PATCH /api/v1/suppliers/{id}` | suppliers.controller.ts:60 | Admin | Admin | Đăng ký |
| `GET /api/v1/supplier-list-columns` | suppliers.controller.ts:68 | Quyền | supplier.view | Đăng ký |
| `PUT /api/v1/supplier-list-columns` | suppliers.controller.ts:74 | Quyền | supplier.view | Đăng ký |
| `POST /api/v1/suppliers/export` | suppliers.controller.ts:81 | Admin | Admin + supplier.view | Đăng ký |
| `GET /api/v1/supplier-groups` | suppliers.controller.ts:91 | Quyền | supplier.view | Đăng ký |
| `POST /api/v1/supplier-groups` | suppliers.controller.ts:97 | Admin | Admin | Đăng ký |
| `GET /api/v1/product-suppliers` | catalog.controller.ts:301 | Quyền | product.view, supplier.view | Đăng ký |
| `GET /api/v1/catalog-settings/{kind}` | catalog.controller.ts:307 | Quyền | product.view | Đăng ký |
| `POST /api/v1/catalog-settings/{kind}` | catalog.controller.ts:315 | Quyền | product.create hoặc product.edit | Đăng ký |
| `PATCH /api/v1/catalog-settings/{kind}/{id}` | catalog.controller.ts:325 | Admin | Admin | Đăng ký |
| `DELETE /api/v1/catalog-settings/{kind}/{id}` | catalog.controller.ts:335 | Admin | Admin | Đăng ký |
| `PUT /api/v1/catalog-settings/categories/order` | catalog.controller.ts:344 | Admin | Admin | Đăng ký |
| `GET /api/v1/session` | identity.controller.ts:22 | Phiên | Phiên hợp lệ | Đăng ký |
| `GET /api/v1/products` | catalog.controller.ts:46 | Quyền | product.view hoặc purchase.create; usage=receiving: purchase.view + purchase.create; bộ lọc đặc biệt Admin | Đăng ký |
| `POST /api/v1/products` | catalog.controller.ts:94 | Quyền | product.view, product.create; điều kiện: supplier.view, price.edit, product.saleprice.view, price.edit | Đăng ký |
| `GET /api/v1/units` | catalog.controller.ts:371 | Quyền | product.view | Đăng ký |
| `POST /api/v1/units` | catalog.controller.ts:377 | Admin | Admin | Đăng ký |
| `PATCH /api/v1/units/{id}` | catalog.controller.ts:385 | Admin | Admin | Đăng ký |
| `DELETE /api/v1/units/{id}` | catalog.controller.ts:393 | Admin | Admin | Đăng ký |
| `PUT /api/v1/products/{id}/base-unit` | catalog.controller.ts:402 | Admin | Admin | Đăng ký |
| `GET /api/v1/products/{id}/stock-balance-cost` | catalog.controller.ts:428 | Admin | Admin + product.view | Đăng ký |
| `POST /api/v1/products/{id}/stock-ledger/export` | inventory.controller.ts:27 | Quyền | product.view, product.ledger.view | Tắt (404) |
| `GET /api/v1/products/{id}/stock-ledger` | inventory.controller.ts:20 | Quyền | product.view, product.ledger.view | Đăng ký |
| `GET /api/v1/receipt-workspace-products` | receiving.controller.ts:74 | Quyền | purchase.view, purchase.create | Đăng ký |
| `GET /api/v1/receipt-workspace-receivers` | receiving.controller.ts:82 | Admin | Admin + purchase.view, purchase.create | Đăng ký |
| `POST /api/v1/purchase-receipts/workspace` | receiving.controller.ts:90 | Quyền | purchase.view, purchase.create | Đăng ký |
| `POST /api/v1/purchase-receipts/{id}/cancel` | receiving.controller.ts:106 | Quyền | purchase.view | Đăng ký |
| `PATCH /api/v1/purchase-receipts/{id}/note` | receiving.controller.ts:114 | Quyền | purchase.view, purchase.create | Đăng ký |
| `GET /api/v1/purchase-receipts` | receiving.controller.ts:55 | Quyền | purchase.view | Đăng ký |
| `POST /api/v1/purchase-receipts` | receiving.controller.ts:122 | Quyền | purchase.view, purchase.create; điều kiện: supplier.view | Đăng ký |
| `GET /api/v1/purchase-receipts/directory` | receiving.controller.ts:131 | Quyền | purchase.view | Đăng ký |
| `GET /api/v1/purchase-receipts/{id}/workspace` | receiving.controller.ts:138 | Quyền | purchase.view | Đăng ký |
| `PATCH /api/v1/purchase-receipts/{id}/workspace` | receiving.controller.ts:98 | Quyền | purchase.view, purchase.create | Đăng ký |
| `GET /api/v1/purchase-receipts/{id}` | receiving.controller.ts:145 | Quyền | purchase.view | Đăng ký |
| `POST /api/v1/purchase-returns/{id}/preview` | purchase-returns.controller.ts:122 | Quyền | purchase.view, purchase.return.view, purchase.return.complete | Đăng ký |
| `POST /api/v1/purchase-returns/{id}/post` | purchase-returns.controller.ts:130 | Quyền | purchase.view, purchase.return.view, purchase.return.complete | Đăng ký |
| `POST /api/v1/purchase-receipts/{id}/preview` | receiving.controller.ts:151 | Quyền | purchase.view, purchase.complete | Đăng ký |
| `POST /api/v1/purchase-receipts/{id}/post` | receiving.controller.ts:162 | Quyền | purchase.view, purchase.complete | Đăng ký |
| `POST /api/v1/purchase-receipts/{id}/complete` | receiving.controller.ts:173 | Quyền | purchase.view, purchase.complete | Đăng ký |
| `GET /api/v1/documents/{id}/pdf` | documents.controller.ts:20 | Quyền | purchase.view, purchase.print | Đăng ký |
| `GET /api/v1/product-catalog` | catalog.controller.ts:65 | Quyền | product.view | Đăng ký |
| `GET /api/v1/receipt-list-columns` | receiving.controller.ts:24 | Quyền | purchase.view | Đăng ký |
| `PUT /api/v1/receipt-list-columns` | receiving.controller.ts:30 | Quyền | purchase.view | Đăng ký |
| `PUT /api/v1/purchase-receipts/{id}/favorite` | receiving.controller.ts:37 | Quyền | purchase.view | Đăng ký |
| `POST /api/v1/purchase-receipts/export` | receiving.controller.ts:45 | Admin | Admin + purchase.view | Đăng ký |
| `GET /api/v1/purchase-return-sources/{id}/template` | purchase-returns.controller.ts:54 | Quyền | purchase.view, purchase.return.view, purchase.return.create | Đăng ký |
| `GET /api/v1/purchase-return-list-columns` | purchase-returns.controller.ts:24 | Quyền | purchase.view, purchase.return.view | Đăng ký |
| `PUT /api/v1/purchase-return-list-columns` | purchase-returns.controller.ts:30 | Quyền | purchase.view, purchase.return.view | Đăng ký |
| `PUT /api/v1/purchase-returns/{id}/favorite` | purchase-returns.controller.ts:37 | Quyền | purchase.view, purchase.return.view | Đăng ký |
| `POST /api/v1/purchase-returns/export` | purchase-returns.controller.ts:44 | Admin | Admin + purchase.view, purchase.return.view | Đăng ký |
| `GET /api/v1/product-list-columns` | catalog.controller.ts:81 | Quyền | product.view | Đăng ký |
| `PUT /api/v1/product-list-columns` | catalog.controller.ts:87 | Quyền | product.view | Đăng ký |
| `GET /api/v1/product-attributes` | catalog.controller.ts:237 | Quyền | product.view | Đăng ký |
| `POST /api/v1/product-attributes` | catalog.controller.ts:243 | Admin | Admin | Đăng ký |
| `PATCH /api/v1/product-attributes/{id}` | catalog.controller.ts:251 | Admin | Admin | Đăng ký |
| `DELETE /api/v1/product-attributes/{id}` | catalog.controller.ts:260 | Admin | Admin | Đăng ký |
| `POST /api/v1/product-groups` | catalog.controller.ts:209 | Quyền | product.view, product.create, price.edit; điều kiện: supplier.view, product.saleprice.view | Đăng ký |
| `GET /api/v1/products/{id}/related-skus` | catalog.controller.ts:410 | Quyền | product.view | Đăng ký |
| `POST /api/v1/products/{id}/related-skus` | catalog.controller.ts:417 | Quyền | product.view, product.create, price.edit; điều kiện: product.saleprice.view, product.edit, product.saleprice.view | Đăng ký |
| `DELETE /api/v1/products/{id}` | catalog.controller.ts:177 | Admin | Admin | Tắt (404) |
| `PATCH /api/v1/products/{id}` | catalog.controller.ts:105 | Quyền | product.view, product.edit; điều kiện: price.edit, supplier.view, product.saleprice.view, price.edit | Đăng ký |
| `GET /api/v1/product-copies/{kind}/{id}` | catalog.controller.ts:219 | Quyền | product.view, product.create | Đăng ký |
| `POST /api/v1/product-copies/{kind}/{id}` | catalog.controller.ts:227 | Quyền | product.view, product.create; điều kiện: price.edit | Đăng ký |
| `PUT /api/v1/products/{id}/favorite` | catalog.controller.ts:193 | Quyền | product.view | Đăng ký |
| `GET /api/v1/products/{id}/notes` | catalog.controller.ts:187 | Quyền | product.view | Đăng ký |
| `PATCH /api/v1/products/{id}/notes` | catalog.controller.ts:201 | Quyền | product.view, product.edit | Đăng ký |

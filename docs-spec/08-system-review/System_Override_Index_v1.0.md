# Chỉ mục override — System Functional Baseline v1.0

## Quyết định của chủ dự án áp dụng cho Store

Khi đặc tả cũ khác với quyết định đã chốt, áp dụng ADR liên quan. Mã quyết định dùng để tra [nhật ký quyết định](../07-management/decision-log.md). Các đề xuất đang chờ duyệt chưa thay đổi quy tắc hiện hành.

| Việc | Ngày chốt | Mã quyết định | Phạm vi và nguồn |
|---|---|---|---|
| PM-01 | 11/12/2026 | DEC-INT-001–005 | [ADR 0002](../../docs/adr/0002-store-source-of-truth.md) · Store quản lý hàng, giá bán, tồn và giá vốn. Origin quản lý nội dung web, giá gạch và coupon. |
| PM-02 | 11/12/2026 | DEC-LOT-001–003 | [ADR 0003](../../docs/adr/0003-no-lot-expiry-tracking.md) · Tồn theo SKU, chưa quản lý lô và hạn sử dụng. |
| PM-03 | 11/12/2026 | DEC-RBAC-001–004 | [ADR 0004](../../docs/adr/0004-rbac-admin-staff.md) · Một Admin và Staff được cấp quyền cụ thể. Ma trận kỹ thuật thuộc ARC-03. |
| PM-04 | 11/12/2026 | DEC-WEB-001–004 | [ADR 0005](../../docs/adr/0005-web-orders-as-bookings.md) · Đơn web thành Phiếu đặt. Xuất kho khi vận đơn chuyển sang Đã lấy hàng. |
| PM-05 | 11/12/2026 | DEC-SCOPE-001–004 | [ADR 0006](../../docs/adr/0006-go-live-scope.md) · 32 màn ghi thật, 5 màn tối thiểu, 7 màn hoãn. |

Ngày 12/12/2026, [ADR 0016](../../docs/adr/0016-store-origin-integration-business.md) bổ sung cách tính tồn khả dụng trên web. Khách đặt làm giảm lượng cho phép đặt trên web, không ghi giảm số dư kho.

## Danh sách đặc tả đã đối chiếu với baseline

Các file được gắn banner dẫn tới baseline. Cột “dòng khớp từ khóa” là số dòng trước cập nhật khớp regex tồn âm/vượt tồn/Kênh bán, **không phải số lỗi**. Có cả các điều đã loại đúng, quan sát và cảnh báo hợp lệ. Không thay tự động nội dung quyết định cũ; áp dụng override tại điểm mâu thuẫn.

| File Markdown | Dòng khớp từ khóa |
|---|---:|
| [00-overview/feature-inventory.md](../00-overview/feature-inventory.md) | 1 |
| [00-overview/module-inventory.md](../00-overview/module-inventory.md) | 1 |
| [00-overview/screen-inventory.md](../00-overview/screen-inventory.md) | 1 |
| [02-screen-specs/bao-cao/ban-hang/SCR-REPORT-002.md](../02-screen-specs/bao-cao/ban-hang/SCR-REPORT-002.md) | 1 |
| [02-screen-specs/bao-cao/cuoi-ngay/SCR-REPORT-001.md](../02-screen-specs/bao-cao/cuoi-ngay/SCR-REPORT-001.md) | 2 |
| [02-screen-specs/bao-cao/dat-hang/SCR-REPORT-003.md](../02-screen-specs/bao-cao/dat-hang/SCR-REPORT-003.md) | 1 |
| [02-screen-specs/bao-cao/hang-hoa/SCR-REPORT-004.md](../02-screen-specs/bao-cao/hang-hoa/SCR-REPORT-004.md) | 2 |
| [02-screen-specs/bao-cao/khach-hang/SCR-REPORT-005.md](../02-screen-specs/bao-cao/khach-hang/SCR-REPORT-005.md) | 1 |
| [02-screen-specs/bao-cao/nha-cung-cap/SCR-REPORT-006.md](../02-screen-specs/bao-cao/nha-cung-cap/SCR-REPORT-006.md) | 1 |
| [02-screen-specs/bao-cao/nhan-vien/SCR-REPORT-007.md](../02-screen-specs/bao-cao/nhan-vien/SCR-REPORT-007.md) | 2 |
| [02-screen-specs/dashboard/SCR-DASHBOARD-001.md](../02-screen-specs/dashboard/SCR-DASHBOARD-001.md) | 1 |
| [02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md) | 10 |
| [02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-002.md](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-002.md) | 5 |
| [02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md) | 1 |
| [02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md) | 7 |
| [02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md) | 16 |
| [02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-001.md](../02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-001.md) | 0 |
| [02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-002.md](../02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-002.md) | 0 |
| [02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md) | 9 |
| [02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md) | 3 |
| [02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md) | 0 |
| [02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md](../02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md) | 18 |
| [02-screen-specs/hang-hoa/kiem-kho/SCR-IC-001-stocktake-list.md](../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-001-stocktake-list.md) | 1 |
| [02-screen-specs/hang-hoa/kiem-kho/SCR-IC-002-create-stocktake.md](../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-002-create-stocktake.md) | 3 |
| [02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md](../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md) | 2 |
| [02-screen-specs/khach-hang/SCR-CUS-001.md](../02-screen-specs/khach-hang/SCR-CUS-001.md) | 0 |
| [02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-001.md](../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-001.md) | 0 |
| [02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-002.md](../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-002.md) | 0 |
| [02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md) | 2 |
| [02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md) | 6 |
| [02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-001.md](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-001.md) | 0 |
| [02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md) | 3 |
| [02-screen-specs/nhan-vien/SCR-EMP-001.md](../02-screen-specs/nhan-vien/SCR-EMP-001.md) | 0 |
| [02-screen-specs/so-quy/SCR-CASH-001.md](../02-screen-specs/so-quy/SCR-CASH-001.md) | 1 |
| [03-feature-specs/common/FT-COMMON-005-report-viewer.md](../03-feature-specs/common/FT-COMMON-005-report-viewer.md) | 1 |
| [03-feature-specs/dashboard/FT-DASH-006-inventory-summary.md](../03-feature-specs/dashboard/FT-DASH-006-inventory-summary.md) | 1 |
| [03-feature-specs/don-hang/hoa-don/invoice-create-features.md](../03-feature-specs/don-hang/hoa-don/invoice-create-features.md) | 1 |
| [03-feature-specs/hang-hoa/kiem-kho/FT-IC-019-create-stocktake.md](../03-feature-specs/hang-hoa/kiem-kho/FT-IC-019-create-stocktake.md) | 1 |
| [04-business-rules/activity-rules.md](../04-business-rules/activity-rules.md) | 0 |
| [04-business-rules/booking-rules.md](../04-business-rules/booking-rules.md) | 9 |
| [04-business-rules/cashbook-rules.md](../04-business-rules/cashbook-rules.md) | 1 |
| [04-business-rules/customer-rules.md](../04-business-rules/customer-rules.md) | 0 |
| [04-business-rules/delivery-rules.md](../04-business-rules/delivery-rules.md) | 2 |
| [04-business-rules/employee-rules.md](../04-business-rules/employee-rules.md) | 0 |
| [04-business-rules/inventory-rules.md](../04-business-rules/inventory-rules.md) | 6 |
| [04-business-rules/invoice-create-rules.md](../04-business-rules/invoice-create-rules.md) | 7 |
| [04-business-rules/invoice-list-rules.md](../04-business-rules/invoice-list-rules.md) | 2 |
| [04-business-rules/pricing-rules.md](../04-business-rules/pricing-rules.md) | 0 |
| [04-business-rules/product-rules.md](../04-business-rules/product-rules.md) | 0 |
| [04-business-rules/purchase-receipt-create-rules.md](../04-business-rules/purchase-receipt-create-rules.md) | 1 |
| [04-business-rules/purchase-receipt-list-rules.md](../04-business-rules/purchase-receipt-list-rules.md) | 1 |
| [04-business-rules/purchase-return-rules.md](../04-business-rules/purchase-return-rules.md) | 1 |
| [04-business-rules/report-booking-rules.md](../04-business-rules/report-booking-rules.md) | 0 |
| [04-business-rules/report-customer-rules.md](../04-business-rules/report-customer-rules.md) | 0 |
| [04-business-rules/report-daily-rules.md](../04-business-rules/report-daily-rules.md) | 1 |
| [04-business-rules/report-employee-rules.md](../04-business-rules/report-employee-rules.md) | 1 |
| [04-business-rules/report-goods-rules.md](../04-business-rules/report-goods-rules.md) | 1 |
| [04-business-rules/report-sales-rules.md](../04-business-rules/report-sales-rules.md) | 0 |
| [04-business-rules/report-supplier-rules.md](../04-business-rules/report-supplier-rules.md) | 0 |
| [04-business-rules/revenue-rules.md](../04-business-rules/revenue-rules.md) | 0 |
| [04-business-rules/sales-return-rules.md](../04-business-rules/sales-return-rules.md) | 2 |
| [04-business-rules/shipment-rules.md](../04-business-rules/shipment-rules.md) | 0 |
| [04-business-rules/stocktake-rules.md](../04-business-rules/stocktake-rules.md) | 3 |
| [04-business-rules/supplier-rules.md](../04-business-rules/supplier-rules.md) | 0 |
| [05-user-flows/don-hang/hoa-don/invoice-create-flow.md](../05-user-flows/don-hang/hoa-don/invoice-create-flow.md) | 1 |
| [06-testing/dashboard-acceptance-criteria.md](../06-testing/dashboard-acceptance-criteria.md) | 1 |
| [06-testing/dashboard-test-cases.md](../06-testing/dashboard-test-cases.md) | 3 |
| [06-testing/don-hang/dat-hang/booking-ac-tc.md](../06-testing/don-hang/dat-hang/booking-ac-tc.md) | 3 |
| [06-testing/don-hang/hoa-don/invoice-create-ac-tc.md](../06-testing/don-hang/hoa-don/invoice-create-ac-tc.md) | 2 |
| [06-testing/don-hang/hoa-don/invoice-list-ac-tc.md](../06-testing/don-hang/hoa-don/invoice-list-ac-tc.md) | 1 |
| [06-testing/don-hang/quan-ly-giao-hang/delivery-ac-tc.md](../06-testing/don-hang/quan-ly-giao-hang/delivery-ac-tc.md) | 1 |
| [06-testing/don-hang/tra-hang/sales-return-ac-tc.md](../06-testing/don-hang/tra-hang/sales-return-ac-tc.md) | 1 |
| [06-testing/hang-hoa/kiem-kho/create-acceptance-criteria.md](../06-testing/hang-hoa/kiem-kho/create-acceptance-criteria.md) | 1 |
| [06-testing/hang-hoa/kiem-kho/list-acceptance-criteria.md](../06-testing/hang-hoa/kiem-kho/list-acceptance-criteria.md) | 1 |
| [06-testing/hang-hoa/kiem-kho/list-test-cases.md](../06-testing/hang-hoa/kiem-kho/list-test-cases.md) | 1 |
| [06-testing/hang-hoa/thiet-lap-gia/price-ac-tc.md](../06-testing/hang-hoa/thiet-lap-gia/price-ac-tc.md) | 1 |
| [06-testing/mua-hang/nhap-hang/purchase-receipt-create-ac-tc.md](../06-testing/mua-hang/nhap-hang/purchase-receipt-create-ac-tc.md) | 1 |

Các file HTML cùng tên (nếu có) được thêm banner. Các review cũ và reference notes giữ nguyên; chúng là lịch sử.

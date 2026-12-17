# Kho lưu trữ đặc tả

Khi tra cứu nghiệp vụ, ưu tiên [ADR](../../docs/adr/) và [đối chiếu Pending](../08-system-review/System_Pending_Resolution_v1.0.md).

## Chỉ mục và kiểm kê theo phiên bản

Ngày 16/12/2026, chuyển các bản v1.5–v1.7 vào [previous-versions](previous-versions/). Các liên kết trong báo cáo lịch sử vẫn dẫn đến đúng phiên bản được trích dẫn.

| Nội dung | Bản giữ tại 07 và 08 | Bản lưu trữ |
|---|---|---|
| Kiểm kê Pending | [v1.8](../07-management/pending-settings-register-v1.8.md) | [v1.5](previous-versions/pending-settings-register-v1.5.md) · [v1.6](previous-versions/pending-settings-register-v1.6.md) · [v1.7](previous-versions/pending-settings-register-v1.7.md) |
| Truy vết quyết định | [v1.8](../07-management/traceability/settings-decision-trace-v1.8.md) | [v1.5](previous-versions/settings-decision-trace-v1.5.md) · [v1.6](previous-versions/settings-decision-trace-v1.6.md) · [v1.7](previous-versions/settings-decision-trace-v1.7.md) |
| Danh mục tài liệu | [v1.8](../08-system-review/System_Traceability_Catalog_v1.8.md) | [v1.5](previous-versions/System_Traceability_Catalog_v1.5.md) · [v1.6](previous-versions/System_Traceability_Catalog_v1.6.md) · [v1.7](previous-versions/System_Traceability_Catalog_v1.7.md) |

Chỉ mục v1.8 có đủ 955 mã quyết định, gồm 90 mục Quản lý người dùng từng ở dạng tóm lược. [Rà soát Pending v1.9](../07-management/pending-settings-review-v1.9.md) đề xuất đổi phân loại 39 mục. Để tra G01–G10, dùng sổ kiểm kê v1.8.

## Bản HTML

Ngày 16/12/2026, 26 bản HTML được chuyển vào [thư mục html](html/). Giữ nguyên tên tệp để tra cứu theo hai bảng nguồn [v1.0](../08-system-review/traceability/System_Source_Manifest_v1.0.md) và [v1.1](../08-system-review/traceability/System_Current_Source_Manifest_v1.1.md).

| Thư mục chứa bản Markdown | Bản HTML đã chuyển | Bản HTML còn được dùng tại chỗ |
|---|---:|---|
| [07 · Quản lý](../07-management/) | 18 | [Tổng kết báo cáo](../07-management/reviews/reports/report-module-final-review-v1.0.html) |
| [08 · Rà soát hệ thống](../08-system-review/) | 8 | [Phạm vi chức năng](../08-system-review/System_Functional_Baseline_v1.0.html) |

Các bảng nguồn ghi đường dẫn và SHA-256 tại thời điểm lập. Bản HTML trong kho có thể khác mã băm do đã điều chỉnh đường dẫn tương đối. Để đối chiếu bản gốc trước khi chuyển, xem đường dẫn cũ tại commit `073613f`.

## Tra đường dẫn cũ

[Mục lục trước Dọn 04](spec-index-before-cleanup-04.md) giữ các ghi chú theo phân hệ và phiên bản. Xem [mục lục hiện hành](../README.md) để tra phạm vi phát hành.

[Bảng kiểm kê nguồn v1.5](../07-management/traceability/pending-source-occurrences-v1.5.tsv) giữ nguyên cột nguồn, số dòng và trích dẫn gốc. Nếu đường dẫn trong bảng đã đổi, tìm tên tệp bên dưới rồi mở liên kết ở cột bên phải. Số dòng trong bản gốc có thể khác số dòng hiện tại.

<details>
<summary>61 tệp đã đổi thư mục trong mục 07 và 08</summary>

| Đường dẫn trong nguồn v1.5 | Mở tệp ở vị trí hiện tại |
|---|---|
| `07-management/booking-final-review-v1.0.md` | [07-management/reviews/booking-final-review-v1.0.md](../07-management/reviews/booking-final-review-v1.0.md) |
| `07-management/booking-list-review-v1.0.md` | [07-management/reviews/booking-list-review-v1.0.md](../07-management/reviews/booking-list-review-v1.0.md) |
| `07-management/cashbook-decisions-v1.0.md` | [07-management/decisions/cashbook-decisions-v1.0.md](../07-management/decisions/cashbook-decisions-v1.0.md) |
| `07-management/cashbook-final-review-v1.0.md` | [07-management/reviews/cashbook-final-review-v1.0.md](../07-management/reviews/cashbook-final-review-v1.0.md) |
| `07-management/cashbook-integration-register.md` | [07-management/integrations/cashbook-integration-register.md](../07-management/integrations/cashbook-integration-register.md) |
| `07-management/customer-decisions-v1.0.md` | [07-management/decisions/customer-decisions-v1.0.md](../07-management/decisions/customer-decisions-v1.0.md) |
| `07-management/customer-final-review-v1.0.md` | [07-management/reviews/customer-final-review-v1.0.md](../07-management/reviews/customer-final-review-v1.0.md) |
| `07-management/delivery-final-review-v1.0.md` | [07-management/reviews/delivery-final-review-v1.0.md](../07-management/reviews/delivery-final-review-v1.0.md) |
| `07-management/employee-final-review-v1.0.md` | [07-management/reviews/employee-final-review-v1.0.md](../07-management/reviews/employee-final-review-v1.0.md) |
| `07-management/goods-final-review-v1.0.md` | [07-management/reviews/goods-final-review-v1.0.md](../07-management/reviews/goods-final-review-v1.0.md) |
| `07-management/invoice-create-draft-review.md` | [07-management/reviews/invoice-create-draft-review.md](../07-management/reviews/invoice-create-draft-review.md) |
| `07-management/invoice-final-review-v1.0.md` | [07-management/reviews/invoice-final-review-v1.0.md](../07-management/reviews/invoice-final-review-v1.0.md) |
| `07-management/invoice-list-review-v1.0.md` | [07-management/reviews/invoice-list-review-v1.0.md](../07-management/reviews/invoice-list-review-v1.0.md) |
| `07-management/orders-final-review-v1.0.md` | [07-management/reviews/orders-final-review-v1.0.md](../07-management/reviews/orders-final-review-v1.0.md) |
| `07-management/price-draft-integration-review.md` | [07-management/reviews/price-draft-integration-review.md](../07-management/reviews/price-draft-integration-review.md) |
| `07-management/purchase-final-review-v1.0.md` | [07-management/reviews/purchase-final-review-v1.0.md](../07-management/reviews/purchase-final-review-v1.0.md) |
| `07-management/purchase-receipt-create-draft-review.md` | [07-management/reviews/purchase-receipt-create-draft-review.md](../07-management/reviews/purchase-receipt-create-draft-review.md) |
| `07-management/purchase-receipt-final-review-v1.0.md` | [07-management/reviews/purchase-receipt-final-review-v1.0.md](../07-management/reviews/purchase-receipt-final-review-v1.0.md) |
| `07-management/purchase-receipt-list-review.md` | [07-management/reviews/purchase-receipt-list-review.md](../07-management/reviews/purchase-receipt-list-review.md) |
| `07-management/report-booking-decisions-v1.0.md` | [07-management/decisions/report-booking-decisions-v1.0.md](../07-management/decisions/report-booking-decisions-v1.0.md) |
| `07-management/report-booking-final-review-v1.0.md` | [07-management/reviews/reports/report-booking-final-review-v1.0.md](../07-management/reviews/reports/report-booking-final-review-v1.0.md) |
| `07-management/report-booking-integration-register.md` | [07-management/integrations/report-booking-integration-register.md](../07-management/integrations/report-booking-integration-register.md) |
| `07-management/report-customer-decisions-v1.0.md` | [07-management/decisions/report-customer-decisions-v1.0.md](../07-management/decisions/report-customer-decisions-v1.0.md) |
| `07-management/report-customer-final-review-v1.0.md` | [07-management/reviews/reports/report-customer-final-review-v1.0.md](../07-management/reviews/reports/report-customer-final-review-v1.0.md) |
| `07-management/report-customer-integration-register.md` | [07-management/integrations/report-customer-integration-register.md](../07-management/integrations/report-customer-integration-register.md) |
| `07-management/report-daily-decisions-v1.0.md` | [07-management/decisions/report-daily-decisions-v1.0.md](../07-management/decisions/report-daily-decisions-v1.0.md) |
| `07-management/report-daily-final-review-v1.0.md` | [07-management/reviews/reports/report-daily-final-review-v1.0.md](../07-management/reviews/reports/report-daily-final-review-v1.0.md) |
| `07-management/report-daily-integration-register.md` | [07-management/integrations/report-daily-integration-register.md](../07-management/integrations/report-daily-integration-register.md) |
| `07-management/report-employee-decisions-v1.0.md` | [07-management/decisions/report-employee-decisions-v1.0.md](../07-management/decisions/report-employee-decisions-v1.0.md) |
| `07-management/report-employee-final-review-v1.0.md` | [07-management/reviews/reports/report-employee-final-review-v1.0.md](../07-management/reviews/reports/report-employee-final-review-v1.0.md) |
| `07-management/report-employee-integration-register.md` | [07-management/integrations/report-employee-integration-register.md](../07-management/integrations/report-employee-integration-register.md) |
| `07-management/report-goods-decisions-v1.0.md` | [07-management/decisions/report-goods-decisions-v1.0.md](../07-management/decisions/report-goods-decisions-v1.0.md) |
| `07-management/report-goods-final-review-v1.0.md` | [07-management/reviews/reports/report-goods-final-review-v1.0.md](../07-management/reviews/reports/report-goods-final-review-v1.0.md) |
| `07-management/report-goods-integration-register.md` | [07-management/integrations/report-goods-integration-register.md](../07-management/integrations/report-goods-integration-register.md) |
| `07-management/report-module-final-review-v1.0.md` | [07-management/reviews/reports/report-module-final-review-v1.0.md](../07-management/reviews/reports/report-module-final-review-v1.0.md) |
| `07-management/report-sales-decisions-v1.0.md` | [07-management/decisions/report-sales-decisions-v1.0.md](../07-management/decisions/report-sales-decisions-v1.0.md) |
| `07-management/report-sales-final-review-v1.0.md` | [07-management/reviews/reports/report-sales-final-review-v1.0.md](../07-management/reviews/reports/report-sales-final-review-v1.0.md) |
| `07-management/report-sales-integration-register.md` | [07-management/integrations/report-sales-integration-register.md](../07-management/integrations/report-sales-integration-register.md) |
| `07-management/report-supplier-decisions-v1.0.md` | [07-management/decisions/report-supplier-decisions-v1.0.md](../07-management/decisions/report-supplier-decisions-v1.0.md) |
| `07-management/report-supplier-final-review-v1.0.md` | [07-management/reviews/reports/report-supplier-final-review-v1.0.md](../07-management/reviews/reports/report-supplier-final-review-v1.0.md) |
| `07-management/report-supplier-integration-register.md` | [07-management/integrations/report-supplier-integration-register.md](../07-management/integrations/report-supplier-integration-register.md) |
| `07-management/sales-return-consolidated-review-v0.2.md` | [07-management/reviews/sales-return-consolidated-review-v0.2.md](../07-management/reviews/sales-return-consolidated-review-v0.2.md) |
| `07-management/sales-return-list-review-v1.0.md` | [07-management/reviews/sales-return-list-review-v1.0.md](../07-management/reviews/sales-return-list-review-v1.0.md) |
| `07-management/settings-goods-decisions-v1.0.md` | [07-management/decisions/settings-goods-decisions-v1.0.md](../07-management/decisions/settings-goods-decisions-v1.0.md) |
| `07-management/settings-goods-final-review-v1.0.md` | [07-management/reviews/settings-goods-final-review-v1.0.md](../07-management/reviews/settings-goods-final-review-v1.0.md) |
| `07-management/settings-goods-pending-v1.0.md` | [07-management/traceability/settings-goods-pending-v1.0.md](../07-management/traceability/settings-goods-pending-v1.0.md) |
| `07-management/settings-print-merge-note-v1.0.md` | [07-management/traceability/settings-print-merge-note-v1.0.md](../07-management/traceability/settings-print-merge-note-v1.0.md) |
| `07-management/settings-source-recovery-v1.1.md` | [07-management/traceability/settings-source-recovery-v1.1.md](../07-management/traceability/settings-source-recovery-v1.1.md) |
| `07-management/shipment-final-review-v1.0.md` | [07-management/reviews/shipment-final-review-v1.0.md](../07-management/reviews/shipment-final-review-v1.0.md) |
| `07-management/stocktake-final-review.md` | [07-management/reviews/stocktake-final-review.md](../07-management/reviews/stocktake-final-review.md) |
| `07-management/supplier-decisions-dependencies.md` | [07-management/decisions/supplier-decisions-dependencies.md](../07-management/decisions/supplier-decisions-dependencies.md) |
| `07-management/supplier-final-review-v1.0.md` | [07-management/reviews/supplier-final-review-v1.0.md](../07-management/reviews/supplier-final-review-v1.0.md) |
| `08-system-review/Mya_System_Final_Review_v1.1.md` | [08-system-review/reviews/Mya_System_Final_Review_v1.1.md](../08-system-review/reviews/Mya_System_Final_Review_v1.1.md) |
| `08-system-review/Settings_Exact_Recovery_v1.3.md` | [08-system-review/recovery/Settings_Exact_Recovery_v1.3.md](../08-system-review/recovery/Settings_Exact_Recovery_v1.3.md) |
| `08-system-review/Settings_Reference_Recovery_v1.2.md` | [08-system-review/recovery/Settings_Reference_Recovery_v1.2.md](../08-system-review/recovery/Settings_Reference_Recovery_v1.2.md) |
| `08-system-review/System_Consolidation_Report_v1.1.md` | [08-system-review/reviews/System_Consolidation_Report_v1.1.md](../08-system-review/reviews/System_Consolidation_Report_v1.1.md) |
| `08-system-review/System_Cross_Module_Review_v1.0.md` | [08-system-review/reviews/System_Cross_Module_Review_v1.0.md](../08-system-review/reviews/System_Cross_Module_Review_v1.0.md) |
| `08-system-review/System_Current_Source_Manifest_v1.1.md` | [08-system-review/traceability/System_Current_Source_Manifest_v1.1.md](../08-system-review/traceability/System_Current_Source_Manifest_v1.1.md) |
| `08-system-review/System_Decision_Reconciliation_v1.4.md` | [08-system-review/reviews/System_Decision_Reconciliation_v1.4.md](../08-system-review/reviews/System_Decision_Reconciliation_v1.4.md) |
| `08-system-review/System_Pending_Register_v1.0.md` | [08-system-review/pending/System_Pending_Register_v1.0.md](../08-system-review/pending/System_Pending_Register_v1.0.md) |
| `08-system-review/System_Pending_Triage_v1.1.md` | [08-system-review/pending/System_Pending_Triage_v1.1.md](../08-system-review/pending/System_Pending_Triage_v1.1.md) |

</details>

# Integration Register — Báo cáo khách hàng

Nguồn: REPORT-002/004 (giao dịch), BR-REV (thực thu), Hóa đơn/Trả hàng, Customer/Debt Ledger, Cashbook, Product/Inventory, Employee/RBAC và Viewer/Chart chung. Đã đối chiếu cơ sở giao dịch với SCR-REPORT-004: nhất quán; RET-002 vẫn Draft, không đóng dependency cũ.

| ID | Pending / điều kiện đóng |
|---|---|
| DEP-RCUST-001 | UI ba mục, dropdown, hover, drilldown, export mẫu REM-050–064; không kích hoạt chưa chốt. |
| DEP-RCUST-002 | Sự kiện bán/trả hợp lệ, cutoff ngày, cancellation/as-of, đối chiếu BR-RSALES/RGOODS và BR-REV thực thu; không đổi basis nguồn. |
| DEP-RCUST-003 | Snapshot giảm giá, phân bổ/rounding, phí thu hộ, đổi hàng và RET-002 Draft; không đóng posting gate. |
| DEP-RCUST-004 | Customer ID, Khách lẻ, liên kết/merge lịch sử, PII và quyền hồ sơ; không tự sửa nguồn. |
| DEP-RCUST-005 | Cost lịch sử, hoàn nhập hợp lệ, cost thiếu/âm, thời điểm cost posting khác sale; giữ Inventory gate. |
| DEP-RCUST-006 | Customer Debt Ledger, Cashbook, invoice allocations, cọc/credit, adjustment/reversal và kỳ chốt; không đếm trùng. |
| DEP-RCUST-007 | SKU, đơn vị và factor lịch sử, quy đổi không tương thích, đối soát theo khách. |
| DEP-RCUST-008 | Ma trận quyền/field-level, audit, snapshot, API, hiệu năng, export mẫu, accessibility và nghiệm thu thật. |

[REPORT-002](../../02-screen-specs/bao-cao/ban-hang/SCR-REPORT-002.md) · [REPORT-004](../../02-screen-specs/bao-cao/hang-hoa/SCR-REPORT-004.md) · [Khách hàng](../../02-screen-specs/khach-hang/SCR-CUS-001.md) · [Sổ quỹ](../../02-screen-specs/so-quy/SCR-CASH-001.md)

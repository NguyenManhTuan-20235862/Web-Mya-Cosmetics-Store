# Integration Register — Báo cáo đặt hàng

Không sửa hợp đồng nguồn. Các gate cũ giữ nguyên.

| Nguồn | Hợp đồng đọc |
|---|---|
| BR-BOOK / BOOK-001/002/003 | Phiếu đã lưu, ID dòng, trạng thái, ngày đặt, dự kiến giao nullable, người nhận đặt, khách, SL đặt ban đầu và giá snapshot; invoice link chỉ tra cứu. |
| Product / Inventory | Product ID, SKU ID, đơn vị bán, factor lịch sử, nhóm cha/con; không đọc tồn làm SL đặt, không ghi kho. |
| Customer | ID, tên, mã, số điện thoại, Khách lẻ; không nhóm khách. |
| Employee | ID người nhận đặt, snapshot tên, inactive lịch sử, phạm vi quyền. |
| Invoice / Revenue / Cashbook | Tách order-only khỏi doanh thu và cash; không nhân dòng do conversion hay payment. |
| Common Date / Viewer / Chart / Export | Cùng snapshot, date basis, quyền và định dạng; chart không export riêng. |

| ID | Pending / điều kiện đóng |
|---|---|
| DEP-RBOOK-001 | Dropdown mối quan tâm và Loại hàng; giữ chưa kích hoạt. |
| DEP-RBOOK-002 | Nguồn canonical trạng thái, lịch sử hủy/chỉnh sửa as-of, snapshot SL đặt sau xử lý; mapping theo BOOK, không tự định nghĩa lifecycle. |
| DEP-RBOOK-003 | Mapping ngày dự kiến giao, biên thời gian/validation, snapshot vùng giờ; không nhầm thời gian giao thực tế. |
| DEP-RBOOK-004 | Product/variant/unit mapping lịch sử, factor và quy tắc so sánh Top10 khác đơn vị; không giả quy đổi. |
| DEP-RBOOK-005 | Nhóm đại diện nếu đa nhóm, nhóm đổi theo thời gian, quy tắc lọc vs phân nhóm; không nhân tiền/SL; chưa chốt cách chọn. |
| DEP-RBOOK-006 | Price net line, rounding, giá thiếu; quy tắc sửa giá/SL lịch sử và conversion từng phần/gộp phiếu còn mở. |
| DEP-RBOOK-007 | Drill-down thật, layout file mẫu, snapshot/export audit, RBAC chi tiết, API, performance/accessibility. |
| DEP-RBOOK-008 | 11 ảnh thiếu REM-REPORT-023–033; technical design/kiểm thử thật. |

- [booking-rules](../../04-business-rules/booking-rules.md)
- [SCR-ORD-BOOK-001](../../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md)
- [SCR-ORD-BOOK-002](../../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-002.md)
- [SCR-ORD-BOOK-003](../../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md)
- [inventory-rules](../../04-business-rules/inventory-rules.md)
- [customer-rules](../../04-business-rules/customer-rules.md)
- [employee-rules](../../04-business-rules/employee-rules.md)
- [revenue-rules](../../04-business-rules/revenue-rules.md)
- [cashbook-rules](../../04-business-rules/cashbook-rules.md)
- [FT-COMMON-005-report-viewer](../../03-feature-specs/common/FT-COMMON-005-report-viewer.md)
- [FT-COMMON-006-report-chart](../../03-feature-specs/common/FT-COMMON-006-report-chart.md)
- [reference-notes](../../01-reference-analysis/bao-cao/dat-hang/reference-notes.md)

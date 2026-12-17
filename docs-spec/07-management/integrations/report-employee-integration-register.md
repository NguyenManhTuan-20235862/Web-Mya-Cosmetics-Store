# Integration register — Báo cáo nhân viên

- BR-RSALES-003/005/007/008/009/010/011 và RSALES-D028, D073–082: báo cáo bán hàng hỗ trợ hai basis, mặc định ngày thanh toán; attribution người bán gốc, khác collector/receiver; lợi nhuận cùng basis với cost. Báo cáo nhân viên dùng ngày giao dịch mặc định để khớp báo cáo hàng hóa/khách hàng theo REMP-D017 đã xác nhận.
- BR-RGOODS-001/003/004/005/006/009: phân bổ giảm giá, số lượng và doanh thu ròng, snapshot cost; thiếu cost không giả 0.
- BR-RCUST-005/006/007: basis giao dịch, tách phí ship thu hộ và hàng đổi, LN gộp.
- BR-EMP-008/009/011–014 và FT-COMMON-004: ID bất biến, snapshot, inactive historical, quyền; actor khác assignee.
- BR-REV: thực thu, COD, cọc, thu nợ và refund khác basis; không thay mốc ghi nhận hiện hành.
- Không mở các dependency nghiệp vụ tồn kho/trả hàng đang Pending.

| Dependency | Điều kiện cần đóng |
|---|---|
| DEP-REMP-001 | Sự kiện bán/trả, cutoff và cancellation as-of theo DEP-RSALES-002/DEP-REPORT; không đồng nhất cash. |
| DEP-REMP-002 | Seller snapshot, thiếu ID, reassign và liên kết return với seller gốc; DEP-RSALES-006. |
| DEP-REMP-003 | Cost lịch sử, timing xuất/hoàn nhập, cost âm/thiếu; DEP-RSALES-003 và kho. |
| DEP-REMP-004 | Giảm giá phân bổ, rounding, factor đơn vị, hàng đổi và RET-002; không đóng gate nguồn. |
| DEP-REMP-005 | RBAC chi tiết scope, quyền trường và export, lịch sử nhân viên; DEP-EMP và DEP-RSALES-007. |
| DEP-REMP-006 | Report Viewer, file mẫu, UI còn thiếu, snapshot API, hiệu năng và kiểm thử thật. |

Tất cả 6 dependency Pending. [Spec](../../02-screen-specs/bao-cao/nhan-vien/SCR-REPORT-007.md). Không thay thế BR-REV hoặc đóng RET-002; chart, bảng và file cùng basis/scope.

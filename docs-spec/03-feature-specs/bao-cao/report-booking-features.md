# Features — Báo cáo đặt hàng

| ID | Feature | RBOOK-D | Hợp đồng |
|---|---|---|---|
| FT-REPORT-020 | Scope, navigation và view | 001–010 | Mở Biểu đồ/Hàng hóa; chuyển view, giữ lọc chung; sidebar đóng/mở; loại chức năng ngoài scope. |
| FT-REPORT-021 | Hai khoảng thời gian | 011–021 | Ngày đặt mặc định tuần, ngày giao dự kiến mặc định toàn thời gian, AND; null và tương lai đúng hợp đồng. |
| FT-REPORT-022 | Bộ lọc và tập dữ liệu | 022–032 | Trạng thái canonical, khách/SKU/nhóm/nhân viên; lọc ở dòng, Loại hàng Pending. |
| FT-REPORT-023 | Gộp Product và đơn vị | 033–039 | Theo ID, quy đổi lịch sử nếu hợp lệ, tách đơn vị không tương thích. |
| FT-REPORT-024 | Gộp nhóm hàng | 040–045 | Chỉ báo cáo, kết hợp gộp Product, không trùng; nhóm đại diện Pending. |
| FT-REPORT-025 | Top 10 | 046–055 | Thanh ngang giảm dần, mã tie-break, tooltip, không giả số liệu; mixed units Pending. |
| FT-REPORT-026 | Report Viewer và drill-down | 056–069 | Tổng toàn tập, chi tiết phiếu, liên kết có quyền, dọc/ngang. |
| FT-REPORT-027 | Hợp đồng giá trị và số lượng | 070–086 | Phiếu đã lưu, draft hợp lệ, completed giữ số đặt, hủy riêng; giá snapshot net dòng, không giảm cấp phiếu, không mutation. |
| FT-REPORT-028 | Xuất và snapshot | 087–093 | Chỉ Report, PDF/Excel/In, toàn bộ chi tiết cùng snapshot, không tạo chứng từ. |
| FT-REPORT-029 | RBAC, audit, lỗi | 094–100 | Kiểm quyền server trước tổng hợp, audit xuất nhạy cảm, chống trùng, N/A khác 0. |

[SCR-REPORT-003](../../02-screen-specs/bao-cao/dat-hang/SCR-REPORT-003.md) · [report-booking-decisions-v1.0](../../07-management/decisions/report-booking-decisions-v1.0.md) · [report-booking-ac-tc](../../06-testing/bao-cao/report-booking-ac-tc.md)

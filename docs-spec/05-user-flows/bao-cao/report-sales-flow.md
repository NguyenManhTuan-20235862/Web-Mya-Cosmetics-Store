# User flows — SCR-REPORT-002

| Flow | Tiền điều kiện | Thao tác | Kết quả / ngoại lệ |
|---|---|---|---|
| UF-RSALES-001 Mở màn | Có quyền xem | Báo cáo → Bán hàng | Chart / Thời gian / Tuần này; nếu không quyền Forbidden |
| UF-RSALES-002 Lọc | Có quyền mode | Chọn kỳ, phương thức, basis áp dụng | Validate, query mới, loading → success/empty/error; Bảng giá không tham gia |
| UF-RSALES-003 Đổi mode | Snapshot hợp lệ | Chart → Report → Chart | Cùng dữ liệu và filter; chỉ Report có xuất; orientation không đổi số |
| UF-RSALES-004 Drill-down | Report Thời gian | Mở + hai nhóm; chọn mã | Tổng chi tiết khớp; link nguồn có quyền; đóng từng nhóm |
| UF-RSALES-005 Lợi nhuận | Có quyền revenue/cost/profit | Chọn Lợi nhuận | Cơ sở giao dịch, matched cost; thiếu nguồn cảnh báo và N/A |
| UF-RSALES-006 Giảm giá | Có quyền | Chọn Giảm giá HĐ | Theo ngày bán, tách giảm dòng/đơn, không chiết khấu thanh toán |
| UF-RSALES-007 Trả hàng | Có quyền | Chọn Trả hàng | Giá trị, phí, thực hoàn riêng; gate hàng đổi không tự mở |
| UF-RSALES-008 Nhân viên | Có scope | Chọn Nhân viên | Nhóm seller ID, thu nợ người khác không đổi seller; không rò scope |
| UF-RSALES-009 Xuất/in | Report + đủ quyền | Xuất tất cả/PDF/Excel/In | Snapshot nhất quán, đủ chi tiết; kiểm quyền lại; audit export nhạy cảm; hủy in không ghi nguồn |
| UF-RSALES-010 Làm mới | Có quyền | Refresh | Snapshot mới; nếu lỗi không gắn nhãn sai; không sửa nghiệp vụ |

Chi tiết UI bốn mode chưa có ảnh; không khẳng định KiotViet có cùng flow. [Spec](../../02-screen-specs/bao-cao/ban-hang/SCR-REPORT-002.md).

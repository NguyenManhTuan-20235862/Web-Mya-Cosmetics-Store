# Luồng Quản lý giao hàng
## FL-DEL-01 Thống kê
Vào trang → 7 ngày → lấy snapshot thống kê và cảnh báo tồn đọng riêng → render KPI/bảng/donut → đổi ngày hoặc metric → cập nhật cùng nguồn; lỗi tải giữ timestamp cũ và báo lỗi. Click thẻ → SHIP theo điều kiện tồn đọng (không giới hạn date); click donut → DEL-002 đúng date/trạng thái; Xem chi tiết → Tất cả; quay lại giữ lọc.
## FL-DEL-02 Chi tiết
Nhận date/status → kiểm tra quyền → tải rows và hàng tổng → phân trang/đổi tab → export toàn bộ kết quả đủ quyền → Xem vận đơn điều hướng SHIP. Không có ghi dữ liệu nghiệp vụ.
## FL-DEL-03 Bàn giao và giao
Ghi hóa đơn giao hàng → tự sinh vận đơn Chờ xử lý → Đang lấy hàng → xác nhận bàn giao thực tế (Đã lấy hàng + ghi xuất kho một lần, lưu lịch sử) → Đang giao hàng → Giao thành công và hóa đơn Hoàn thành, hoặc thất bại có lý do → Chờ giao lại → Đang giao hàng; không ghi kho lần hai. Chờ lấy lại → Đang lấy hàng trước bàn giao.
## FL-DEL-04 Chuyển hoàn
Giao thất bại → Chờ chuyển hoàn → Đang chuyển hoàn → nếu thất bại chuyển hoàn lại → thực nhận đủ điều kiện → Đã chuyển hoàn; nhập lượng hợp lệ theo cost nguồn, hóa đơn Không giao được; không tự hoàn tiền. Hủy trước xuất chỉ xem xét, không bật khi thiếu guard/tài chính.
## FL-DEL-05 COD
Xác định nghĩa vụ → phân biệt trả trước → xác nhận khoản thực thu từng lần → cập nhật COD còn thu và chứng từ hợp lệ đúng một lần → doanh thu đủ điều kiện. Giao thành công không tạo phiếu thu; bàn giao/đối soát còn Pending Sổ quỹ. Không tự hoàn phí/COD khi chuyển hoàn.
[BR-DEL](../../../04-business-rules/delivery-rules.md)

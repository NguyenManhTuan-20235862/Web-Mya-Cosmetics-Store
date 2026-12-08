# Luồng sử dụng — Báo cáo đặt hàng

## F1 — Mở và lọc
1. Người dùng có quyền vào Báo cáo → Đặt hàng; mặc định Biểu đồ, Hàng hóa, Tuần này, giao Toàn thời gian, không gộp; trạng thái mặc định loại hủy.
2. Thay bộ lọc: xác thực khoảng ngày và phạm vi nhân viên/khách/SKU/nhóm; Backend kiểm quyền trước lấy dữ liệu. OR trong trường nhiều chọn (kế thừa), AND giữa nhóm; hai ngày độc lập. Không bật Loại hàng hoặc mối quan tâm chưa xác minh.
3. Chuẩn hóa dữ liệu ở cấp dòng đặt, loại bản chưa lưu, phân tách hủy và hợp lệ. Nhóm, tính tiền và lượng có đơn vị; render Loading → kết quả/Empty/Error/Forbidden. Không ghi chứng từ.

## F2 — Gộp và chuyển view
1. Bật gộp cùng loại: ID Product, factor hợp lệ; nếu không tương thích giữ các đơn vị riêng. Bật gộp nhóm chỉ ở Báo cáo, nhóm đại diện chờ hợp đồng; không đếm nhiều lần.
2. Chuyển Báo cáo: giữ điều kiện chung; mở toàn bộ bảng thay Top10, hướng dọc/ngang; checkbox gộp nhóm không tác động biểu đồ. Giữ lựa chọn nhóm riêng trong phiên là đề xuất triển khai, không phải hành vi KiotViet đã kiểm chứng.
3. Mở dấu +: hiển thị các dòng nguồn, có thể mở nhiều; mã hàng/phiếu mở đích theo quyền. Không sửa nguồn ngay trong viewer.

## F3 — Xuất và in
1. Chỉ ở Report, kiểm quyền; lấy snapshot đã tạo cùng điều kiện, dữ liệu chi tiết toàn tập, không chỉ trang đang xem.
2. PDF/Excel/In; tiền và lượng Excel kiểu số, đơn vị riêng. Nếu lỗi hoặc thiếu quyền, không trả file sai hoặc lộ dữ liệu; audit theo hợp đồng và chống yêu cầu trùng.
3. In/hủy hộp thoại in chỉ ảnh hưởng việc in; không tạo hoặc thay đổi phiếu đặt. Định dạng và retry kỹ thuật Pending.

## F4 — Ngoại lệ
Ngày giao null lọc toàn thời gian được bao gồm; ngày giao tương lai được phép. Hủy xem riêng không cộng nhu cầu. Hóa đơn phát sinh không được cộng lại. Missing cost/price/factor/category không suy đoán; dữ liệu chưa biết hiển thị N/A, không mặc định 0. Nếu quyền thay đổi, kiểm lại trước export/drill-down.

[SCR-REPORT-003](../../02-screen-specs/bao-cao/dat-hang/SCR-REPORT-003.md) · [report-booking-ac-tc](../../06-testing/bao-cao/report-booking-ac-tc.md)

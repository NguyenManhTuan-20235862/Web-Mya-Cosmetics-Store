# Chặng 89 · Sửa và xử lý Phiếu đặt

**Chủ shop đã nghiệm thu ngày 20/12/2026.** Xem [tổng hợp chặng 87–92](stage-92-booking-pos-handoff.md).

Phiếu thủ công ở trạng thái nháp/mở có thể sửa số lượng các SKU hiện có và ghi chú. Sửa không cập nhật giá, đơn vị, khách/địa chỉ đã chụp hay tồn kho. Admin hoặc người tạo có quyền sửa thực hiện qua API; đơn website và phiếu đã hủy/hoàn thành không được sửa.

Mỗi lần lưu có phiên bản kỳ vọng và mã gửi; chạy đồng thời chỉ một phiên bản được lưu. Gửi lại đúng mã và nội dung trả kết quả đã lưu, không thêm audit. Mở và hủy tăng phiên bản. Giữ giới hạn nhỏ của bản thử: chưa đổi khách, thay danh mục dòng, chiết khấu, xử lý từng phần hoặc giao hàng.

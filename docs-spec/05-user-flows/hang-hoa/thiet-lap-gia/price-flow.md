# Luồng Thiết lập giá — v1.0

Nguồn chuẩn: [SCR-PRICE-001](../../../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md) mục 6, 12.

1. **Xem/lọc:** tải dữ liệu và tổng; tìm kiếm, nhóm, tồn, so sánh, chọn nhiều bảng. Mỗi bảng được chọn có cột riêng; giá chỉ hiện ở membership. Đổi lọc đưa trang về trang hợp lệ. Empty phân biệt không có hàng và không có kết quả.
2. **Sửa một giá:** input giá hợp lệ → Enter hoặc blur → lưu giá và audit; sửa bảng chung đồng bộ giá Product. Nếu lỗi, giữ giá cũ, thông báo và cho thử lại. Esc/hủy đang Pending.
3. **Đặt giá theo công thức:** chọn nguồn, phép tính, VND/%, xem preview → xác nhận. Bulk phải hiển thị số lượng đích thực trước ghi; D45–46: toàn bộ kết quả lọc thuộc bảng đích trên mọi trang, kiểm tra tất cả trước ghi; lỗi thì không cập nhật giá nào. Chi tiết retry/concurrency chờ thiết kế kỹ thuật.
4. **Tạo bảng:** nhập tên/lịch/trạng thái/phạm vi/chế độ thu ngân; chọn công thức hoặc để trống; kiểm tra trùng tên, thời gian, nguồn → lưu. D43–44: lưu bảng rỗng, công thức nếu có chỉ là cấu hình khởi tạo khi thêm hàng.
5. **Thêm membership:** nhấn + tại SKU thiếu trong bảng phụ → chọn một hoặc tất cả còn lại → xác nhận số lượng và bảng đích → ghi membership và giá khởi tạo theo D41–42. Không coi 242 là số cố định.
6. **Bán hàng:** thu ngân chọn một bảng hợp lệ, mặc định chung; áp dụng giới hạn/cảnh báo hàng ngoài bảng; hóa đơn hoàn tất giữ giá cũ.



## CUS-D02–04
Tạo/sửa bảng giá không nhập nhóm khách; chỉ giữ điều kiện người tạo, thời gian, trạng thái. Giá lịch sử không đổi.

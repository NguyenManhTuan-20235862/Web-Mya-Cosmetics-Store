# User flows Trả hàng nhập

1. Danh sách → tìm/lọc → chọn dòng hoặc xem inline → xuất theo selection/tập lọc.
2. + Trả hàng nhập → chọn phiếu RECEIVED → kiểm nguồn → mở form khóa NCC; từ Nhập hàng bỏ qua bước chọn nếu ID hợp lệ.
3. F3 tìm dòng nguồn → thêm/sửa lượng → xem lượng còn trả, R/O/F → lưu tạm (không side effect) hoặc hoàn thành.
4. Hoàn thành → xác nhận → server recheck nguồn, lượng, tồn, quyền, nợ, tiền đã nhận → transaction atomic → RETURNED → tự in nếu bật. Lỗi hoặc tiền chưa đủ → giữ draft; timeout kiểm trạng thái trước retry.
5. DRAFT → Hủy → xác nhận → CANCELLED; RETURNED hủy bị khóa. Sao chép → bản nháp mới kiểm lại nguồn, không sao chép tài chính.
6. Import → tải mẫu → preview validate → có lỗi không apply, hợp lệ đưa vào form; không post. Rời form dirty → xác nhận.

Chi tiết: [Danh sách](../../../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-001.md) · [Lập phiếu](../../../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md).

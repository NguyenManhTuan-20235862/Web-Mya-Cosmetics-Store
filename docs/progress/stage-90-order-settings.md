# Chặng 90 · Thiết lập Đơn hàng và quyền

**Chủ shop đã nghiệm thu ngày 20/12/2026.** Xem [tổng hợp chặng 87–92](stage-92-booking-pos-handoff.md).

- Trang Thiết lập Đơn hàng chỉ Admin, chỉ đọc nội dung có nguồn và quyết định xác nhận: phiếu đặt không giữ/trừ tồn, hóa đơn không xuất âm, trả hàng theo lượng mua chưa trả thay vì số ngày, thời gian ghi nhận không hồi tố.
- Không có nút bật bán âm, không mở in báo giá hoặc thu khác (ADR 0015). Không tạo cấu hình hay API ghi giả.
- Ma trận quyền chỉ hiện nhóm Phiếu đặt với API local/thử. Nhân viên mặc định không có quyền; muốn xem cần cả quyền hàng hóa và giá bán. Có quyền xem phiếu người khác không đồng nghĩa được sửa hoặc hủy phiếu đó. Không cấp quyền ghi xử lý tài chính cho nhân viên.
- BE-34 giữ mở cho các quy tắc xác nhận giao dịch chưa triển khai; không thay đổi lịch sử kho, tiền hoặc công nợ.

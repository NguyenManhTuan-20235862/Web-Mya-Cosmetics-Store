# Review danh sách Đặt hàng v1.0 giới hạn

- 10 ảnh, 63/63 quyết định, 9 nhóm chức năng, 12 BR, 30 cặp AC/TC. Chưa chạy ứng dụng.
- Scope chỉ BOOK-001; BOOK-002/003 chưa có ảnh. Giữ hai tab Thông tin/Lịch sử thanh toán của Đặt hàng. Không tái mở hai tab tài chính của Hóa đơn.
- 25 cột tham chiếu, loại 2, còn 23, 7 mặc định. Không giả danh mục trạng thái đầy đủ hay ý nghĩa x/y.
- Xác nhận không trừ tồn, không giữ hàng, không biến động giá vốn/thẻ kho. Sửa quy tắc INV2-D94 và AC-INV2-35 (tồn 92/đặt 12 → có thể bán 92); D93 nhu cầu riêng vẫn thiếu nguồn. Các hợp đồng kho và tiền cọc có ghi chú liên module.
- Tiền cọc chỉ ghi tài chính khi thực nhận, chưa doanh thu từ phiếu đặt; phân bổ vào hóa đơn theo BR-REV, không tạo thu trùng. Hoàn tiền, xử lý, gộp/hủy/kết thúc, phân bổ và Sổ quỹ chưa chốt.
- Pending trạng thái, nguồn ngày giao, số ngày chờ, x/y, mẫu, quyền, tích hợp/kiểm thử; chưa production-ready.

[Spec](../../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md) · [BR](../../04-business-rules/booking-rules.md) · [AC/TC](../../06-testing/don-hang/dat-hang/booking-ac-tc.md).

# Final Review Đặt hàng — v1.0 giới hạn

03/12/2026 · 15 ảnh, 115/115 quyết định xác nhận (gồm quyết định hoãn), 3 màn hình. Đây là rà soát tài liệu, không phải nghiệm thu ứng dụng.

| Màn | Phạm vi | Trạng thái |
|---|---|---|
| BOOK-001 | Danh sách, inline hai tab; 10 ảnh, 63 quyết định | v1.0.1, cập nhật tham chiếu và nghĩa vụ/còn phải trả |
| BOOK-002 | Tạo phiếu, nhận trước; ảnh 1, D64–92 (29 quyết định) | v1.0 giới hạn |
| BOOK-003 | Xử lý và chuyển hóa đơn, in; ảnh 2–5, D93–115 (23 quyết định) | v1.0 giới hạn |

## Kiểm tra hợp đồng
- Kho: mọi thao tác trên phiếu đặt trung lập tồn kho, giá vốn, giá trị tồn, thẻ kho; không giữ hàng; nhu cầu khách đặt riêng và không giảm Có thể bán. Hóa đơn trực tiếp đủ điều kiện mới phát sinh kho; giao hàng còn mở.
- Giá: snapshot, không tái giá lịch sử, giảm giá dùng hợp đồng Hóa đơn; chưa bật điều chỉnh phần đã xử lý.
- Tiền: V/P/R tách riêng, tiền mặt đưa/giữ/thừa phân biệt, phiếu thu chỉ thực nhận, phân bổ cọc không tạo thu trùng, khách lẻ hóa đơn phải trả đủ nếu không có hồ sơ công nợ. Ví dụ 337.000 − 33.700 = 303.300; trả trước đủ → thu thêm 0; Print/Cancel không đổi chứng từ.
- Trạng thái: Phiếu tạm có thể trả đủ; bán tại shop xử lý đủ → Hoàn thành. Giao hàng và toàn bộ vòng đời chưa chốt.
- Phạm vi: không Kênh bán/Đối tác giao hàng ở Đặt hàng; giữ tab Lịch sử thanh toán Đặt hàng, không tái mở hai tab lịch sử Hóa đơn. Ba mode được xác nhận, ảnh mới chỉ thể hiện Bán nhanh.
- Chống gửi trùng và ghi nhất quán là yêu cầu, chưa nghiệm thu thiết kế/kỹ thuật. Không tự chốt nghĩa x/y, nguồn Tổng KH đặt, chuyển khoản dư, partial, refund, gộp/kết thúc/hủy, phí/COD, cutoff và nghiệm thu cọc qua kỳ, Sổ quỹ/RBAC.

## Điều kiện tiếp theo
Hoàn thiện Trả hàng, Vận đơn, Quản lý giao hàng, Sổ quỹ và RBAC; đóng các dependency trước production. Test Cases mới là kịch bản đặc tả, không phải kết quả chạy. Không chỉnh mã nguồn hoặc thư mục ổ D.

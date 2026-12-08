# Flow — Hóa đơn

1. Mở trang → tải bộ lọc mặc định và cột theo quyền → danh sách/hàng tổng/empty/error.
2. Đổi tìm kiếm/lọc → commit điều kiện → reset trang/selection → hiển thị kết quả. Đổi trang giữ lựa chọn.
3. Mở một dòng → tab Thông tin → chọn Thông tin hoặc Lịch sử giao hàng theo quyền → xem lịch sử giao hàng hoặc mở link liên module; trạng thái lỗi không phá danh sách.
4. Chọn checkbox → điểm mở xuất được xác nhận sau → validate quyền và tập đích → file hoặc thông báo; không ghi nghiệp vụ.
5. Mở thao tác Hủy/Sửa/Lưu/Trả/Sao chép/QR: chỉ cho thực thi khi module nguồn có hợp đồng và quyền; không tự mở hành vi chưa chốt.


[Nguồn chuẩn](../../../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md).

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).

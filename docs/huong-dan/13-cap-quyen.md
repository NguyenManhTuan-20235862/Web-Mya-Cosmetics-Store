# Cấp và thu hồi quyền Staff (Admin)

![Phân quyền tài khoản Staff mẫu](anh/13-cap-quyen.png)

1. Vào **Thiết lập → Người dùng / Quản lý người dùng**, tìm Staff liên kết hồ sơ nhân viên.
2. Mở chi tiết, **Phân quyền**. Chỉ cấp quyền theo công việc: xem/tạo hàng, phiếu đặt, POS, kiểm kho…; đọc và ghi riêng.
3. Kiểm, bấm **Lưu quyền**. Staff mặc định không có quyền trừ grant đã cấp, không chia sẻ tài khoản Admin.
4. Yêu cầu nhân viên thử màn được cấp/thu hồi. Nếu 403, đọc lại quyền; không dùng URL để vượt quyền.
5. Nếu thay đổi đồng thời, **Tải lại quyền**, xem bản mới rồi sửa.

**Kiểm tra:** mở đúng màn/thao tác được cấp, ngoài quyền bị từ chối. Tài chính và COD vẫn Admin. Nhóm **Giao hàng và trả hàng** có sáu quyền, mặc định tắt. Người giao hàng cần cả quyền **Xem và tìm theo thông tin liên hệ** của nhóm Khách hàng vì vận đơn có điện thoại, địa chỉ người nhận. Nút **Thêm khách** ở Bán hàng và Đặt hàng cần quyền **Tạo hồ sơ khách hàng**.

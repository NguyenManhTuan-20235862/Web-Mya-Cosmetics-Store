> **Ghi chú v1.3:** Đây là bản phục hồi v1.2 được giữ lại làm lịch sử. Đã bổ sung tóm lược theo số câu tại [Quản lý người dùng](quan-ly-nguoi-dung-numbered-summary-v1.3.md). Các mô tả thiếu nguồn dưới đây phản ánh trạng thái v1.2.

> **Lịch sử:** thay bằng [SCR-SETTINGS-USER-001](../../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md) v1.8 có đủ văn bản từng câu. Không dùng bản phục hồi này thay spec hiện hành.

# Thiết lập → Quản lý người dùng — phục hồi tham chiếu

**Trạng thái:** REFERENCE ONLY; APPROVAL RECORDED; ORIGINAL DECISION TEXT MISSING.

**Nguồn:** nhóm ảnh do chủ dự án gửi trong cuộc trò chuyện; xác nhận **90 đề xuất**; điều kiện nguyên văn: “Các ảnh và chức năng còn thiếu để Pending.” Không có văn bản từng đề xuất, không coi các công tắc trong ảnh là thiết lập của Mya.

## 1. OBSERVED — giao diện tham chiếu

- Ảnh đầu: hai tab Tài khoản người dùng/Quản lý vai trò; danh sách có nút Lọc, Tạo tài khoản, tùy chọn cột. Cột mặc định tên hiển thị, tên đăng nhập, điện thoại, vai trò, trạng thái. Cột tùy chọn sinh nhật, email, địa chỉ, khu vực, phường/xã, ghi chú.
- Bộ lọc: từ khóa tên hiển thị/tên đăng nhập, vai trò, trạng thái Tất cả/Đang hoạt động/Ngừng hoạt động, Đặt lại/Đóng. Danh sách vai trò tham chiếu quản trị chi nhánh, kho, thu ngân.
- Tạo tài khoản: tên hiển thị, điện thoại, email, tên đăng nhập, mật khẩu và xác nhận, vai trò, hai checkbox xem thông tin chung và xem/chỉnh sửa giao dịch + báo cáo cuối ngày của người khác; thông tin khác và ghi chú có thể thu gọn.
- Modal Thời gian truy cập: toàn thời gian hoặc khung giờ cố định theo từng thứ trong tuần; Hủy/Lưu.
- Quản lý vai trò: tên, mô tả, số/tên tài khoản, thao tác sửa/sao chép, tạo vai trò. Form sửa/tạo có tên, mô tả, nhóm quyền dạng accordion/checkbox ba trạng thái và mục lục, Lưu/Bỏ qua; sửa có Xóa vai trò.
- Các nhóm quan sát: Tổng quan, Hàng hóa/Kho, Mua hàng, Đơn hàng/Giao hàng, Khách hàng, Sổ quỹ, Báo cáo, Nhân viên, Thuế & Kế toán, Thiết lập. Ảnh chưa mở các quyền con; nhóm ngoài scope không suy ra được cấp quyền.

## 2. CONFIRMED — quy tắc đã có nguồn độc lập

- Nhân viên chỉ cần thông tin cơ bản, tài khoản, tên/selector trong giao dịch và bộ lọc; không tính lương/chấm công.
- Chủ shop sử dụng thiết lập; SFB-09 Admin/Staff, quyền chi tiết và tách quyền dữ liệu tài chính. Không cấp quyền chỉ dựa trên ảnh vai trò KiotViet.
- Chỉ một chi nhánh; không nhóm khách, đối tác vận chuyển, kênh bán, báo cáo tài chính hoặc thuế/kế toán.

## 3. PENDING / SOURCE MISSING — điểm cần đối chiếu

Các điểm dưới đây là phạm vi chưa thể xác minh trong nguồn phục hồi, không khẳng định trùng với mã Pending gốc; trạng thái Pending cũ vẫn giữ.

- Ma trận quyền con và role mẫu, quy tắc chọn nhiều vai trò hay một, liên kết nhân viên/tài khoản, chi tiết sửa/ngừng/xóa/reset mật khẩu, khung giờ, revoke session và quyền export; không kích hoạt khi chưa có contract.
- Nguyên văn 90 đề xuất.

## 4. Liên kết baseline hiện hành

- [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md)
- [Cross-module contracts v1.1](../../../08-system-review/System_Cross_Module_Contracts_v1.1.md)
- [SCR-EMP-001.md](../../../02-screen-specs/nhan-vien/SCR-EMP-001.md)
- [employee-rules.md](../../../04-business-rules/employee-rules.md)
- [employee-permission-catalog-v0.1.md](../../../07-management/employee-permission-catalog-v0.1.md)

**Không có AC/TC mới, không xác nhận triển khai.** Khi có bản gốc, nhập nội dung nguyên vẹn, đối chiếu từng quyết định và trạng thái, cập nhật chỉ mục ưu tiên, giữ lại tài liệu này như bằng chứng quan sát.

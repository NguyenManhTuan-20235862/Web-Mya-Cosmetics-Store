> **Ghi chú v1.3:** Đây là bản phục hồi v1.2 được giữ lại làm lịch sử. Đã trích đủ nguyên văn quyết định tại [Bảo mật](../../../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md). Các mô tả thiếu nguồn dưới đây phản ánh trạng thái v1.2.

# Thiết lập → Bảo mật — phục hồi tham chiếu

**Trạng thái:** REFERENCE ONLY; APPROVAL RECORDED; ORIGINAL DECISION TEXT MISSING.

**Nguồn:** nhóm ảnh do chủ dự án gửi trong cuộc trò chuyện; xác nhận **70 đề xuất**; điều kiện nguyên văn: “Các ảnh và chức năng còn thiếu để Pending.” Không có văn bản từng đề xuất, không coi các công tắc trong ảnh là thiết lập của Mya.

## 1. OBSERVED — giao diện tham chiếu

- Ảnh 1: hai công tắc tắt trong tham chiếu: Xác thực khi xuất file (mật khẩu trước xuất Hóa đơn, Đặt hàng, Khách hàng, Hàng hóa) và Xác thực 2 lớp cho tài khoản nhân viên (thiết bị lạ).
- Ảnh bổ sung sau xác nhận: popup Xác thực 2 lớp cho nhân viên; mô tả KiotViet gửi mã xác thực tới app Quản lý của chủ, chủ đồng ý thì cung cấp mã cho nhân viên; nếu không đồng ý không cung cấp. Nút Bỏ qua/Đã hiểu.

## 2. CONFIRMED — quy tắc đã có nguồn độc lập

- Chủ shop sử dụng thiết lập; tách quyền dữ liệu và xuất file, backend kiểm tra quyền theo SFB-09.
- Không làm SMS/Zalo và thanh toán tích hợp; không có căn cứ chọn app KiotViet làm hệ thống xác thực của Mya. Popup là bằng chứng giao diện, không tự quyết phương án 2FA.

## 3. PENDING / SOURCE MISSING — điểm cần đối chiếu

Các điểm dưới đây là phạm vi chưa thể xác minh trong nguồn phục hồi, không khẳng định trùng với mã Pending gốc; trạng thái Pending cũ vẫn giữ.

- Phương thức yếu tố thứ hai, đăng ký, khôi phục, định danh thiết bị, hết hạn, giới hạn thử, phiên tin cậy/thu hồi và flow xác thực xuất file; không bật cơ chế chưa chốt.
- Nguyên văn 70 đề xuất.

## 4. Liên kết baseline hiện hành

- [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md)
- [Cross-module contracts v1.1](../../../08-system-review/System_Cross_Module_Contracts_v1.1.md)
- [employee-rules.md](../../../04-business-rules/employee-rules.md)
- [employee-permission-catalog-v0.1.md](../../../07-management/employee-permission-catalog-v0.1.md)

**Không có AC/TC mới, không xác nhận triển khai.** Khi có bản gốc, nhập nội dung nguyên vẹn, đối chiếu từng quyết định và trạng thái, cập nhật chỉ mục ưu tiên, giữ lại tài liệu này như bằng chứng quan sát.

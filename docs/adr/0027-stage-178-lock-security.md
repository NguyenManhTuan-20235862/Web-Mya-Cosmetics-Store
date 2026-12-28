# ADR 0027 · Chặng 178: Khóa sổ và bảo mật

**Phạm vi:** theo kế hoạch 176–178 của chủ dự án. Nền main `0b3901f` sau PR #113 và #111. Mặc định tắt; dữ liệu mẫu, không deploy, không tự nghiệm thu.

- **DEC-178-001:** Xác thực lại bằng authorization code + PKCE/nonce/state và prompt=login tại Keycloak; Store không nhận mật khẩu. Chứng minh mới đúng tài khoản, gắn với phiên Store và đúng thao tác, ngắn hạn, dùng một lần, không cấp thêm quyền.
- **DEC-178-002:** Admin bật/tắt/đổi ngày khóa, không ngày tương lai; tắt/lùi phải xác thực lại và có lý do. Khóa ngày theo Asia/Ho_Chi_Minh, khóa các ngày nhỏ hơn ngày đã chọn, kể cả Admin. Đọc/in/xuất vẫn được; thu nợ/trả hàng chứng từ cũ phát sinh hôm nay là nghiệp vụ mới, không sửa lịch sử. Audit trước/sau; không đổi công thức/số dư. Thay phần khóa sổ DEC-PND-007 và các quyết định hoãn tương ứng.
- **DEC-178-003:** Xác thực lại từng lần xuất khi bật, không ảnh hưởng in. Quyền xuất giữ nguyên; sai 5 lần khóa xuất 15 phút; không nhận mật khẩu tại Store, không giảm quyền kiểm tra. Dùng sự kiện/xác thực từ Keycloak; không suy diễn sai mật khẩu từ một lần hủy.
- **DEC-178-004:** Dùng OTP và recovery codes native, Admin quản lý bắt buộc cho Staff, đặt lại và thu hồi phiên. Trước khi bắt buộc Admin phải có mã phục hồi và hướng dẫn phục hồi tại máy chủ.
- **DEC-178-005:** Kiểm tra thực tế container Keycloak 26.8.2 mẫu ngày 29/12: Admin API có `CONFIGURE_TOTP`, `CONFIGURE_RECOVERY_AUTHN_CODES`, authenticator `auth-recovery-authn-code-form`, `auth-otp-form`, `auth-cookie`; Remember Me có idle/max lifespan và mặc định tắt. Native Remember Me chỉ là phiên SSO tồn tại lâu, không phải tính năng bỏ qua OTP trên thiết bị sau logout. Giới hạn tối đa 30 ngày và thu hồi phiên; không xây cơ chế đăng nhập/trusted-device riêng. Ghi rõ phần không hỗ trợ khi bàn giao.

Migrations 134–137, test API/PG, UI, Keycloak riêng; không thay dữ liệu thật hoặc bật production.

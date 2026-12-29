# ADR 0027 · Chặng 178: Khóa sổ và bảo mật

**Phạm vi:** theo kế hoạch 176–178 của chủ dự án. Nền main `0b3901f` sau PR #113 và #111. Mặc định tắt; dữ liệu mẫu, không deploy, không tự nghiệm thu.

- **DEC-178-001:** Xác thực lại bằng authorization code + PKCE/nonce/state và prompt=login tại Keycloak; Store không nhận mật khẩu. Chứng minh mới đúng tài khoản, gắn với phiên Store và đúng thao tác, ngắn hạn, dùng một lần, không cấp thêm quyền.
- **DEC-178-002:** Admin bật/tắt/đổi ngày khóa, không ngày tương lai; tắt/lùi phải xác thực lại và có lý do. Khóa ngày theo Asia/Ho_Chi_Minh, khóa các ngày nhỏ hơn ngày đã chọn, kể cả Admin. Đọc/in/xuất vẫn được; thu nợ/trả hàng chứng từ cũ phát sinh hôm nay là nghiệp vụ mới, không sửa lịch sử. Audit trước/sau; không đổi công thức/số dư. Thay phần khóa sổ DEC-PND-007 và các quyết định hoãn tương ứng.
- **DEC-178-003:** Xác thực lại từng lần xuất khi bật, không ảnh hưởng in. Quyền xuất giữ nguyên; sai 5 lần khóa xuất 15 phút; không nhận mật khẩu tại Store, không giảm quyền kiểm tra. Dùng sự kiện/xác thực từ Keycloak; không suy diễn sai mật khẩu từ một lần hủy.
- **DEC-178-004:** Dùng OTP và recovery codes native, Admin quản lý bắt buộc cho Staff, đặt lại và thu hồi phiên. Trước khi bắt buộc Admin phải có mã phục hồi và hướng dẫn phục hồi tại máy chủ.
- **DEC-178-005:** Kiểm tra thực tế container Keycloak 26.8.2 mẫu ngày 29/12: Admin API có `CONFIGURE_TOTP`, `CONFIGURE_RECOVERY_AUTHN_CODES`, authenticator `auth-recovery-authn-code-form`, `auth-otp-form`, `auth-cookie`; Remember Me có idle/max lifespan và mặc định tắt. Native Remember Me chỉ là phiên SSO tồn tại lâu, không phải tính năng bỏ qua OTP trên thiết bị sau logout. Giới hạn tối đa 30 ngày và thu hồi phiên; không xây cơ chế đăng nhập/trusted-device riêng. Ghi rõ phần không hỗ trợ khi bàn giao.
- **DEC-178-006:** Khi đang khóa sổ, phiếu nhập, phiếu trả hàng nhập và phiếu kiểm kho còn nháp từ trước ngày khóa vẫn **hủy** được, vì nháp chưa đổi tồn, tiền hay công nợ. Không sửa, không hoàn thành được; cần làm tiếp thì lập phiếu mới. Làm rõ câu 46 của SCR-SETTINGS-LOCK-001. Chặn ở trigger: chỉ cho đổi trạng thái DRAFT sang CANCELLED cùng các cột ghi nhận việc hủy.
- **DEC-178-007:** Chấp nhận hai giới hạn cho đợt khách thử: (1) nhân viên tự đổi mật khẩu tại Keycloak thì các phiên Store khác chưa bị thu hồi; khi nghi lộ mật khẩu, Admin dùng **Đăng xuất mọi nơi** hoặc đặt lại mật khẩu; (2) ghi nhớ thiết bị chỉ có tác dụng đến khi đăng xuất, sau đó vẫn cần nhập mã. Xem lại trước khi dùng chính thức.
- **DEC-178-008:** Mọi thay đổi chính sách xác thực khi xuất file, kể cả bật, cần xác thực lại.

Migrations 134–137, test API/PG, UI, Keycloak riêng; không thay dữ liệu thật hoặc bật production.

## Bổ sung chặng 179 — 29/12/2026

- **DEC-179-003:** Hoãn hai giới hạn AC-SET-SEC-06 đã nêu trong DEC-178-007: tự đổi mật khẩu tại Keycloak chưa thu hồi hết phiên Store cũ; ghi nhớ SSO không còn hiệu lực sau logout. Xem lại trước khi dùng thật. Không mở cơ chế đăng nhập riêng. Không hoãn các phần native OTP, mã khôi phục, xác thực xuất, thu hồi phiên do Admin quản lý.

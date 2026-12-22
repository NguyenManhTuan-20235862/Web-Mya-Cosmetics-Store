# Nhân viên và tài khoản

[Tiến độ Store](README.md) · [Backend và vận hành](backend-checklist.md)

## Đã kiểm trên bản thử

- [x] [Quản lý người dùng](../archive/stages-35-63/stage-63-verification.md) · Cấp và thu hồi quyền trên phiên Staff đang mở. Chủ shop đã nghiệm thu FE-27 ở [chặng 141](../archive/stages-123-143/stage-141-schedule-checklist.md).
- [x] [Nhân viên](../archive/stages-64-122/stage-122-employee-acceptance.md) · Hồ sơ, liên kết tài khoản, mật khẩu tạm, đặt lại mật khẩu và ngừng nhân viên.
- [x] [Hồi quy chặng 143](../archive/stages-123-143/stage-143-backend.md) · Đã kiểm quyền Staff và vòng đời tài khoản trên môi trường Keycloak thử.

### Chặng 150.2 · BE-30 — Keycloak và quyền Staff (23/12/2026)

| Mã | Tiêu chí local | Kết quả | Bằng chứng |
|---|---|---|---|
| BE-30 | Tạo tài khoản, đổi mật khẩu tạm tại IdP, đăng xuất SSO, đặt lại mật khẩu, khóa và mở lại tài khoản | Đạt trên Keycloak 26.8.2 cục bộ | [employee-workflow.spec.ts](../../tests/e2e/employee-workflow.spec.ts) 1/1, realm/DB thử mới; kích hoạt hồ sơ không tự mở khóa tài khoản, đăng nhập lại qua IdP sau khi Admin mở khóa |
| BE-30 | Cấp/thu hồi quyền khi Staff đang đăng nhập, quyền API có hiệu lực ngay và không đổi phiên | Đạt | Cùng ca E2E: cấp rồi thu hồi quyền danh mục và sáu quyền Báo cáo cuối ngày; API 403 → 200/201 → 403 trong phiên cũ; thu hồi quyền xem xóa quyền phụ thuộc |
| BE-30 | Sáu quyền báo cáo: xem chứng từ mình, của người khác, số tiền/nợ, thu chi, xuất, in | Đạt trên bản thử | [invoice-pos.test.ts](../../tests/integration/invoice-pos.test.ts), [staff-permissions-http.test.ts](../../tests/integration/staff-permissions-http.test.ts) 26/26 tổng cộng; dữ liệu theo quyền, CSV/PDF, thu hồi làm snapshot cũ hết hiệu lực, giá vốn không lộ |

Chạy fixture CI có sẵn [run-employee-e2e.mjs](../../tests/fixtures/run-employee-e2e.mjs) với Keycloak thử riêng, không có quyền trên production, DB và container thử đã dọn; ca không skip. Tăng giới hạn chờ khởi động IdP lên 180 giây vì máy local lạnh lần đầu vượt giới hạn cũ. ESLint các file sửa và kiểm diff đạt. Chưa nghiệm thu chủ shop hay CI từ xa; không đổi trạng thái Schedule.

## Còn mở

- [ ] Đối soát mã nhân viên và liên kết UUID với dữ liệu nguồn trước khi cấp mã thật.
- [ ] Kiểm cấu hình Keycloak, quyền tài khoản dịch vụ và lưu trữ ảnh riêng tư theo [điều kiện triển khai](../archive/stages-64-122/stage-122-employee-acceptance.md).
- [ ] Rà quyền mặc định và ma trận API phát sinh sau chặng 5 cùng SEC-01 và SEC-02.
